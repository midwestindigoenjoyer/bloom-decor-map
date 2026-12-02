# Pikmin Decor Map
 
An interactive map for  Pikmin Bloom decor locations.

Queries OpenStreetMap data to show which decor types are available at a given location on the map.

*See [Accuracy Notes](#accuracy-notes)

---

## How it works

1. Search an address or click/tap the map.
2. The browser queries the [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) for OSM elements near that point.
3. Each element's tags are matched against decor category definitions.
4. Matching locations are rendered on the map, with a results list sorted by distance.

You can also pick a decor type first and see all matching locations in the current map viewport.

### Overpass reliability and caching

Public Overpass servers are often overloaded, so data access is built to avoid them where possible and survive them failing:

- **Mirror pool** (`public/overpass-client.js`): VK (`maps.vk.com`, `maps.mail.ru`), then `overpass.private.coffee`, with `overpass-api.de` as the last resort. If a mirror hasn't answered within 5s, the next one is started in parallel and the first good response wins. Mirrors that return 429/5xx or time out are skipped for 30–60s. Responses that are HTTP 200 but carry an Overpass runtime-error `remark` (server-side timeout / out of memory) count as failures, not as "no decor here".
- **Tile cache** (`public/decor-tiles.js`): requests are snapped to zoom-15 map tiles (~1.2 km) and cached per tile and per decor category in IndexedDB for 14 days. Revisiting an area, re-selecting a category, or searching near an earlier search makes no network request. Only missing tiles are fetched when panning. Editing a category's tags in `decor-mappings.js` invalidates that category's cached tiles automatically.
- **One request at a time**: Overpass requests from the page are queued, and Browse categories picked while a request is in flight are merged into a single follow-up query.
- In Browse, **Refresh** loads the current view from cache where possible; pressing it again on the same view forces a fresh fetch.
- Run `DecorTiles.clear()` in the browser console to wipe the cache.

The Express dev server (`npm start`) uses the same mirror client (`utils/overpass.js`) for its `/api/*` routes, but does not cache.

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) v18+

### Install and run

```bash
npm install
npm start
```

The server starts on `http://localhost:3000` by default. Set `PORT` to change it.

Enable verbose request/response logging with `DEBUG=true`:

```bash
DEBUG=true npm start
```

---

## Decor mappings

Thank you to [pixlpirate's pikmin map](https://github.com/pixlpirate/pikmin-map) project for already sorting out how the game interprets OSM data. To avoid re-inventing the wheel, I referenced this data when mapping the decor to OSM tags.

`public/decor-mappings.js` contains 39 decor categories, each mapping one or more OSM tag.

Example:
```js
{
    name: 'Bakery',
    image: 'Decor Red Baguette.png',
    mapIcon: 'MapIcon_Bakery.png',
    color: '#D4A574',
    tags: [
      { key: 'shop', value: 'bakery' },
      { key: 'cuisine', value: 'pretzel' }
    ]
  }
```

A location matches the **Bakery** category if it has `shop=bakery` **or** `cuisine=pretzel`. One location can match multiple categories, which the UI handles by showing multiple types on a single (expanded) pin on the map. The sidebar also shows more detailed information about locations, including each decor type it satisfies.

To add or adjust a category, edit the `DECOR_MAPPINGS` array. OSM tag reference: [taginfo.openstreetmap.org](https://taginfo.openstreetmap.org/)

---

## Accuracy notes

- This tool uses **live OSM data**. Pikmin Bloom uses OSM data that may be years out of date, so results can differ from the game.
- Pikmin Bloom also pulls from Foursquare, but this data is not accessible, and even if it were, it would be impossible to calibrate without being able to see the game's source code. Most of the game data seems to come from OSM anyway.
- The game's detector range is **100 meters** (`DETECTOR_RANGE` in `public/decor-mappings.js`).
- Search matches nodes by exact distance, and ways/relations (parks, large buildings, etc.) when their **bounding box** is within range. This is slightly more generous than OSM geometry for large or oddly shaped areas (e.g. an L-shaped park can match from its empty corner).
