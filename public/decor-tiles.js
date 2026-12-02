/**
 * Decor tile cache (browser only).
 *
 * Every Overpass request is snapped to a fixed grid of slippy-map tiles at
 * TILE_ZOOM, and the results are cached per tile in IndexedDB (with an
 * in-memory layer on top). Revisiting an area, re-selecting a category, or
 * searching a spot inside an already-loaded area costs zero network requests.
 *
 * Record per tile:
 *   { key: "15/x/y",
 *     cats: { "<decor name>#<tag signature>": fetchedAtMs },  // what's been fetched here
 *     els:  { "n123": compactElement, ... } }                   // elements overlapping the tile
 *
 * Coverage is tracked per decor category, keyed by a hash of that category's
 * tag definition — editing a mapping in decor-mappings.js automatically
 * invalidates its cached tiles. Element tags (filtered to the keys mappings
 * use) are stored instead of precomputed categories for the same reason.
 *
 * Requests are serialized (one Overpass request at a time from this page).
 * Requests for the same tile range that queue up while another is in flight
 * are merged into one query — e.g. clicking three Browse categories in quick
 * succession costs two requests, not three in parallel.
 *
 * Depends on: decor-mappings.js (DECOR_MAPPINGS, matchDecorCategories,
 * buildOverpassTileQuery) and overpass-client.js (OverpassClient).
 */
