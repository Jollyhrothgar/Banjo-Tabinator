/**
 * Renderer Module
 *
 * Handles all DOM rendering for the tablature editor.
 * Uses notation.js for calculating stems, beams, and spacing.
 */

import { state } from './state.js';
import { CHROMATIC, DURATIONS, getNoteName, getEffectiveTuning } from './music.js';
import {
    LAYOUT,
    groupNotesByPosition,
    findLowestNotePerPosition,
    groupNotesForBeaming,
    calculateStemGeometry,
    calculateBeamGeometry,
    needsStem
} from './notation.js';

// Callbacks for user interactions (set by main.js)
let onPositionClick = null;
let onNoteClick = null;
let onTuningChange = null;
let onBarDuplicate = null;
let onBarDelete = null;

/**
 * Set callback handlers for user interactions
 */
export function setCallbacks(callbacks) {
    onPositionClick = callbacks.onPositionClick;
    onNoteClick = callbacks.onNoteClick;
    onTuningChange = callbacks.onTuningChange;
    onBarDuplicate = callbacks.onBarDuplicate;
    onBarDelete = callbacks.onBarDelete;
}

/**
 * Initialize the entire UI structure
 */
export function initializeUI() {
    const container = document.getElementById('tablature-container');
    container.innerHTML = '';

    const totalBars = state.bars.length;
    const barsPerRow = 4;
    const numRows = Math.ceil(totalBars / barsPerRow);

    for (let row = 0; row < numRows; row++) {
        const rowDiv = createRowElement(row, totalBars, barsPerRow);
        container.appendChild(rowDiv);
    }
}

/**
 * Create a row element with tuning column (if first row) and bars
 */
function createRowElement(row, totalBars, barsPerRow) {
    const rowDiv = document.createElement('div');
    rowDiv.className = 'tab-row';
    rowDiv.dataset.row = row;

    // Add tuning column only for first row
    if (row === 0) {
        rowDiv.appendChild(createTuningColumn());
    }

    // Add bars for this row
    const startBar = row * barsPerRow;
    const endBar = Math.min(startBar + barsPerRow, totalBars);

    for (let barIndex = startBar; barIndex < endBar; barIndex++) {
        rowDiv.appendChild(createBarElement(barIndex));
    }

    return rowDiv;
}

/**
 * Create the tuning column with selectors for each string
 */
function createTuningColumn() {
    const tuningCol = document.createElement('div');
    tuningCol.className = 'tuning-column';

    for (let string = 1; string <= 5; string++) {
        const select = document.createElement('select');
        select.className = 'tuning-selector';
        select.dataset.string = string;

        CHROMATIC.forEach(note => {
            const option = document.createElement('option');
            option.value = note;
            option.textContent = note;
            if (note === state.tuning[string]) {
                option.selected = true;
            }
            select.appendChild(option);
        });

        select.addEventListener('change', (e) => {
            if (onTuningChange) {
                onTuningChange(string, e.target.value);
            }
        });

        tuningCol.appendChild(select);
    }

    return tuningCol;
}

/**
 * Create a bar element with all its components
 */
function createBarElement(barIndex) {
    const barDiv = document.createElement('div');
    barDiv.className = 'bar';
    barDiv.dataset.barindex = barIndex;

    // Bar label
    const barLabelDiv = document.createElement('div');
    barLabelDiv.className = 'bar-label';
    barLabelDiv.textContent = barIndex + 1;
    barDiv.appendChild(barLabelDiv);

    // Note names area
    const noteNamesDiv = document.createElement('div');
    noteNamesDiv.className = 'note-names';
    barDiv.appendChild(noteNamesDiv);

    // Ruler
    const ruler = document.createElement('div');
    ruler.className = 'ruler';
    barDiv.appendChild(ruler);

    // Strings container
    const stringsContainer = document.createElement('div');
    stringsContainer.className = 'strings-container';

    // Add beat grid lines
    for (let pos = 0; pos < LAYOUT.POSITIONS_PER_BAR; pos++) {
        const gridLine = document.createElement('div');
        gridLine.className = 'beat-grid' + (pos % 4 === 0 ? ' downbeat' : '');
        gridLine.style.left = `${pos * LAYOUT.POSITION_PERCENT}%`;
        stringsContainer.appendChild(gridLine);
    }

    // Add string lines
    for (let string = 1; string <= 5; string++) {
        const stringLine = document.createElement('div');
        stringLine.className = 'string-line';
        stringLine.dataset.string = string;
        stringsContainer.appendChild(stringLine);
    }

    barDiv.appendChild(stringsContainer);

    // Stem area
    const stemArea = document.createElement('div');
    stemArea.className = 'stem-area';
    barDiv.appendChild(stemArea);

    // Bar controls (+/-)
    barDiv.appendChild(createBarControls(barIndex));

    return barDiv;
}

/**
 * Create bar control buttons (+/-)
 */
