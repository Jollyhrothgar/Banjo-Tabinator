/**
 * Notation Module
 *
 * Handles music notation calculations for stems, beams, and spacing.
 * This logic is separated from rendering so it can be reused for both
 * screen display and print/PDF output.
 */

import { DURATIONS } from './music.js';

// Layout constants
export const LAYOUT = {
    STRING_HEIGHT: 24,        // Height of each string line in pixels
    STEM_AREA_HEIGHT: 24,     // Height of stem area below staff
    POSITIONS_PER_BAR: 16,    // 16 sixteenth-note positions per bar
    POSITION_PERCENT: 6.25,   // Each position is 6.25% of bar width
    BEAM_THICKNESS: 4,        // Beam height in pixels
    STEM_WIDTH: 1.5,          // Stem width in pixels
    SECOND_BEAM_OFFSET: 7     // Offset for sixteenth note second beam
};

/**
 * Group notes by their x position
 * @param {Array} notes - Array of note objects with xPos property
 * @returns {Object} Notes grouped by position
 */
export function groupNotesByPosition(notes) {
    const groups = {};
    notes.forEach(n => {
        if (!groups[n.xPos]) {
            groups[n.xPos] = [];
        }
        groups[n.xPos].push(n);
    });
    return groups;
}

/**
 * Find the lowest note (highest string number) at each position
 * Used to determine where stems should originate
 * @param {Object} notesByPosition - Notes grouped by position
 * @returns {Object} Lowest note at each position
 */
export function findLowestNotePerPosition(notesByPosition) {
    const result = {};
    Object.keys(notesByPosition).forEach(xPos => {
        const notes = notesByPosition[xPos];
        result[xPos] = notes.reduce((lowest, n) =>
            n.string > lowest.string ? n : lowest, notes[0]);
    });
    return result;
}

/**
 * Group beamable notes by beat for proper beam grouping
 * In 4/4 time, eighth notes are grouped within each beat (max 4 per group)
 * @param {Array} notes - Array of note objects
 * @returns {Array} Array of note groups to be beamed together
 */
export function groupNotesForBeaming(notes) {
    // Filter to only beamable notes (eighth and sixteenth)
    const beamableNotes = notes.filter(n => n.duration <= DURATIONS['eighth']);

    const groups = [];
    for (let beat = 0; beat < 4; beat++) {
        const beatStart = beat * 4;  // Each beat is 4 sixteenth positions
        const beatEnd = beatStart + 4;
        const beatNotes = beamableNotes.filter(n => n.xPos >= beatStart && n.xPos < beatEnd);
        if (beatNotes.length >= 2) {
            groups.push(beatNotes);
        }
    }

    return groups;
}

/**
 * Calculate stem geometry for a note
 * @param {Object} note - Note object with string and xPos
 * @param {number} stringsHeight - Total height of strings container
 * @param {number} beamY - Y position of beam from top of stem area
 * @returns {Object} Stem geometry { left, top, height }
 */
export function calculateStemGeometry(note, stringsHeight, beamY) {
    // String center position from top of strings container
    const stringCenterY = (note.string - 1) * LAYOUT.STRING_HEIGHT + (LAYOUT.STRING_HEIGHT / 2);

    // Stem starts at note and goes down to beam
    const stemStartY = stringCenterY;
    const stemEndY = stringsHeight + beamY;
    const stemHeight = stemEndY - stemStartY;

    return {
        left: `${note.xPos * LAYOUT.POSITION_PERCENT}%`,
        top: `${stemStartY - stringsHeight}px`,
        height: `${stemHeight}px`
    };
}

/**
 * Calculate beam geometry for a group of notes
 * @param {Array} noteGroup - Array of notes to be beamed together
 * @returns {Object} Beam geometry { left, width, hasSixteenths }
 */
export function calculateBeamGeometry(noteGroup) {
    const positions = noteGroup.map(n => n.xPos);
    const firstXPos = Math.min(...positions);
    const lastXPos = Math.max(...positions);

    const startPercent = firstXPos * LAYOUT.POSITION_PERCENT;
    const endPercent = lastXPos * LAYOUT.POSITION_PERCENT;
    const widthPercent = endPercent - startPercent;

    const hasSixteenths = noteGroup.some(n => n.duration === DURATIONS['sixteenth']);

    return {
        left: `${startPercent}%`,
        width: `${widthPercent}%`,
        hasSixteenths
    };
}

/**
 * Determine if a note needs a stem (all except whole notes)
 * @param {Object} note - Note object with duration
 * @returns {boolean} Whether note needs a stem
 */
export function needsStem(note) {
    return note.duration < DURATIONS['whole'];
}

/**
 * Calculate ruler tick positions based on current duration
 * @param {string} duration - Current duration name
 * @returns {Array} Array of tick objects { position, isBeat }
 */
export function calculateRulerTicks(duration) {
    const ticks = [];

    for (let beat = 0; beat < 4; beat++) {
        // Beat marker
        ticks.push({
            position: beat * 25, // 25% per beat
            isBeat: true,
            visible: duration !== 'whole' || beat === 0,
            height: duration === 'half' && beat % 2 === 0 ? 12 : 12
        });

        // Subdivisions within beat
        if (duration === 'eighth') {
            ticks.push({
                position: beat * 25 + 12.5,
                isBeat: false,
                visible: true
            });
        } else if (duration === 'sixteenth') {
            for (let sub = 1; sub < 4; sub++) {
                ticks.push({
                    position: beat * 25 + (sub * 6.25),
                    isBeat: false,
                    visible: true
                });
            }
        }
    }

    return ticks.filter(t => {
        if (duration === 'half') {
            return t.isBeat && (ticks.indexOf(t) % 2 === 0 || !t.isBeat);
        }
        if (duration === 'whole') {
            return t.isBeat && t.position === 0;
        }
        return t.visible !== false;
    });
}