(function () {
  'use strict';

  const TILE_ZOOM = 15;                     // ~1.2 km tiles at the equator
  const TTL_MS = 14 * 24 * 60 * 60 * 1000;  // OSM decor POIs change slowly
  const MEMORY_LIMIT = 400;                 // tiles kept in memory (LRU)
  const DB_NAME = 'decor-tiles';
  const DB_VERSION = 1;
  const STORE = 'tiles';

  const N = 2 ** TILE_ZOOM;
  const MAX_LAT = 85.0511;

  // ---------------------------
  // Tile math (Web Mercator)
  // ---------------------------
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lon2x = lon => clamp(Math.floor((clamp(lon, -180, 180) + 180) / 360 * N), 0, N - 1);
  const lat2y = lat => {
    const r = clamp(lat, -MAX_LAT, MAX_LAT) * Math.PI / 180;
    return clamp(Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * N), 0, N - 1);
  };
  const x2lon = x => x / N * 360 - 180;
  const y2lat = y => 180 / Math.PI * Math.atan(Math.sinh(Math.PI - 2 * Math.PI * y / N));

  /** Inclusive tile range covering a { south, west, north, east } box. */
  function tileRange(b) {
    return { x0: lon2x(b.west), x1: lon2x(b.east), y0: lat2y(b.north), y1: lat2y(b.south) };
  }

  function rangeBounds(r) {
    return { south: y2lat(r.y1 + 1), west: x2lon(r.x0), north: y2lat(r.y0), east: x2lon(r.x1 + 1) };
  }

  const rangeKey = r => `${TILE_ZOOM}/${r.x0}-${r.x1}/${r.y0}-${r.y1}`;
  const tileKey = (x, y) => `${TILE_ZOOM}/${x}/${y}`;

  function* tilesIn(r) {
    for (let x = r.x0; x <= r.x1; x++) {
      for (let y = r.y0; y <= r.y1; y++) yield { x, y, key: tileKey(x, y) };
    }
  }

  // ---------------------------
  // Category signatures & element compaction
  // ---------------------------
  function hashString(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  const SIGNATURES = new Map(DECOR_MAPPINGS.map(d =>
    [d.name, `${d.name}#${hashString(JSON.stringify([d.tags || [], d.tagGroups || []]))}`]
  ));

  // Only keep tags the mappings can match on (plus name) to keep records small.
  const KEPT_TAG_KEYS = new Set(['name']);
  DECOR_MAPPINGS.forEach(d => {
    (d.tags || []).forEach(t => KEPT_TAG_KEYS.add(t.key));
    (d.tagGroups || []).forEach(g => g.forEach(t => KEPT_TAG_KEYS.add(t.key)));
  });

  function compact(el) {
    const tags = {};
    for (const [k, v] of Object.entries(el.tags || {})) {
      if (KEPT_TAG_KEYS.has(k)) tags[k] = v;
    }
    const base = { k: el.type[0] + el.id, type: el.type, id: el.id, tags };
    if (typeof el.lat === 'number') return { ...base, lat: el.lat, lon: el.lon };
    if (el.bounds) {
      const b = el.bounds;
      return { ...base, b: [b.minlat, b.minlon, b.maxlat, b.maxlon] };
    }
    return null; // no geometry (shouldn't happen with `out bb`)
  }

  /** Expand a cached element into the Overpass shape app.js expects. */
  function expand(el) {
    if (!el.b) return { type: el.type, id: el.id, lat: el.lat, lon: el.lon, tags: el.tags };
    const [minlat, minlon, maxlat, maxlon] = el.b;
    return {
      type: el.type, id: el.id, tags: el.tags,
      // Same as Overpass `out center`: the centre of the bounding box.
      lat: (minlat + maxlat) / 2, lon: (minlon + maxlon) / 2,
      bounds: { minlat, minlon, maxlat, maxlon }
    };
  }

  function intersects(el, b) {
    if (!el.b) return el.lat >= b.south && el.lat <= b.north && el.lon >= b.west && el.lon <= b.east;
    const [minlat, minlon, maxlat, maxlon] = el.b;
    return !(maxlat < b.south || minlat > b.north || maxlon < b.west || minlon > b.east);
  }

  const matchesAny = (tags, names) => matchDecorCategories(tags).some(d => names.has(d.name));

  // ---------------------------
  // Storage: memory LRU over IndexedDB
  // ---------------------------
  const memory = new Map();

  function remember(rec) {
    memory.delete(rec.key);
    memory.set(rec.key, rec);
    while (memory.size > MEMORY_LIMIT) memory.delete(memory.keys().next().value);
  }

  let dbPromise = null;
  function openDb() {
    if (!dbPromise) {
      dbPromise = new Promise(resolve => {
        try {
          const req = indexedDB.open(DB_NAME, DB_VERSION);
          req.onupgradeneeded = () => {
            if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'key' });
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);   // e.g. private browsing: memory-only
          req.onblocked = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }
    return dbPromise;
  }

  async function getRecords(keys) {
    const found = new Map();
    const missing = [];
    for (const key of keys) {
      const rec = memory.get(key);
      if (rec) { remember(rec); found.set(key, rec); } else missing.push(key);
    }
    if (missing.length === 0) return found;

    const db = await openDb();
    if (!db) return found;
    await new Promise(resolve => {
      try {
        const store = db.transaction(STORE, 'readonly').objectStore(STORE);
        let left = missing.length;
        missing.forEach(key => {
          const req = store.get(key);
          req.onsuccess = () => {
            if (req.result) { remember(req.result); found.set(key, req.result); }
            if (--left === 0) resolve();
          };
          req.onerror = () => { if (--left === 0) resolve(); };
        });
      } catch {
        resolve();
      }
    });
    return found;
  }

  async function putRecords(records) {
    records.forEach(remember);
    const db = await openDb();
    if (!db) return;
    await new Promise(resolve => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        const store = tx.objectStore(STORE);
        records.forEach(rec => store.put(rec));
        tx.oncomplete = tx.onerror = tx.onabort = () => resolve(); // quota errors: memory still has it
      } catch {
        resolve();
      }
    });
  }

  const isCovered = (rec, name, now) => {
    const ts = rec?.cats[SIGNATURES.get(name)];
    return typeof ts === 'number' && now - ts < TTL_MS;
  };

  // ---------------------------
  // Fetching
  // ---------------------------
  async function fetchAndStore(job) {
    const now = Date.now();
    const recs = await getRecords([...tilesIn(job.range)].map(t => t.key));

    // Which categories are missing where? Fetch the bounding rectangle of all
    // tiles missing anything, for every category missing anywhere.
    const fetchNames = new Set();
    let r = null;
    for (const t of tilesIn(job.range)) {
      for (const name of job.names) {
        if (job.force || !isCovered(recs.get(t.key), name, now)) {
          fetchNames.add(name);
          r = r
            ? { x0: Math.min(r.x0, t.x), x1: Math.max(r.x1, t.x), y0: Math.min(r.y0, t.y), y1: Math.max(r.y1, t.y) }
            : { x0: t.x, x1: t.x, y0: t.y, y1: t.y };
        }
      }
    }
    if (!r) return;

    const tileCount = (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1);
    const timeoutSec = tileCount <= 4 ? 15 : 25;
    const b = rangeBounds(r);
    const query = buildOverpassTileQuery(b.south, b.west, b.north, b.east, [...fetchNames], timeoutSec);
    const elements = await OverpassClient.queryOverpass(query, {
      signal: job.ctrl.signal,
      attemptTimeoutMs: (timeoutSec + 10) * 1000
    });

    await store(r, fetchNames, elements, now);
  }

  async function store(r, fetchNames, elements, now) {
    const keys = [...tilesIn(r)].map(t => t.key);
    const existing = await getRecords(keys);
    const updated = new Map();

    for (const key of keys) {
      const old = existing.get(key);
      const rec = { key, cats: {}, els: {} };
      if (old) {
        for (const [sig, ts] of Object.entries(old.cats)) if (now - ts < TTL_MS) rec.cats[sig] = ts;
        // Drop elements of the refetched categories; the fresh results re-add
        // whatever still exists, so deleted/retagged places disappear.
        for (const [k, el] of Object.entries(old.els)) if (!matchesAny(el.tags, fetchNames)) rec.els[k] = el;
      }
      fetchNames.forEach(name => { rec.cats[SIGNATURES.get(name)] = now; });
      updated.set(key, rec);
    }

    // File each element under every fetched tile it overlaps.
    for (const raw of elements) {
      const el = compact(raw);
      if (!el) continue;
      const span = el.b
        ? { x0: lon2x(el.b[1]), x1: lon2x(el.b[3]), y0: lat2y(el.b[2]), y1: lat2y(el.b[0]) }
        : { x0: lon2x(el.lon), x1: lon2x(el.lon), y0: lat2y(el.lat), y1: lat2y(el.lat) };
      for (let x = Math.max(span.x0, r.x0); x <= Math.min(span.x1, r.x1); x++) {
        for (let y = Math.max(span.y0, r.y0); y <= Math.min(span.y1, r.y1); y++) {
          updated.get(tileKey(x, y)).els[el.k] = el;
        }
      }
    }

    await putRecords([...updated.values()]);
  }

  // ---------------------------
  // Request queue (one at a time, same-range requests merged)
  // ---------------------------
  const pending = [];
  let active = null;

  function abortError() {
    return new DOMException('Aborted', 'AbortError');
  }

  function schedule(range, names, force, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(abortError());

      const key = rangeKey(range);
      let job = pending.find(j => j.key === key);
      if (!job) {
        job = { key, range, names: new Set(), force: false, waiters: new Set(), ctrl: new AbortController() };
        pending.push(job);
      }
      names.forEach(n => job.names.add(n));
      job.force = job.force || force;

      const waiter = { resolve, reject };
      job.waiters.add(waiter);

      signal?.addEventListener('abort', () => {
        if (!job.waiters.delete(waiter)) return;
        reject(abortError());
        if (job.waiters.size > 0) return;
        // Nobody wants this job any more: drop it if queued, cancel if running.
        const i = pending.indexOf(job);
        if (i >= 0) pending.splice(i, 1);
        else job.ctrl.abort();
      }, { once: true });

      pump();
    });
  }

  async function pump() {
    if (active || pending.length === 0) return;
    const job = active = pending.shift();
    try {
      await fetchAndStore(job);
      job.waiters.forEach(w => w.resolve());
    } catch (err) {
      job.waiters.forEach(w => w.reject(err));
    } finally {
      active = null;
      pump();
    }
  }

  // ---------------------------
  // Public API
  // ---------------------------

  /**
   * Get every element matching any of `categoryNames` that overlaps `bounds`,
   * from cache where possible and from Overpass otherwise.
   *
   * @param {{south:number, west:number, north:number, east:number}} bounds
   * @param {string[]} categoryNames - DECOR_MAPPINGS names
   * @param {object} [opts]
   * @param {AbortSignal} [opts.signal]
   * @param {boolean} [opts.force] - Ignore cached data and refetch
   * @returns {Promise<{ elements: object[], fromCache: boolean }>}
   *   Elements in Overpass shape: { type, id, lat, lon, tags, bounds? }, where
   *   lat/lon is the bounding-box centre for ways and relations.
   */
  async function load(bounds, categoryNames, opts = {}) {
    const names = new Set(categoryNames.filter(n => SIGNATURES.has(n)));
    const range = tileRange(bounds);
    const keys = [...tilesIn(range)].map(t => t.key);

    let fromCache = true;
    if (opts.force || !(await allCovered(keys, names))) {
      fromCache = false;
      await schedule(range, names, !!opts.force, opts.signal);
    }

    const recs = await getRecords(keys);
    const seen = new Set();
    const elements = [];
    for (const rec of recs.values()) {
      for (const el of Object.values(rec.els)) {
        if (seen.has(el.k)) continue;
        seen.add(el.k);
        if (intersects(el, bounds) && matchesAny(el.tags, names)) elements.push(expand(el));
      }
    }
    return { elements, fromCache };
  }

  async function allCovered(keys, names) {
    const now = Date.now();
    const recs = await getRecords(keys);
    return keys.every(key => [...names].every(name => isCovered(recs.get(key), name, now)));
  }

  /** Delete all cached tiles (memory and IndexedDB). */
  async function clear() {
    memory.clear();
    const db = await openDb();
    if (!db) return;
    await new Promise(resolve => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    });
  }

  window.DecorTiles = {
    load,
    clear,
    /** Identifies the tile range a view covers, e.g. to detect "same view". */
    viewKey: bounds => rangeKey(tileRange(bounds)),
    TILE_ZOOM
  };
})();
