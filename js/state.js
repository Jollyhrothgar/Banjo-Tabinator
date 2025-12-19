/**
 * State Management Module
 *
 * Manages application state and provides mutation functions.
 * State is kept in a single object for easy serialization and future undo/redo support.
 */

import { DURATIONS, DEFAULT_TUNING } from './music.js';

// Application state - single source of truth
export const state = {
    tuning: { ...DEFAULT_TUNING },
    mainCapo: 0,
    fifthCapo: 0,
    currentDuration: 'quarter',

    // bars[index][string][position] = { fret: number, duration: number }
    // Dynamic array of bars (starts with 4 bars)
    bars: Array(4).fill(null).map(() => ({
        1: {}, 2: {}, 3: {}, 4: {}, 5: {}
    })),

    // Focused position for keyboard input
    focusedPosition: null,

    // Multi-digit fret entry buffer
    fretInputBuffer: ''
};

/**
 * Check if placing a note would conflict with existing notes
 */
export function hasConflict(barIndex, string, startPos, duration) {
    const endPos = startPos + duration;
    const notes = state.bars[barIndex][string];

    for (let pos in notes) {
        const notePos = parseInt(pos);
        const noteDur = notes[pos].duration;
        const noteEnd = notePos + noteDur;

        if (!(endPos <= notePos || startPos >= noteEnd)) {
            return true;
        }
    }
    return false;
}

/**
 * Place a note at the specified position
 * @returns {boolean} true if successful, false if conflict
 */
export function placeNote(barIndex, string, position, fret) {
    const duration = DURATIONS[state.currentDuration];

    if (hasConflict(barIndex, string, position, duration)) {
        return false;
    }

    state.bars[barIndex][string][position] = {
        fret: fret,
        duration: duration
    };

    return true;
}

/**
 * Delete a note at the specified position
 */
export function deleteNote(barIndex, string, position) {
    delete state.bars[barIndex][string][position];
}

/**
 * Create empty bar data structure
 */
export function emptyBarData() {
    return { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} };
}

/**
 * Deep copy bar data for duplication
 */
export function copyBarData(barIndex) {
    const data = {};
    for (let string = 1; string <= 5; string++) {
        data[string] = JSON.parse(JSON.stringify(state.bars[barIndex][string]));
    }
    return data;
}

/**
 * Duplicate a bar (insert copy after current bar)
 */
export function duplicateBar(barIndex) {
    const copyData = copyBarData(barIndex);
    state.bars.splice(barIndex + 1, 0, copyData);
}

/**
 * Delete a bar (minimum 1 bar remains)
 */
export function deleteBar(barIndex) {
    if (state.bars.length <= 1) {
        state.bars[0] = emptyBarData();
    } else {
        state.bars.splice(barIndex, 1);
    }
}

/**
 * Set the focused position for keyboard input
 */
export function setFocusedPosition(barIndex, string, xPos) {
    state.focusedPosition = { barIndex, string, xPos };
    state.fretInputBuffer = '';
}

/**
 * Clear the focused position
 */
export function clearFocusedPosition() {
    state.focusedPosition = null;
    state.fretInputBuffer = '';
}

/**
 * Load state from a data object (e.g., from JSON file)
 */
export function loadState(data) {
    if (data.tuning) {
        state.tuning = { ...DEFAULT_TUNING, ...data.tuning };
    }
    if (typeof data.mainCapo === 'number') {
        state.mainCapo = data.mainCapo;
    }
    if (typeof data.fifthCapo === 'number') {
        state.fifthCapo = data.fifthCapo;
    }
    if (Array.isArray(data.bars)) {
        state.bars = data.bars;
    }
}

/**
 * Export state to a serializable object
 */
export function exportState() {
    return {
        version: 1,
        tuning: state.tuning,
        mainCapo: state.mainCapo,
        fifthCapo: state.fifthCapo,
        bars: state.bars
    };
}
