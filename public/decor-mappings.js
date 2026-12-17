/**
 * Pikmin Bloom Decor Mappings
 *
 * Maps OpenStreetMap (OSM) tags to Pikmin Bloom decor categories.
 * Each entry in DECOR_MAPPINGS describes one in-game decor type and which
 * OSM key/value pairs indicate that a real-world place belongs to that type.
 *
 * Sources: Pikipedia, PikminDecorPredictor, pixlpirate/pikmin-map
 *          https://www.pikminwiki.com/Decor_Pikmin#Decor_types
 *
 * Data structure for each mapping:
 *   name   - Must match the in-game decor name exactly
 *   icon   - Emoji fallback (kept for backwards-compat; UI now prefers `image`)
 *   image  - Filename of the decor sprite in public/images/ (e.g. "Decor Red Chef Hat.png")
 *   color  - Hex color for map markers and UI accents
 *   tags   - Array of { key, value } OSM tag pairs (OR logic — any match counts)
 *
 * Double-decor: A single OSM element can match multiple entries (e.g. a bakery
 * tagged cuisine=pretzel also matches the Bakery category). matchDecorCategories()
 * returns all matches, and the UI handles the overlap.
 *
 * Accuracy caveat: Pikmin Bloom pulls from multiple data sources (OSM, Foursquare,
 * Yelp, Google Places) and may be using OSM data that is years out of date.
 * Results from this tool (which queries live OSM data) will sometimes differ
 * from what appears in the game.
 *
 * Updated on 16/122026 by RaymondPotato with the tags specified in 
 * https://www.pikminwiki.com/Decor_Pikmin#Decor_types and change
 * the pikmins icons to yellow as it is my daughter's favourite color pikmin
 *
 */

/** The game's fixed detector radius in meters. Pikmin within this range of a
 *  decor-generating location will receive that location's decoration. */
const DETECTOR_RANGE = 100;

