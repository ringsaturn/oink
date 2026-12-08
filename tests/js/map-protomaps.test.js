// Covers assets/js/map-protomaps.js, the Protomaps adapter published with
// Leaflet: it falls back to a raster layer without a vector source, reads the
// flavor from the tiles fragment, turns failed vector tiles (an empty 404 or
// 503 included) into Leaflet tile errors, and leaves aborted requests and
// PMTiles archive sources alone.
// Rendered tiles belong to the documentation site's browser suite.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const SOURCE = fs.readFileSync(path.join(__dirname, '../../assets/js/map-protomaps.js'), 'utf8');
const SITE = { protomaps: { url: 'https://tiles.example.org/world.pmtiles', lang: 'ja', maxDataZoom: 14 } };
const COORDS = { z: 3, x: 6, y: 2 };

// One vector layer as protomaps-leaflet builds it: a view whose tile cache
// holds a source, and a createTile that reports every tile as loaded.
function stubVectorLayer(options, tile) {
  const source = options.source || {
    url: 'https://tiles.example.org/{z}/{x}/{y}.mvt',
    get() {
      return window.fetch(this.url);
    },
  };
  const view = { tileCache: { source }, getDisplayTile: tile };
  return {
    options,
    view,
    source,
    views: new Map([['', view]]),
    createTile(coords, done) {
      view.getDisplayTile(coords).then(
        () => done(undefined, 'canvas'),
        () => done(undefined, 'canvas'),
      );
      return 'canvas';
    },
  };
}

let window;

function load(opts = {}) {
  const calls = [];
  window = {
    L: {
      tileLayer(url, options) {
        calls.push(['tiles', url, options]);
        return { raster: true };
      },
    },
    protomapsL: opts.noRenderer
      ? undefined
      : {
          leafletLayer(options) {
            calls.push(['vector', options]);
            return stubVectorLayer({ ...options, source: opts.source }, opts.tile || (() => Promise.resolve([])));
          },
        },
    fetch: opts.fetch,
  };
  vm.runInNewContext(SOURCE, { window, Set, Error });
  return { calls, window };
}

function tileOutcome(layer) {
  return new Promise((resolve) => layer.createTile(COORDS, (error) => resolve(error)));
}

test('without a vector source or renderer the adapter is a raster tile layer', () => {
  const plain = load();
  plain.window.OinkMapLayer('https://tile.example.org/{z}/{x}/{y}.png', { maxZoom: 19 }, {});
  const missing = load({ noRenderer: true });
  missing.window.OinkMapLayer('https://tiles.example.org/world.pmtiles#light', { maxZoom: 19 }, SITE);
  assert.deepEqual(plain.calls.map((call) => call[0]), ['tiles']);
  assert.deepEqual(missing.calls.map((call) => call[0]), ['tiles']);
});

test('the tiles fragment names the flavor; the site config names language and data zoom', () => {
  const page = load();
  page.window.OinkMapLayer('https://tiles.example.org/world.pmtiles#black', { maxZoom: 18 }, SITE);
  assert.equal(
    JSON.stringify(page.calls[0]),
    JSON.stringify([
      'vector',
      { url: 'https://tiles.example.org/world.pmtiles', flavor: 'black', lang: 'ja', maxDataZoom: 14, maxZoom: 18, attribution: '' },
    ]),
  );
});

test('a failed vector tile reaches Leaflet as an error; aborted and loaded tiles do not', async () => {
  let answer = () => Promise.reject(new Error('HTTP 503'));
  const page = load({ tile: () => answer() });
  const layer = page.window.OinkMapLayer('https://tiles.example.org/world.pmtiles#light', {}, SITE);
  assert.match(String(await tileOutcome(layer)), /vector tile failed/);
  answer = () => Promise.reject(Object.assign(new Error('zoom moved'), { name: 'AbortError' }));
  assert.equal(await tileOutcome(layer), undefined, 'an aborted request is not a failure');
  answer = () => Promise.reject(new Error('HTTP 503'));
  await layer.view.getDisplayTile(COORDS).catch(() => {});
  answer = () => Promise.resolve([]);
  assert.equal(await tileOutcome(layer), undefined, 'a later success clears the failure');
});

test('a template source rejects any non-2xx answer and restores fetch afterwards', async () => {
  const statuses = [404, 200];
  const fetch = () => {
    const status = statuses.shift();
    return Promise.resolve({ ok: status < 300, status });
  };
  const page = load({ fetch });
  const layer = page.window.OinkMapLayer('https://tiles.example.org/{z}/{x}/{y}.mvt#light', {}, SITE);
  await assert.rejects(layer.source.get(COORDS), /answered HTTP 404/);
  assert.equal(page.window.fetch, fetch, 'the global is restored once get() returns');
  assert.equal((await layer.source.get(COORDS)).status, 200);
});

test('a PMTiles archive source is left as it is', () => {
  const get = () => 'archive';
  const source = { url: 'https://tiles.example.org/world.pmtiles', p: {}, get };
  const page = load({ source });
  const layer = page.window.OinkMapLayer('https://tiles.example.org/world.pmtiles#light', {}, SITE);
  assert.equal(layer.source.get, get);
});
