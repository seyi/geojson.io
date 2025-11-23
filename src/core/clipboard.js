/**
 * Clipboard manager for copy/paste feature functionality
 * Supports copying features to clipboard and pasting with offset
 */

const clone = require('clone');

module.exports = function createClipboard(context) {
  let copiedFeatures = [];
  let pasteCount = 0;

  // Offset for pasted features (to avoid overlap)
  const PASTE_OFFSET = 0.001; // ~100m at equator

  const clipboard = {};

  /**
   * Copy selected features to clipboard
   * @param {Array} features - Array of GeoJSON features to copy
   */
  clipboard.copy = function (features) {
    if (!features || features.length === 0) return false;

    // Deep clone features to prevent reference issues
    copiedFeatures = features.map((f) => clone(f, false));
    pasteCount = 0;

    // Show feedback
    const flash = require('../ui/flash');
    flash(
      context.container,
      `Copied ${copiedFeatures.length} feature${
        copiedFeatures.length > 1 ? 's' : ''
      }`
    ).classed('success', true);

    return true;
  };

  /**
   * Paste features from clipboard
   * Features are offset slightly to avoid exact overlap
   */
  clipboard.paste = function () {
    if (copiedFeatures.length === 0) {
      const flash = require('../ui/flash');
      flash(context.container, 'Nothing to paste');
      return null;
    }

    pasteCount++;

    // Calculate offset based on paste count
    const offset = PASTE_OFFSET * pasteCount;

    // Clone and offset features
    const pastedFeatures = copiedFeatures.map((feature) => {
      const cloned = clone(feature, false);

      // Remove any existing id
      delete cloned.id;

      // Offset the geometry
      cloned.geometry = offsetGeometry(cloned.geometry, offset);

      return cloned;
    });

    // Add to map data
    context.data.mergeFeatures(pastedFeatures, 'clipboard');

    // Show feedback
    const flash = require('../ui/flash');
    flash(
      context.container,
      `Pasted ${pastedFeatures.length} feature${
        pastedFeatures.length > 1 ? 's' : ''
      }`
    ).classed('success', true);

    return pastedFeatures;
  };

  /**
   * Cut selected features (copy and delete)
   * @param {Array} features - Array of GeoJSON features to cut
   * @param {Array} featureIds - Array of feature IDs to delete
   */
  clipboard.cut = function (features, featureIds) {
    if (!features || features.length === 0) return false;

    // Copy features first
    copiedFeatures = features.map((f) => clone(f, false));
    pasteCount = 0;

    // Delete the features from the map
    const mapData = context.data.get('map');
    const newFeatures = mapData.features.filter(
      (_, index) => !featureIds.includes(index)
    );

    context.data.set(
      {
        map: {
          type: 'FeatureCollection',
          features: newFeatures
        }
      },
      'clipboard'
    );

    // Show feedback
    const flash = require('../ui/flash');
    flash(
      context.container,
      `Cut ${copiedFeatures.length} feature${
        copiedFeatures.length > 1 ? 's' : ''
      }`
    ).classed('success', true);

    return true;
  };

  /**
   * Check if clipboard has features
   */
  clipboard.hasFeatures = function () {
    return copiedFeatures.length > 0;
  };

  /**
   * Get the number of features in clipboard
   */
  clipboard.count = function () {
    return copiedFeatures.length;
  };

  /**
   * Clear the clipboard
   */
  clipboard.clear = function () {
    copiedFeatures = [];
    pasteCount = 0;
  };

  /**
   * Offset a geometry by a given amount
   * @param {Object} geometry - GeoJSON geometry
   * @param {number} offset - Offset amount in degrees
   */
  function offsetGeometry(geometry, offset) {
    const cloned = clone(geometry, false);

    switch (cloned.type) {
      case 'Point':
        cloned.coordinates = offsetCoords(cloned.coordinates, offset);
        break;

      case 'MultiPoint':
      case 'LineString':
        cloned.coordinates = cloned.coordinates.map((c) =>
          offsetCoords(c, offset)
        );
        break;

      case 'MultiLineString':
      case 'Polygon':
        cloned.coordinates = cloned.coordinates.map((ring) =>
          ring.map((c) => offsetCoords(c, offset))
        );
        break;

      case 'MultiPolygon':
        cloned.coordinates = cloned.coordinates.map((polygon) =>
          polygon.map((ring) => ring.map((c) => offsetCoords(c, offset)))
        );
        break;

      case 'GeometryCollection':
        cloned.geometries = cloned.geometries.map((g) =>
          offsetGeometry(g, offset)
        );
        break;
    }

    return cloned;
  }

  /**
   * Offset coordinate pair
   */
  function offsetCoords(coords, offset) {
    return [coords[0] + offset, coords[1] + offset];
  }

  return clipboard;
};