const DECOR_MAPPINGS = [
  // ========== FOOD & DRINK ==========
  {
    name: 'Restaurant',
    icon: '👨‍🍳',
    image: 'Decor Yellow Chef Hat.png',
    mapIcon: 'MapIcon_Restaurant.png',
    color: '#E74C3C',
    tags: [{ key: 'amenity', value: 'restaurant' }]
  },
  {
    name: 'Café',
    icon: '☕',
    image: 'Decor Yellow Coffee Cup.png',
    mapIcon: 'MapIcon_Cafe.png',
    color: '#8B4513',
    tags: [
      { key: 'amenity', value: 'cafe' }
//      { key: 'cuisine', value: 'coffee_shop' }
    ]
  },
  {
    name: 'Sweetshop',
    icon: '🍩',
    image: 'Decor Yellow Donut.png',
    mapIcon: 'MapIcon_Doughnut.png',
    color: '#FF69B4',
    tags: [
      { key: 'shop', value: 'pastry' }
//      { key: 'shop', value: 'confectionery' }
    ]
  },
  {
    name: 'Burger Place',
    icon: '🍔',
    image: 'Decor Yellow Burger.png',
    mapIcon: 'MapIcon_Hamburger.png',
    color: '#F39C12',
    tags: [
      { key: 'amenity', value: 'fast_food' }
//      { key: 'cuisine', value: 'burger' }
    ]
  },
  {
    name: 'Bakery',
    icon: '🥖',
    image: 'Decor Yellow Baguette.png',
    mapIcon: 'MapIcon_Bakery.png',
    color: '#D4A574',
    tags: [
      { key: 'shop', value: 'bakery' }
//      { key: 'cuisine', value: 'pretzel' }
    ]
  },
  {
    name: 'Corner Store',
    icon: '🏪',
    image: 'Decor Yellow Snack.png',
    mapIcon: 'MapIcon_ConvenienceStore.png',
    color: '#FF9800',
    tags: [{ key: 'shop', value: 'convenience' }]
  },
  {
    name: 'Supermarket',
    icon: '🍌',
    image: 'Decor Yellow Banana.png',
    mapIcon: 'MapIcon_Supermarket.png',
    color: '#FFE135',
    tags: [{ key: 'shop', value: 'supermarket' }]
  },

  // ========== CUISINE TYPES ==========
  {
    name: 'Sushi Restaurant',
    icon: '🍣',
    image: 'Decor Yellow Sushi.png',
    mapIcon: 'MapIcon_SushiRestaurant.png',
    color: '#FF6B6B',
    tags: [{ key: 'cuisine', value: 'sushi' }]
  },
  {
    name: 'Italian Restaurant',
    icon: '🍕',
    image: 'Decor Yellow Pasta.png',
    mapIcon: 'MapIcon_ItalianRestaurant.png',
    color: '#27AE60',
    tags: [
      { key: 'cuisine', value: 'pizza' },
      { key: 'cuisine', value: 'mediterranean' }
//      { key: 'cuisine', value: 'pasta' },
//      { key: 'cuisine', value: 'italian' }
    ]
  },
  {
    name: 'Ramen Restaurant',
    icon: '🍜',
    image: 'Decor Yellow Ramen Keychain.png',
    mapIcon: 'MapIcon_RamenRestaurant.png',
    color: '#E67E22',
    tags: [
      { key: 'cuisine', value: 'chinese' },
      { key: 'cuisine', value: 'noodle' },
      { key: 'cuisine', value: 'ramen' },
      { key: 'cuisine', value: 'udon' },
      { key: 'cuisine', value: 'soba' }
    ]
  },
  {
    name: 'Curry Restaurant',
    icon: '🍛',
    image: 'Decor Yellow Curry Bowl.png',
    mapIcon: 'MapIcon_Curry.png',
    color: '#D35400',
    tags: [
      { key: 'cuisine', value: 'curry' },
      { key: 'cuisine', value: 'indian' },
      { key: 'cuisine', value: 'sri_lankan' }
//      { key: 'cuisine', value: 'nepalese' }
    ]
  },
  {
    name: 'Mexican Restaurant',
    icon: '🌮',
    image: 'Decor Yellow Taco.png',
    mapIcon: 'MapIcon_MexicanRestaurant.png',
    color: '#E74C3C',
    tags: [
      { key: 'cuisine', value: 'mexican' }
//      { key: 'cuisine', value: 'tex-mex' }
    ]
  },
  {
    name: 'Korean Restaurant',
    icon: '🥬',
    image: 'Decor Yellow Kimchi.png',
    mapIcon: 'MapIcon_KoreanRestaurant.png',
    color: '#E91E63',
    tags: [{ key: 'cuisine', value: 'korean' }]
  },

  // ========== NATURE ==========
  {
    name: 'Forest',
    icon: '🌲',
    image: 'Decor Yellow Acorn.png',
    mapIcon: 'MapIcon_Forest.png',
    color: '#228B22',
    tags: [
      { key: 'natural', value: 'wood' },
      { key: 'landuse', value: 'forest' }
    ]
  },
  {
    name: 'Waterside',
    icon: '🎣',
    image: 'Decor Yellow Fishing Lure.png',
    mapIcon: 'MapIcon_Water.png',
    color: '#3498DB',
    tags: [{ key: 'natural', value: 'water' }]
  },
  {
    name: 'Beach',
    icon: '🏖️',
    image: 'Decor Yellow Shell.png',
    mapIcon: 'MapIcon_Beach.png',
    color: '#F4D03F',
    tags: [{ key: 'natural', value: 'beach' }]
  },
  {
    name: 'Park',
    icon: '🍀',
    image: 'Decor Yellow Clover.png',
    mapIcon: 'MapIcon_Park.png',
    color: '#32CD32',
    tags: [{ key: 'leisure', value: 'park' }]
  },
  {
    name: 'Mountain',
    icon: '⛰️',
    image: 'Decor Yellow Mountain Pin Badge.png',
    mapIcon: 'MapIcon_Mountain.png',
    color: '#7F8C8D',
    tags: [{ key: 'natural', value: 'peak' }]
  },

  // ========== TRANSPORTATION ==========
  {
    name: 'Airport',
    icon: '✈️',
    image: 'Decor Yellow Golden Toy Airplane.png', // Yellow — only color available
    mapIcon: 'MapIcon_AirPort.png',
    color: '#5DADE2',
    tags: [
      { key: 'aeroway', value: 'aerodrome' }
//      { key: 'aeroway', value: 'heliport' }
    ]
  },
  {
    name: 'Station',
    icon: '🚂',
    image: 'Decor Yellow Paper Train.png',
    mapIcon: 'MapIcon_Station.png',
    color: '#1ABC9C',
    tags: [
      { key: 'railway', value: 'station' },
      { key: 'building', value: 'train_station' }
    ]
  },
  {
    name: 'Bus Stop',
    icon: '🚌',
    image: 'Decor Yellow Bus Papercraft.png',
    mapIcon: 'MapIcon_BusStop.png',
    color: '#9B59B6',
    tags: [{ key: 'highway', value: 'bus_stop' }]
  },
  {
    name: 'Bridge',
    icon: '🌉',
    image: 'Decor Yellow Bridge Pin Badge.png',
    mapIcon: 'MapIcon_Bridge.png',
    color: '#95A5A6',
    tags: [
      { key: 'bridge', value: 'yes' }
//      { key: 'bridge', value: 'viaduct' }
    ]
  },

  // ========== ENTERTAINMENT ==========
  {
    name: 'Movie Theater',
    icon: '🍿',
    image: 'Decor Yellow Popcorn Snack.png',
    mapIcon: 'MapIcon_Theatre.png',
    color: '#C0392B',
    tags: [{ key: 'amenity', value: 'cinema' }]
  },
  {
    name: 'Zoo',
    icon: '🦁',
    image: 'Decor Yellow Stag Beetle.png',       // xxxIce — only color available
    mapIcon: 'MapIcon_Zoo.png',
    color: '#F1C40F',
    tags: [{ key: 'tourism', value: 'zoo' }]
  },
  {
    name: 'Stadium',
    icon: '🏟️',
    image: 'Decor Yellow Rosette.png',
    mapIcon: 'MapIcon_Stadium.png',
    color: '#2ECC71',
    tags: [{ key: 'leisure', value: 'stadium' }]
  },
  {
    name: 'Theme Park',
    icon: '🎢',
    image: 'Decor Yellow Theme Park Ticket 1.png',
    mapIcon: 'MapIcon_AmusementPark.png',
    color: '#E91E63',
    tags: [{ key: 'tourism', value: 'theme_park' }]
  },

  // ========== SERVICES ==========
  {
    name: 'Pharmacy',
    icon: '💊',
    image: 'Decor Yellow Toothbrush.png',
    mapIcon: 'MapIcon_Pharmacy.png',
    color: '#00BCD4',
    tags: [{ key: 'amenity', value: 'pharmacy' }]
  },
  {
    name: 'Post Office',
    icon: '📮',
    image: 'Decor Yellow Stamp.png',
    mapIcon: 'MapIcon_Posts.png',
    color: '#FF5722',
    tags: [{ key: 'amenity', value: 'post_office' }]
  },
  {
    name: 'Hair Salon',
    icon: '✂️',
    image: 'Decor Yellow Scissors.png',
    mapIcon: 'MapIcon_Salon.png',
    color: '#FF4081',
    tags: [{ key: 'shop', value: 'hairdresser' }]
  },
  {
    name: 'Library & Bookstore',
    icon: '📚',
    image: 'Decor Yellow Tiny Book.png',
    mapIcon: 'MapIcon_Library.png',
    color: '#795548',
    tags: [
      { key: 'amenity', value: 'library' },
      { key: 'shop', value: 'books' }
    ]
  },
  {
    name: 'Hotel',
    icon: '🏨',
    image: 'Decor Yellow Hotel Amenities.png',
    mapIcon: 'MapIcon_Hotel.png',
    color: '#673AB7',
    tags: [{ key: 'tourism', value: 'hotel' }]
  },
  {
    name: 'University',
    icon: '🎓',
    image: 'Decor Yellow College Crest Patch.png',
    mapIcon: 'MapIcon_Crest.png', 
    color: '#3F51B5',
    tags: [
      { key: 'amenity', value: 'university' },
      { key: 'amenity', value: 'college' }
//      { key: 'building', value: 'university' }
    ]
  },
  {
    name: 'Laundry',
    icon: '🧺',
    image: 'Decor Yellow Laundry Item.png',
    mapIcon: 'MapIcon_Laundry.png',  
    color: '#00BCD4',
    tags: [
      { key: 'shop', value: 'laundry' },
      { key: 'shop', value: 'dry_cleaning' }
    ]
  },

  // ========== SHOPPING ==========
  {
    name: 'Art Gallery',
    icon: '🎨',
    image: 'Decor Yellow Paint.png',
    mapIcon: 'MapIcon_Museum.png',
    color: '#9C27B0',
    tags: [
      { key: 'shop', value: 'art' }
//      { key: 'tourism', value: 'museum' }
    ]
  },
  {
    name: 'Clothes Store',
    icon: '👕',
    image: 'Decor Yellow Sneaker Keychain.png',
    mapIcon: 'MapIcon_ClosthingStore.png',
    color: '#E91E63',
    tags: [
      { key: 'shop', value: 'clothes' },
      { key: 'shop', value: 'shoes' }
    ]
  },
  {
    name: 'Makeup Store',
    icon: '💄',
    image: 'Decor Yellow Makeup.png',
    mapIcon: 'MapIcon_Cosme.png',
    color: '#9C27B0',
    tags: [
      { key: 'shop', value: 'department_store' }
//      { key: 'shop', value: 'cosmetics' },
//      { key: 'amenity', value: 'pharmacy' }
    ]
  },
  {
    name: 'Appliances Store',
    icon: '📱',
    image: 'Decor Yellow Battery 1.png',          // Yellow — only color available
    mapIcon: 'MapIcon_Electronics.png',
    color: '#607D8B',
    tags: [
      { key: 'shop', value: 'appliance' },
      { key: 'shop', value: 'computer' },
      { key: 'shop', value: 'electronics' }
    ]
  },
  {
    name: 'DIY Store',
    icon: '🔧',
    image: 'Decor Yellow Tool.png',
    mapIcon: 'MapIcon_HardwareStore.png',
    color: '#FF5722',
    tags: [
      { key: 'shop', value: 'doityourself' },
      { key: 'shop', value: 'hardware' }
    ]
  },
  {
    name: 'Stationery Store',
    icon: '✏️',
    image: 'Decor Yellow Stationery.png',
    mapIcon: 'MapIcon_StationeryStore.png',
    color: '#FF5722',
    tags: [
      { key: 'shop', value: 'stationery' },
      { key: 'shop', value: 'craft' }
    ]
  },
  
  // ========== SPECIAL ==========
  {
    name: 'Shrines & Temples',
    icon: '⛩️',
    image: 'Decor Yellow Fortune 1.png',
    mapIcon: 'MapIcon_Omikuji.png',
    color: '#D32F2F',
    tags: [
      { key: 'amenity', value: 'place_of_worship' }
    ]
    // Compound AND-logic groups: all tags within a group must match.
    // Groups are OR'd together. Mirrors pikmin-map's behaviour: requires
    // both building type AND religion to be tagged, which avoids false
    // positives from churches, mosques, etc. tagged amenity=place_of_worship.
//  tagGroups: [
//    [{ key: 'building', value: 'shrine'  }, { key: 'religion', value: 'shinto'   }],
//    [{ key: 'building', value: 'shrine'  }, { key: 'religion', value: 'buddhist' }],
//    [{ key: 'building', value: 'temple'  }, { key: 'religion', value: 'shinto'   }],
//    [{ key: 'building', value: 'temple'  }, { key: 'religion', value: 'buddhist' }],
//  ]
  } 
];

