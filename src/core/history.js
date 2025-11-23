/**
 * History manager for undo/redo functionality
 * Tracks changes to the map data and allows reverting to previous states
 */

const clone = require('clone');

const MAX_HISTORY_SIZE = 50;

module.exports = function createHistory(context) {
  let undoStack = [];
  let redoStack = [];
  let isUndoRedo = false;

  const history = {};

  /**
   * Push a new state to the history stack
   * Called automatically when data changes
   */
  history.push = function (state) {
    // Don't record history during undo/redo operations
    if (isUndoRedo) return;

    // Deep clone the state to prevent reference issues
    const clonedState = clone(state, false);

    undoStack.push(clonedState);

    // Clear redo stack when new action is performed
    redoStack = [];

    // Limit history size to prevent memory issues
    if (undoStack.length > MAX_HISTORY_SIZE) {
      undoStack.shift();
    }
  };

  /**
   * Check if undo is available
   */
  history.canUndo = function () {
    return undoStack.length > 1;
  };

  /**
   * Check if redo is available
   */
  history.canRedo = function () {
    return redoStack.length > 0;
  };

  /**
   * Undo the last action
   * Returns the previous state or null if nothing to undo
   */
  history.undo = function () {
    if (!history.canUndo()) return null;

    isUndoRedo = true;

    // Move current state to redo stack
    const currentState = undoStack.pop();
    redoStack.push(currentState);

    // Get previous state
    const previousState = undoStack[undoStack.length - 1];

    // Apply the previous state
    context.data.set({ map: clone(previousState.map, false) }, 'history');

    isUndoRedo = false;

    // Update UI state
    history.updateUI();

    return previousState;
  };

  /**
   * Redo the last undone action
   * Returns the restored state or null if nothing to redo
   */
  history.redo = function () {
    if (!history.canRedo()) return null;

    isUndoRedo = true;

    // Get state from redo stack
    const nextState = redoStack.pop();
    undoStack.push(nextState);

    // Apply the state
    context.data.set({ map: clone(nextState.map, false) }, 'history');

    isUndoRedo = false;

    // Update UI state
    history.updateUI();

    return nextState;
  };

  /**
   * Clear all history
   */
  history.clear = function () {
    undoStack = [];
    redoStack = [];
    history.updateUI();
  };

  /**
   * Initialize history with current state
   */
  history.init = function () {
    const currentMap = context.data.get('map');
    if (currentMap) {
      undoStack = [{ map: clone(currentMap, false) }];
    }
    redoStack = [];
    history.updateUI();
  };

  /**
   * Update UI elements to reflect undo/redo availability
   */
  history.updateUI = function () {
    // Update undo button state
    const undoBtn = d3.select('.history-undo');
    if (undoBtn.node()) {
      undoBtn
        .classed('disabled', !history.canUndo())
        .attr('title', history.canUndo() ? 'Undo (Ctrl+Z)' : 'Nothing to undo');
    }

    // Update redo button state
    const redoBtn = d3.select('.history-redo');
    if (redoBtn.node()) {
      redoBtn
        .classed('disabled', !history.canRedo())
        .attr('title', history.canRedo() ? 'Redo (Ctrl+Y)' : 'Nothing to redo');
    }
  };

  /**
   * Get the number of undo steps available
   */
  history.undoCount = function () {
    return Math.max(0, undoStack.length - 1);
  };

  /**
   * Get the number of redo steps available
   */
  history.redoCount = function () {
    return redoStack.length;
  };

  return history;
};
