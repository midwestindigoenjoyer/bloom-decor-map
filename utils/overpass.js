/**
 * Overpass API client (server side)
 *
 * Thin wrapper around public/overpass-client.js so the dev server and the
 * browser share one mirror list and one failover strategy (hedged requests,
 * per-mirror cooldowns, detection of "HTTP 200 but timed out" responses).
 *
 * Errors are OverpassError instances with a `kind`:
 *   'timeout' | 'rate_limited' | 'unavailable' | 'bad_query'
 */

const { queryOverpass: query, OverpassError } = require('../public/overpass-client');

/**
 * Send an Overpass QL query to the mirror pool.
 *
 * @param {string} overpassQuery - Overpass QL query string
 * @param {number} [timeoutMs=35000] - Per-mirror timeout in milliseconds
 * @returns {Promise<object[]>} Array of OSM elements from the response
 * @throws {OverpassError} If every mirror fails
 */
function queryOverpass(overpassQuery, timeoutMs = 35000) {
  return query(overpassQuery, {
    attemptTimeoutMs: timeoutMs,
    onAttempt: ({ endpoint, ok, ms, error }) => {
      if (!ok) console.error(`Overpass ${endpoint} failed after ${ms}ms:`, error.message);
    }
  });
}

module.exports = { queryOverpass, OverpassError };