// ===========================
// Overpass query builders
// ===========================

// Server-side limits sent with every query. Lower values get admitted sooner
// on busy public servers (Overpass schedules by timeout × maxsize), and
// [timeout] caps how long a hopeless query can hold a slot.
const OVERPASS_MAXSIZE = 134217728; // 128 MiB (server default is 512 MiB)

/**
 * Build the union of tag-filter statements for a set of decors.
 *
 * Handles two tag matching modes:
 *   tags      – simple OR logic: any single tag match counts
 *   tagGroups – compound AND logic: every tag in a group must match;
 *               groups themselves are OR'd (e.g. Shrines & Temples)
 *
 * Values sharing a key are folded into one anchored regex so each OSM key is
 * scanned once, and identical compound statements are deduplicated.
 *
 * @param {object[]} decors  - Entries from DECOR_MAPPINGS
 * @param {string}   spatial - Spatial filter appended to every statement, e.g.
 *                             "(around:100,lat,lon)" or "(s,w,n,e)". Pass ""
 *                             when the query sets a global [bbox:...].
 * @returns {string[]} Overpass QL statements
 */
function buildFilterStatements(decors, spatial) {
  const tagsByKey = {};
  const compoundLines = new Set();

  decors.forEach(decor => {
    (decor.tags || []).forEach(tag => {
      if (!tagsByKey[tag.key]) tagsByKey[tag.key] = new Set();
      tagsByKey[tag.key].add(tag.value);
    });

    (decor.tagGroups || []).forEach(group => {
      const predicates = group.map(t => `["${t.key}"="${t.value}"]`).join('');
      compoundLines.add(`nwr${predicates}${spatial};`);
    });
  });

  const tagQueries = [];
  for (const [key, values] of Object.entries(tagsByKey)) {
    const valueArray = Array.from(values);
    if (valueArray.length === 1) {
      tagQueries.push(`nwr["${key}"="${valueArray[0]}"]${spatial};`);
    } else {
      const regexPattern = valueArray.map(v => v.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&')).join('|');
      tagQueries.push(`nwr["${key}"~"^(${regexPattern})$"]${spatial};`);
    }
  }

  return [...tagQueries, ...compoundLines];
}

function wrapQuery(settings, statements, out) {
  return `
${settings};
(
  ${statements.join('\n  ')}
);
${out};
  `.trim();
}

/**
 * Build Overpass query for all decor types within detector range.
 * Used by the Express server's /api/decor route.
 */
function buildOverpassQuery(lat, lon, radius = DETECTOR_RANGE) {
  return wrapQuery(
    `[out:json][timeout:25][maxsize:${OVERPASS_MAXSIZE}]`,
    buildFilterStatements(DECOR_MAPPINGS, `(around:${radius},${lat},${lon})`),
    'out center tags qt'
  );
}

/**
 * Build a single Overpass query for multiple decor types within a bounding box.
 * Deduplicates tag queries across categories so the same OSM key/value pair
 * is only fetched once even if several selected decors share it.
 * Used by the Express server's /api/decor-browse(-multi) routes.
 */
function buildOverpassBboxQueryMulti(south, west, north, east, decorNames) {
  const relevantDecors = DECOR_MAPPINGS.filter(d => decorNames.includes(d.name));
  if (relevantDecors.length === 0) return null;

  return wrapQuery(
    `[out:json][timeout:25][maxsize:${OVERPASS_MAXSIZE}]`,
    buildFilterStatements(relevantDecors, `(${south},${west},${north},${east})`),
    'out center tags qt'
  );
}

/**
 * Build Overpass query for a specific decor type within a bounding box.
 */
function buildOverpassBboxQuery(south, west, north, east, decorName) {
  return buildOverpassBboxQueryMulti(south, west, north, east, [decorName]);
}

/**
 * Build the query the browser's tile cache uses (see decor-tiles.js).
 *
 * Differences from the bbox query above:
 *   - A global [bbox:...] setting instead of repeating the bbox per statement.
 *   - `out tags bb` instead of `out center tags`: nodes keep their exact
 *     coordinate and ways/relations come back with their bounding box, so the
 *     cache can file each element under every tile it overlaps.
 *
 * @param {number} timeoutSec - Server-side [timeout]; keep small for small areas
 */
function buildOverpassTileQuery(south, west, north, east, decorNames, timeoutSec = 15) {
  const relevantDecors = DECOR_MAPPINGS.filter(d => decorNames.includes(d.name));
  if (relevantDecors.length === 0) return null;

  return wrapQuery(
    `[out:json][timeout:${timeoutSec}][maxsize:${OVERPASS_MAXSIZE}][bbox:${south},${west},${north},${east}]`,
    buildFilterStatements(relevantDecors, ''),
    'out tags bb qt'
  );
}

/**
 * Match OSM element tags to ALL matching decor categories.
 * Returns an array of all decor types that match (supports double/multi-decor).
 * Handles semicolon-delimited OSM values (e.g. cuisine=pizza;burger).
 */
function matchDecorCategories(tags) {
  // Expand semicolon-delimited OSM values into flat key→[values] map
  const expandedValues = {};
  for (const [key, value] of Object.entries(tags)) {
    if (typeof value === 'string') {
      expandedValues[key] = value.split(';').map(v => v.trim());
    }
  }

  const matches = [];
  for (const decor of DECOR_MAPPINGS) {
    let matched = false;

    // Simple OR tags: any single tag match is enough
    for (const decorTag of (decor.tags || [])) {
      const tagValues = expandedValues[decorTag.key];
      if (tagValues && tagValues.includes(decorTag.value)) {
        matched = true;
        break;
      }
    }

    // Compound AND tag groups: every tag in a group must match; groups are OR'd
    if (!matched) {
      for (const group of (decor.tagGroups || [])) {
        if (group.every(t => {
          const vals = expandedValues[t.key];
          return vals && vals.includes(t.value);
        })) {
          matched = true;
          break;
        }
      }
    }

    if (matched) matches.push(decor);
  }
  return matches;
}

// Browser: expose as globals (no module system). Node: the Express server requires this file directly.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    DECOR_MAPPINGS,
    DETECTOR_RANGE,
    buildOverpassQuery,
    buildOverpassBboxQuery,
    buildOverpassBboxQueryMulti,
    buildOverpassTileQuery,
    matchDecorCategories
  };
} else {
  window.DECOR_MAPPINGS = DECOR_MAPPINGS;
  window.DETECTOR_RANGE = DETECTOR_RANGE;
  window.buildOverpassQuery = buildOverpassQuery;
  window.buildOverpassBboxQuery = buildOverpassBboxQuery;
  window.buildOverpassBboxQueryMulti = buildOverpassBboxQueryMulti;
  window.buildOverpassTileQuery = buildOverpassTileQuery;
  window.matchDecorCategories = matchDecorCategories;
}