function createBarControls(barIndex) {
    const barControls = document.createElement('div');
    barControls.className = 'bar-controls';

    const addBtn = document.createElement('button');
    addBtn.textContent = '+';
    addBtn.title = 'Duplicate bar';
    addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onBarDuplicate) onBarDuplicate(barIndex);
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete';
    deleteBtn.textContent = '−';
    deleteBtn.title = 'Delete bar';
    deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onBarDelete) onBarDelete(barIndex);
    });

    barControls.appendChild(addBtn);
    barControls.appendChild(deleteBtn);

    return barControls;
}

/**
 * Render all bars
 */
export function render() {
    for (let barIndex = 0; barIndex < state.bars.length; barIndex++) {
        renderBar(barIndex);
    }
    updateRulers();
}

/**
 * Render a single bar
 */
export function renderBar(barIndex) {
    const barElement = document.querySelector(`.bar[data-barindex="${barIndex}"]`);
    if (!barElement) return;

    // Clear existing dynamic elements
    barElement.querySelectorAll('.note').forEach(n => n.remove());
    barElement.querySelectorAll('.click-target').forEach(n => n.remove());
    const stemArea = barElement.querySelector('.stem-area');
    if (stemArea) stemArea.innerHTML = '';

    // Collect notes and render
    const allNotes = collectBarNotes(barIndex);
    renderNoteNames(barElement, allNotes);
    renderClickTargets(barElement, barIndex);
    renderNotes(barElement, barIndex);
    renderStemsAndBeams(barElement, allNotes);
}

/**
 * Collect all notes in a bar with their metadata
 */
function collectBarNotes(barIndex) {
    const notes = [];

    for (let string = 1; string <= 5; string++) {
        const stringNotes = state.bars[barIndex][string];
        for (let xPos in stringNotes) {
            const note = stringNotes[xPos];
            const xPosNum = parseInt(xPos);
            notes.push({
                xPos: xPosNum,
                string,
                note,
                duration: note.duration
            });
        }
    }

    return notes;
}

/**
 * Render note name annotations above the staff
 */
function renderNoteNames(barElement, allNotes) {
    const noteNamesEl = barElement.querySelector('.note-names');
    noteNamesEl.innerHTML = '';

    // Group by position
    const positionNotes = {};
    allNotes.forEach(({ xPos, string, note }) => {
        if (!positionNotes[xPos]) positionNotes[xPos] = [];
        const effectiveTuning = getEffectiveTuning(string, state.tuning, state.mainCapo, state.fifthCapo);
        const noteName = getNoteName(effectiveTuning, note.fret);
        positionNotes[xPos].push(noteName);
    });

    // Create labels
    for (let xPos in positionNotes) {
        const nameEl = document.createElement('div');
        nameEl.className = 'note-name';
        nameEl.textContent = positionNotes[xPos].join('/');
        nameEl.style.left = `${parseInt(xPos) * LAYOUT.POSITION_PERCENT}%`;
        nameEl.style.transform = 'translateX(-50%)';
        noteNamesEl.appendChild(nameEl);
    }
}

/**
 * Render click targets for note entry
 */
function renderClickTargets(barElement, barIndex) {
    for (let string = 1; string <= 5; string++) {
        const stringLine = barElement.querySelector(`.string-line[data-string="${string}"]`);
        if (!stringLine) continue;

        for (let xPos = 0; xPos < LAYOUT.POSITIONS_PER_BAR; xPos++) {
            const clickTarget = document.createElement('div');
            clickTarget.className = 'click-target';
            clickTarget.dataset.string = string;
            clickTarget.dataset.xpos = xPos;
            clickTarget.style.left = `${xPos * LAYOUT.POSITION_PERCENT}%`;

            clickTarget.addEventListener('click', (e) => {
                e.stopPropagation();
                if (onPositionClick) onPositionClick(barIndex, string, xPos);
            });

            stringLine.appendChild(clickTarget);
        }
    }
}

/**
 * Render fret numbers on strings
 */
function renderNotes(barElement, barIndex) {
    for (let string = 1; string <= 5; string++) {
        const notes = state.bars[barIndex][string];
        const stringLine = barElement.querySelector(`.string-line[data-string="${string}"]`);
        if (!stringLine) continue;

        for (let xPos in notes) {
            const note = notes[xPos];
            const xPosNum = parseInt(xPos);

            const noteEl = document.createElement('div');
            noteEl.className = 'note';
            noteEl.textContent = note.fret;
            noteEl.style.left = `${xPosNum * LAYOUT.POSITION_PERCENT}%`;
            noteEl.dataset.string = string;
            noteEl.dataset.xpos = xPosNum;
            noteEl.dataset.duration = note.duration;

            noteEl.addEventListener('click', (e) => {
                e.stopPropagation();
                if (onNoteClick) onNoteClick(barIndex, string, xPosNum);
            });

            stringLine.appendChild(noteEl);
        }
    }
}

/**
 * Render stems and beams in the stem area
 */
