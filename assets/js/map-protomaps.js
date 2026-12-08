// Protomaps basemap for map fences. scripts.html publishes this file after
// Leaflet and protomaps-leaflet in one engine script, only on sites that set
// params.map.protomaps; content-components.js then calls OinkMapLayer in place
// of L.tileLayer.
//
// map-config.html writes the light and dark "tiles" as `<url>#<flavor>`, so
// the runtime's theme switch, dark fallback and click-to-load host list work
// on them unchanged. This file turns one of them into a vector layer that
// reports failures the way a raster tile layer does.
(function () {
  'use strict';

  function tileKey(coords) {
    return coords.z + '/' + coords.x + '/' + coords.y;
  }

  // protomaps-leaflet's ZxySource parses whatever body comes back, so an empty
  // 404 or 503 paints as a blank tile while an HTML error page throws. Its
  // fetch starts synchronously inside get(); swapping the global for exactly
  // that call makes every non-2xx answer reject, as a network error does.
  // A PMTiles archive source (it holds `p`) checks statuses itself.
  function checkStatus(source) {
    if (!source || source.p || typeof source.url !== 'string' || typeof source.get !== 'function') return;
    var get = source.get;
    source.get = function () {
      var realFetch = window.fetch;
      window.fetch = function (input, init) {
        return realFetch.call(window, input, init).then(function (response) {
          if (!response.ok) throw new Error('vector tile ' + input + ' answered HTTP ' + response.status);
          return response;
        });
      };
      try {
        return get.apply(source, arguments);
      } finally {
        window.fetch = realFetch;
      }
    };
  }

  window.OinkMapLayer = function (template, options, site) {
    var L = window.L;
    var P = window.protomapsL;
    var vector = site && site.protomaps;
    var hash = typeof template === 'string' ? template.lastIndexOf('#') : -1;
    if (!vector || !P || typeof P.leafletLayer !== 'function' || hash < 0) {
      return L.tileLayer(template, options);
    }
    var layer = P.leafletLayer({
      url: template.slice(0, hash),
      flavor: template.slice(hash + 1),
      lang: vector.lang || 'en',
      maxDataZoom: vector.maxDataZoom || 15,
      maxZoom: options && options.maxZoom,
      // The map's own control carries the site's attribution.
      attribution: '',
    });
    // protomaps-leaflet logs a failed tile, paints the flavor's background and
    // tells Leaflet the tile loaded. Remember which tiles failed (an aborted
    // request, after the zoom moved on, is not a failure) and hand that error
    // to Leaflet's callback, which then fires 'tileerror'.
    var failed = new Set();
    var views = layer && layer.views;
    if (views && typeof views.forEach === 'function') {
      views.forEach(function (view) {
        checkStatus(view && view.tileCache && view.tileCache.source);
        var getDisplayTile = view && view.getDisplayTile;
        if (typeof getDisplayTile !== 'function') return;
        view.getDisplayTile = function (coords) {
          return getDisplayTile.apply(view, arguments).then(
            function (value) {
              failed.delete(tileKey(coords));
              return value;
            },
            function (error) {
              if (!error || error.name !== 'AbortError') failed.add(tileKey(coords));
              throw error;
            },
          );
        };
      });
    }
    var createTile = layer.createTile;
    if (typeof createTile === 'function') {
      layer.createTile = function (coords, done) {
        return createTile.call(this, coords, function (error, tile) {
          if (!error && failed.delete(tileKey(coords))) error = new Error('vector tile failed');
          done(error, tile);
        });
      };
    }
    return layer;
  };
})();
