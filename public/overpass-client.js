/**
 * Overpass API client — shared by the browser (public/app.js) and the dev
 * server (utils/overpass.js). No dependencies; needs global fetch (Node 18+).
 *
 * Reliability strategy:
 *   - Several public mirrors, tried in preference order.
 *   - Hedged requests: start the first mirror; if it hasn't answered within
 *     HEDGE_DELAY_MS, start the next one in parallel. First good response
 *     wins and the rest are cancelled. A mirror that fails outright hands
 *     over to the next one immediately.
 *   - Cooldowns: a mirror that returns 429/5xx or times out is skipped for a
 *     while (remembered in sessionStorage in the browser, so a reload doesn't
 *     immediately hammer a struggling server again).
 *   - "200 but failed" detection: Overpass reports server-side timeouts and
 *     out-of-memory as HTTP 200 with a `remark` and partial/empty results.
 *     Those are treated as failures, never as "nothing here".
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.OverpassClient = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Preference order. overpass-api.de is the reference instance but is badly
  // congested, so it is the last resort.
  //   - maps.vk.com: VK's public mirror, CORS-enabled, usually the fastest.
  //   - maps.mail.ru: separate gateway to the same VK backend; observed
  //     answering while maps.vk.com was returning 504s.
  //   - private.coffee: formerly overpass.kumi.systems.
  const OVERPASS_ENDPOINTS = [
    'https://maps.vk.com/osm/tools/overpass/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://overpass-api.de/api/interpreter'
  ];

  const HEDGE_DELAY_MS = 5000;
  const DEFAULT_ATTEMPT_TIMEOUT_MS = 25000;
  const COOLDOWN_MS = { rate_limited: 60000, unavailable: 30000, timeout: 30000 };
  const COOLDOWN_STORAGE_KEY = 'overpass-cooldowns-v1';

  const IS_BROWSER = typeof window !== 'undefined' && typeof document !== 'undefined';

  // Browsers forbid setting User-Agent and send Origin/Referer themselves.
  // In Node we identify the app; overpass-api.de rejects anonymous clients.
  const NODE_HEADERS = {
    'User-Agent': 'PikminDecorMap/1.0 (bloomdecormap@proton.me)',
    'Referer': 'https://github.com/midwestindigoenjoyer/bloom-decor-map'
  };

  /**
   * Error with a machine-readable `kind`:
   *   timeout       – no answer in time (client) or Overpass gave up (server)
   *   rate_limited  – HTTP 429
   *   unavailable   – 5xx, network failure, or a malformed response
   *   bad_query     – HTTP 400; retrying elsewhere won't help
   * `isTimeout` is kept for callers that predate `kind`.
   */
  class OverpassError extends Error {
    constructor(kind, message, extra = {}) {
      super(message);
      this.name = 'OverpassError';
      this.kind = kind;
      this.isTimeout = kind === 'timeout';
      Object.assign(this, extra);
    }
  }

  function abortError() {
    // DOMException exists in browsers and Node 17+.
    return new DOMException('Aborted', 'AbortError');
  }

  // ---------------------------
  // Cooldown bookkeeping
  // ---------------------------
  let memoryCooldowns = {};

  function readCooldowns() {
    if (IS_BROWSER) {
      try { return JSON.parse(sessionStorage.getItem(COOLDOWN_STORAGE_KEY)) || {}; } catch { /* fall through */ }
    }
    return memoryCooldowns;
  }

  function writeCooldowns(cooldowns) {
    memoryCooldowns = cooldowns;
    if (IS_BROWSER) {
      try { sessionStorage.setItem(COOLDOWN_STORAGE_KEY, JSON.stringify(cooldowns)); } catch { /* storage full/blocked */ }
    }
  }

  function setCooldown(endpoint, ms) {
    const cooldowns = readCooldowns();
    cooldowns[endpoint] = Date.now() + ms;
    writeCooldowns(cooldowns);
  }

  function clearCooldown(endpoint) {
    const cooldowns = readCooldowns();
    if (!(endpoint in cooldowns)) return;
    delete cooldowns[endpoint];
    writeCooldowns(cooldowns);
  }

  /**
   * Endpoints to try, in order. Mirrors in cooldown are skipped; if every
   * mirror is cooling down, only the one whose cooldown ends first is tried.
   */
  function endpointsToTry(endpoints) {
    const now = Date.now();
    const cooldowns = readCooldowns();
    const ready = endpoints.filter(e => !(cooldowns[e] > now));
    if (ready.length > 0) return ready;
    return [endpoints.slice().sort((a, b) => cooldowns[a] - cooldowns[b])[0]];
  }

  // ---------------------------
  // Single attempt against one mirror
  // ---------------------------
  async function attempt(endpoint, query, signal, timeoutMs) {
    const ctrl = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, timeoutMs);
    const onCancel = () => ctrl.abort();
    signal.addEventListener('abort', onCancel, { once: true });

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        body: query,
        // text/plain keeps this a CORS "simple request" (no preflight).
        headers: { 'Content-Type': 'text/plain', ...(IS_BROWSER ? {} : NODE_HEADERS) },
        signal: ctrl.signal
      });

      if (!response.ok) {
        const status = response.status;
        const kind = status === 429 ? 'rate_limited'
          : status === 400 ? 'bad_query'
          : status === 504 ? 'timeout'
          : 'unavailable';
        throw new OverpassError(kind, `HTTP ${status}`, { status, endpoint });
      }

      let data;
      try {
        data = await response.json();
      } catch (err) {
        if (ctrl.signal.aborted) throw err;
        throw new OverpassError('unavailable', 'Malformed response', { endpoint });
      }

      if (typeof data.remark === 'string' && /error/i.test(data.remark)) {
        const kind = /timed out|out of memory/i.test(data.remark) ? 'timeout' : 'unavailable';
        throw new OverpassError(kind, data.remark, { endpoint, serverSide: true });
      }
      if (!Array.isArray(data.elements)) {
        throw new OverpassError('unavailable', 'Response has no elements', { endpoint });
      }
      return data.elements;
    } catch (err) {
      if (err instanceof OverpassError) throw err;
      if (timedOut) throw new OverpassError('timeout', 'Timed out', { endpoint });
      if (signal.aborted) throw abortError();
      throw new OverpassError('unavailable', err.message || 'Network error', { endpoint });
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', onCancel);
    }
  }

  /** Collapse per-mirror failures into one error the UI can explain. */
  function summarizeErrors(errors) {
    if (errors.some(e => e.kind === 'bad_query')) return errors.find(e => e.kind === 'bad_query');
    if (errors.length > 0 && errors.every(e => e.kind === 'timeout')) {
      return new OverpassError('timeout', 'Map data servers timed out. Try zooming in for a smaller area.', { errors });
    }
    if (errors.some(e => e.kind === 'rate_limited')) {
      return new OverpassError('rate_limited', 'Map data servers are busy. Please wait about a minute and try again.', { errors });
    }
    return new OverpassError('unavailable', 'Map data servers are unavailable right now. Please try again shortly.', { errors });
  }

  /**
   * Run an Overpass QL query against the mirror pool.
   *
   * @param {string} query
   * @param {object}   [opts]
   * @param {AbortSignal} [opts.signal]         - Cancels the whole request
   * @param {number}   [opts.attemptTimeoutMs] - Per-mirror timeout
   * @param {number}   [opts.hedgeDelayMs]     - Wait before starting the next mirror in parallel
   * @param {string[]} [opts.endpoints]        - Override the mirror list
   * @param {(info: object) => void} [opts.onAttempt] - Debug hook
   * @returns {Promise<object[]>} OSM elements
   */
  function queryOverpass(query, opts = {}) {
    const {
      signal,
      attemptTimeoutMs = DEFAULT_ATTEMPT_TIMEOUT_MS,
      hedgeDelayMs = HEDGE_DELAY_MS,
      endpoints = OVERPASS_ENDPOINTS,
      onAttempt
    } = opts;

    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(abortError());

      const queue = endpointsToTry(endpoints);
      const controllers = [];
      const errors = [];
      let next = 0;
      let inFlight = 0;
      let settled = false;
      let hedgeTimer = null;

      const finish = (fn, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(hedgeTimer);
        controllers.forEach(c => c.abort());
        signal?.removeEventListener('abort', onAbort);
        fn(value);
      };
      const onAbort = () => finish(reject, abortError());
      signal?.addEventListener('abort', onAbort, { once: true });

      const launch = () => {
        clearTimeout(hedgeTimer);
        if (settled || next >= queue.length) return;

        const endpoint = queue[next++];
        const ctrl = new AbortController();
        controllers.push(ctrl);
        inFlight++;
        const started = Date.now();

        attempt(endpoint, query, ctrl.signal, attemptTimeoutMs).then(
          elements => {
            onAttempt?.({ endpoint, ok: true, ms: Date.now() - started });
            clearCooldown(endpoint);
            finish(resolve, elements);
          },
          err => {
            inFlight--;
            if (settled) return; // lost the race or cancelled
            onAttempt?.({ endpoint, ok: false, ms: Date.now() - started, error: err });
            errors.push(err);

            if (err.kind === 'bad_query') return finish(reject, err);
            // A server-side timeout is the query's fault, not the mirror's.
            if (COOLDOWN_MS[err.kind] && !err.serverSide) setCooldown(endpoint, COOLDOWN_MS[err.kind]);

            if (next < queue.length) launch();
            else if (inFlight === 0) finish(reject, summarizeErrors(errors));
          }
        );

        if (next < queue.length) hedgeTimer = setTimeout(launch, hedgeDelayMs);
      };

      launch();
    });
  }

  return { queryOverpass, OverpassError, OVERPASS_ENDPOINTS };
});