function renderStemsAndBeams(barElement, allNotes) {
    const stemArea = barElement.querySelector('.stem-area');
    const stringsContainer = barElement.querySelector('.strings-container');
    if (!stemArea || !stringsContainer || allNotes.length === 0) return;

    const stringsHeight = stringsContainer.offsetHeight;
    const stemAreaHeight = stemArea.offsetHeight;
    const beamY = stemAreaHeight - 4;

    const notesByPosition = groupNotesByPosition(allNotes);
    const lowestNotePerPosition = findLowestNotePerPosition(notesByPosition);
    const beamGroups = groupNotesForBeaming(allNotes);

    // Track which positions are handled by beams
    const beamedPositions = new Set();

    // Render beam groups
    beamGroups.forEach(group => {
        if (group.length < 2) return;

        group.forEach(n => beamedPositions.add(n.xPos));

        const beamGeom = calculateBeamGeometry(group);

        // Primary beam
        const beam = document.createElement('div');
        beam.className = 'note-beam';
        beam.style.left = beamGeom.left;
        beam.style.width = beamGeom.width;
        stemArea.appendChild(beam);

        // Second beam for sixteenths
        if (beamGeom.hasSixteenths) {
            const beam2 = document.createElement('div');
            beam2.className = 'note-beam second';
            beam2.style.left = beamGeom.left;
            beam2.style.width = beamGeom.width;
            stemArea.appendChild(beam2);
        }

        // Stems for beamed notes
        const positions = [...new Set(group.map(n => n.xPos))];
        positions.forEach(xPos => {
            const lowestNote = lowestNotePerPosition[xPos];
            const stemGeom = calculateStemGeometry(lowestNote, stringsHeight, beamY);

            const stem = document.createElement('div');
            stem.className = 'note-stem';
            stem.style.left = stemGeom.left;
            stem.style.top = stemGeom.top;
            stem.style.height = stemGeom.height;
            stem.style.transform = 'translateX(-50%)';
            stemArea.appendChild(stem);
        });
    });

    // Render stems for non-beamed notes
    Object.keys(lowestNotePerPosition).forEach(xPos => {
        if (beamedPositions.has(parseInt(xPos))) return;

        const lowestNote = lowestNotePerPosition[xPos];
        if (!needsStem(lowestNote)) return;

        const stemGeom = calculateStemGeometry(lowestNote, stringsHeight, beamY);

        const stem = document.createElement('div');
        stem.className = 'note-stem';
        stem.style.left = stemGeom.left;
        stem.style.top = stemGeom.top;
        stem.style.height = stemGeom.height;
        stem.style.transform = 'translateX(-50%)';
        stemArea.appendChild(stem);
    });
}

/**
 * Update ruler display based on current duration
 */
export function updateRulers() {
    document.querySelectorAll('.ruler').forEach(ruler => {
        ruler.innerHTML = '';

        const duration = state.currentDuration;

        for (let beat = 0; beat < 4; beat++) {
            const beatMarker = document.createElement('div');
            beatMarker.className = 'ruler-beat';
            beatMarker.style.left = `${beat * 25}%`;

            if (duration === 'half' && beat % 2 !== 0) {
                continue; // Skip odd beats for half notes
            }
            if (duration === 'whole' && beat > 0) {
                continue; // Only first beat for whole notes
            }

            ruler.appendChild(beatMarker);

            // Subdivisions
            if (duration === 'eighth') {
                const tick = document.createElement('div');
                tick.className = 'ruler-tick';
                tick.style.left = `${beat * 25 + 12.5}%`;
                ruler.appendChild(tick);
            } else if (duration === 'sixteenth') {
                for (let sub = 1; sub < 4; sub++) {
                    const tick = document.createElement('div');
                    tick.className = 'ruler-tick';
                    tick.style.left = `${beat * 25 + (sub * 6.25)}%`;
                    ruler.appendChild(tick);
                }
            }
        }
    });
}

/**
 * Update focus highlight on click targets
 */
export function updateFocusHighlight(oldPosition, newPosition) {
    // Clear old focus
    if (oldPosition) {
        const oldEl = document.querySelector(
            `.bar[data-barindex="${oldPosition.barIndex}"] ` +
            `.click-target[data-string="${oldPosition.string}"][data-xpos="${oldPosition.xPos}"]`
        );
        if (oldEl) oldEl.classList.remove('focused');
    }

    // Set new focus
    if (newPosition) {
        const newEl = document.querySelector(
            `.bar[data-barindex="${newPosition.barIndex}"] ` +
            `.click-target[data-string="${newPosition.string}"][data-xpos="${newPosition.xPos}"]`
        );
        if (newEl) newEl.classList.add('focused');
    }
}

/**
 * Update tuning selector values (e.g., after loading a file)
 */
export function updateTuningSelectors() {
    document.querySelectorAll('.tuning-selector').forEach(sel => {
        const string = parseInt(sel.dataset.string);
        sel.value = state.tuning[string];
    });
}
