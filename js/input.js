/**
 * Input Module
 *
 * Handles keyboard and mouse input for the tablature editor.
 * Manages focus state, navigation, and fret entry.
 */

import { state, placeNote, deleteNote, setFocusedPosition, clearFocusedPosition } from './state.js';
import { DURATIONS, DURATION_KEYS } from './music.js';

// Callbacks for actions that affect rendering or UI
let onNoteChange = null;
let onDurationChange = null;
let onFocusChange = null;
let onInputBufferChange = null;

/**
 * Set callback handlers for input actions
 */
export function setInputCallbacks(callbacks) {
    onNoteChange = callbacks.onNoteChange;
    onDurationChange = callbacks.onDurationChange;
    onFocusChange = callbacks.onFocusChange;
    onInputBufferChange = callbacks.onInputBufferChange;
}

/**
 * Handle position click (focus on a position for input)
 */
export function handlePositionClick(barIndex, string, xPos) {
    const oldPosition = state.focusedPosition ? { ...state.focusedPosition } : null;
    setFocusedPosition(barIndex, string, xPos);

    if (onFocusChange) {
        onFocusChange(oldPosition, state.focusedPosition);
    }
}

/**
 * Handle note click (delete the note)
 */
export function handleNoteClick(barIndex, string, xPos) {
    deleteNote(barIndex, string, xPos);
    clearFocus();
    if (onNoteChange) onNoteChange();
}

/**
 * Clear focus and reset input state
 */
export function clearFocus() {
    const oldPosition = state.focusedPosition ? { ...state.focusedPosition } : null;
    clearFocusedPosition();

    if (onFocusChange) {
        onFocusChange(oldPosition, null);
    }
}

/**
 * Initialize keyboard event listener
 */
export function initKeyboardHandler() {
    document.addEventListener('keydown', handleKeyDown);
}

/**
 * Main keyboard event handler
 */
function handleKeyDown(e) {
    // Duration shortcuts (Ctrl+key)
    if (e.ctrlKey && !e.shiftKey) {
        const key = e.key.toLowerCase();
        if (DURATION_KEYS[key]) {
            e.preventDefault();
            state.currentDuration = DURATION_KEYS[key];
            if (onDurationChange) onDurationChange();
            return;
        }
    }

    // Handle focused position input
    if (state.focusedPosition) {
        handleFocusedInput(e);
    }
}

/**
 * Handle input when a position is focused
 */
function handleFocusedInput(e) {
    const key = e.key;
    const { barIndex, string, xPos } = state.focusedPosition;

    // Backspace - delete from buffer or remove note
    if (key === 'Backspace') {
        e.preventDefault();
        if (state.fretInputBuffer.length > 0) {
            state.fretInputBuffer = state.fretInputBuffer.slice(0, -1);
            if (onInputBufferChange) onInputBufferChange();
        } else {
            deleteNote(barIndex, string, xPos);
            if (onNoteChange) onNoteChange();
        }
        return;
    }

    // Delete - remove note
    if (key === 'Delete') {
        e.preventDefault();
        deleteNote(barIndex, string, xPos);
        state.fretInputBuffer = '';
        if (onNoteChange) onNoteChange();
        if (onInputBufferChange) onInputBufferChange();
        return;
    }

    // Escape - unfocus
    if (key === 'Escape') {
        e.preventDefault();
        clearFocus();
        return;
    }

    // Enter - confirm multi-digit entry
    if (key === 'Enter') {
        e.preventDefault();
        if (state.fretInputBuffer.length > 0) {
            const fret = parseInt(state.fretInputBuffer);
            if (fret >= 0 && fret <= 22) {
                if (placeNote(barIndex, string, xPos, fret)) {
                    if (onNoteChange) onNoteChange();
                    clearFocus();
                }
            } else {
                alert('Fret must be between 0 and 22');
                state.fretInputBuffer = '';
                if (onInputBufferChange) onInputBufferChange();
            }
        }
        return;
    }

    // Number input
    if (/^\d$/.test(key) && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleNumberInput(key, barIndex, string, xPos);
        return;
    }

    // Arrow key navigation
    if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(key)) {
        e.preventDefault();
        navigatePosition(key, barIndex, string, xPos);
        return;
    }

    // Tab - advance by current duration
    if (key === 'Tab') {
        e.preventDefault();
        const step = e.shiftKey ? -DURATIONS[state.currentDuration] : DURATIONS[state.currentDuration];
        navigateByStep(barIndex, string, xPos, step);
        return;
    }
}

/**
 * Handle numeric fret input
 */
function handleNumberInput(key, barIndex, string, xPos) {
    state.fretInputBuffer += key;
    if (onInputBufferChange) onInputBufferChange();

    const bufferNum = parseInt(state.fretInputBuffer);

    // Auto-confirm: 2+ digits or first digit 3-9 (can't be part of valid fret 0-22)
    if (state.fretInputBuffer.length >= 2 || (state.fretInputBuffer.length === 1 && bufferNum >= 3)) {
        if (bufferNum >= 0 && bufferNum <= 22) {
            if (placeNote(barIndex, string, xPos, bufferNum)) {
                if (onNoteChange) onNoteChange();
                autoAdvance(barIndex, string, xPos);
            }
        } else if (state.fretInputBuffer.length >= 2) {
            alert('Fret must be between 0 and 22');
            state.fretInputBuffer = '';
            if (onInputBufferChange) onInputBufferChange();
        }
    }
}

/**
 * Auto-advance to next position based on current duration
 */
function autoAdvance(barIndex, string, xPos) {
    const step = DURATIONS[state.currentDuration];
    navigateByStep(barIndex, string, xPos, step);
}

/**
 * Navigate by a step amount (positive or negative)
 */
function navigateByStep(barIndex, string, xPos, step) {
    let newXPos = xPos + step;
    let newBarIndex = barIndex;

    // Handle bar overflow
    while (newXPos >= 16) {
        newXPos -= 16;
        newBarIndex++;
        if (newBarIndex >= state.bars.length) {
            clearFocus();
            return;
        }
    }

    // Handle negative positions
    while (newXPos < 0) {
        newXPos += 16;
        newBarIndex--;
        if (newBarIndex < 0) {
            clearFocus();
            return;
        }
    }

    handlePositionClick(newBarIndex, string, newXPos);
}

/**
 * Navigate position with arrow keys
 */
function navigatePosition(key, barIndex, string, xPos) {
    let newBarIndex = barIndex;
    let newString = string;
    let newXPos = xPos;

    if (key === 'ArrowRight') {
        newXPos++;
        if (newXPos >= 16) {
            newXPos = 0;
            newBarIndex++;
        }
    } else if (key === 'ArrowLeft') {
        newXPos--;
        if (newXPos < 0) {
            newXPos = 15;
            newBarIndex--;
        }
    } else if (key === 'ArrowUp') {
        newString--;
        if (newString < 1) newString = 5;
    } else if (key === 'ArrowDown') {
        newString++;
        if (newString > 5) newString = 1;
    }

    // Bounds check
    if (newBarIndex >= 0 && newBarIndex < state.bars.length) {
        handlePositionClick(newBarIndex, newString, newXPos);
    }
}

/**
 * Get current input buffer for display
 */
export function getInputBuffer() {
    return state.fretInputBuffer;
}

/**
 * Check if a position is currently focused
 */
export function isFocused() {
    return state.focusedPosition !== null;
}
