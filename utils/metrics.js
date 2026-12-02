/**
 * Overpass query metrics logger
 *
 * Appends a JSONL entry to data/overpass-metrics.jsonl for every Overpass
 * query. Use this to diagnose slow queries, timeouts, and server reliability.
 *
 * Each line is a self-contained JSON object:
 * {
 *   timestamp:  ISO-8601 string
 *   type:       "search" | "browse" | "browse-multi"
 *   durationMs: total round-trip time in ms
 *   success:    boolean
 *   elements:   number of OSM elements returned (on success)
 *   error:      short error description (on failure)
 *   radius:     search radius in meters (search only)
 *   bbox:       "south,west,north,east" string (browse only)
 *   categories: array of category names (browse-multi only)
 * }
 */

const fs = require('fs');
const path = require('path');

const METRICS_FILE = path.join(__dirname, '..', 'data', 'overpass-metrics.jsonl');

function ensureDataDir() {
  const dir = path.dirname(METRICS_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Log one Overpass query result.
 *
 * @param {object} opts
 * @param {'search'|'browse'|'browse-multi'} opts.type
 * @param {number} opts.durationMs
 * @param {boolean} opts.success
 * @param {number} [opts.elements]
 * @param {string} [opts.error]
 * @param {number} [opts.radius]
 * @param {string} [opts.bbox]       - "south,west,north,east"
 * @param {string[]} [opts.categories]
 */
function logOverpassMetric({ type, durationMs, success, elements, error, radius, bbox, categories }) {
  const entry = {
    timestamp: new Date().toISOString(),
    type,
    durationMs,
    success,
    ...(elements !== undefined && { elements }),
    ...(error && { error }),
    ...(radius !== undefined && { radius }),
    ...(bbox && { bbox }),
    ...(categories && { categories })
  };

  // Console summary line for server logs
  const statusTag = success ? 'OK  ' : 'FAIL';
  const details = [
    `${durationMs}ms`,
    elements !== undefined ? `${elements} elements` : null,
    error || null,
    radius !== undefined ? `r=${radius}m` : null,
    bbox ? `bbox=${bbox}` : null
  ].filter(Boolean).join('  ');
  console.log(`[OVERPASS] [${statusTag}] type=${type}  ${details}`);

  // Append to JSONL file
  try {
    ensureDataDir();
    fs.appendFileSync(METRICS_FILE, JSON.stringify(entry) + '\n');
  } catch (e) {
    console.error('[METRICS] Failed to write metrics entry:', e.message);
  }
}

module.exports = { logOverpassMetric };
