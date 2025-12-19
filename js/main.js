/**
 * Main Entry Point
 *
 * Initializes the application, wires up modules, and handles
 * top-level event binding.
 */

import { state, duplicateBar, deleteBar, clearFocusedPosition } from './state.js';
import { DURATION_NAMES, DURATION_KEYS } from './music.js';
import {
    initializeUI,
    render,
    updateRulers,
    updateFocusHighlight,
    updateTuningSelectors,
    setCallbacks as setRendererCallbacks
} from './renderer.js';
import { togglePlayback, getIsPlaying, stopPlayback } from './audio.js';
import {
    handlePositionClick,
    handleNoteClick,
    clearFocus,
    initKeyboardHandler,
    setInputCallbacks,
    getInputBuffer,
    isFocused
} from './input.js';
import { downloadJSON, uploadJSON, copyASCIIToClipboard, triggerFileUpload } from './io.js';

/**
 * Initialize the application
 */
function init() {
    // Set up renderer callbacks
    setRendererCallbacks({
        onPositionClick: handlePositionClick,
        onNoteClick: handleNoteClick,
        onTuningChange: handleTuningChange,
        onBarDuplicate: handleBarDuplicate,
        onBarDelete: handleBarDelete
    });

    // Set up input callbacks
    setInputCallbacks({
        onNoteChange: handleNoteChange,
        onDurationChange: handleDurationChange,
        onFocusChange: handleFocusChange,
        onInputBufferChange: updateInputHint
    });

    // Initialize keyboard handling
    initKeyboardHandler();

    // Bind UI control events
    bindControlEvents();

    // Initial render
    initializeUI();
    render();
    updateDurationDisplay();
}

/**
 * Bind events for header controls
 */
function bindControlEvents() {
    // Capo controls
    document.getElementById('main-capo').addEventListener('change', (e) => {
        state.mainCapo = parseInt(e.target.value);
        render();
    });

    document.getElementById('fifth-capo').addEventListener('change', (e) => {
        state.fifthCapo = parseInt(e.target.value);
        render();
    });

    // Export button
    document.getElementById('export-btn').addEventListener('click', copyASCIIToClipboard);

    // Grid toggle
    document.getElementById('show-grid').addEventListener('change', (e) => {
        const container = document.getElementById('tablature-container');
        if (e.target.checked) {
            container.classList.remove('hide-grid');
        } else {
            container.classList.add('hide-grid');
        }
    });

    // Play button
    document.getElementById('play-btn').addEventListener('click', handlePlayClick);

    // Download/Upload buttons
    document.getElementById('download-btn').addEventListener('click', downloadJSON);

    document.getElementById('upload-btn').addEventListener('click', () => {
        triggerFileUpload(document.getElementById('file-input'));
    });

    document.getElementById('file-input').addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            uploadJSON(e.target.files[0], handleFileLoaded, handleFileError);
            e.target.value = ''; // Reset for same file
        }
    });
}

/**
 * Handle tuning change from selector
 */
function handleTuningChange(string, note) {
    state.tuning[string] = note;
    render();
}

/**
 * Handle bar duplicate button
 */
function handleBarDuplicate(barIndex) {
    duplicateBar(barIndex);
    initializeUI();
    render();
}

/**
 * Handle bar delete button
 */
function handleBarDelete(barIndex) {
    deleteBar(barIndex);
    clearFocus();
    initializeUI();
    render();
}

/**
 * Handle note change (from input module)
 */
function handleNoteChange() {
    render();
}

/**
 * Handle duration change (from input module)
 */
function handleDurationChange() {
    updateDurationDisplay();
}

/**
 * Handle focus change (from input module)
 */
function handleFocusChange(oldPosition, newPosition) {
    updateFocusHighlight(oldPosition, newPosition);

    const hint = document.getElementById('input-hint');
    if (newPosition) {
        hint.classList.add('active');
    } else {
        hint.classList.remove('active');
    }
    updateInputHint();
}

/**
 * Handle play button click
 */
function handlePlayClick() {
    const btn = document.getElementById('play-btn');

    togglePlayback(
        state,
        () => { btn.textContent = '◼ Stop'; },  // onStart
        () => { btn.textContent = '▶ Play'; }   // onStop
    );
}

/**
 * Handle successful file load
 */
function handleFileLoaded() {
    // Update UI elements to reflect loaded state
    document.getElementById('main-capo').value = state.mainCapo;
    document.getElementById('fifth-capo').value = state.fifthCapo;

    clearFocusedPosition();
    initializeUI();
    updateTuningSelectors();
    render();
}

/**
 * Handle file load error
 */
function handleFileError(err) {
    alert('Error loading file: ' + err.message);
}

/**
 * Update the duration display
 */
function updateDurationDisplay() {
    const display = document.getElementById('duration-display');
    const duration = state.currentDuration;
    const key = Object.keys(DURATION_KEYS).find(k => DURATION_KEYS[k] === duration);
    display.textContent = `${DURATION_NAMES[duration]} (Ctrl+${key.toUpperCase()})`;
    updateRulers();
}

/**
 * Update the input hint display
 */
function updateInputHint() {
    const hint = document.getElementById('input-hint');
    const buffer = getInputBuffer();
    const bufferDisplay = buffer ? `<div style="color: #4CAF50; margin: 5px 0;">Typing: ${buffer}</div>` : '';
    hint.innerHTML = `<strong>Fret Entry</strong>${bufferDisplay}<div style="font-size: 11px; color: #aaa; margin-top: 5px;">Type 0-22 | Arrows: move | Tab: next beat<br>Backspace: delete | Esc: cancel</div>`;
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', init);
