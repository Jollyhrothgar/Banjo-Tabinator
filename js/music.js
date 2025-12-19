/**
 * Music Theory Module
 *
 * Contains constants and functions related to music theory:
 * - Chromatic scale and note names
 * - Tuning and capo calculations
 * - MIDI note conversion
 * - Duration values
 */

// Chromatic scale for note calculations
export const CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// MIDI note numbers for open strings (standard G tuning)
// String 5 (G4) = 67, String 4 (D3) = 50, String 3 (G3) = 55, String 2 (B3) = 59, String 1 (D4) = 62
export const STRING_MIDI_BASE = {
    1: 62,  // D4
    2: 59,  // B3
    3: 55,  // G3
    4: 50,  // D3
    5: 67   // G4 (5th string is high)
};

// Note name to semitone offset from C
export const NOTE_TO_SEMITONE = {
    'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5,
    'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11
};

// Duration values in sixteenth notes
export const DURATIONS = {
    whole: 16,
    half: 8,
    quarter: 4,
    eighth: 2,
    sixteenth: 1
};

// Default open G tuning for 5-string banjo
export const DEFAULT_TUNING = {
    1: 'D',
    2: 'B',
    3: 'G',
    4: 'D',
    5: 'G'
};

// Human-readable duration names
export const DURATION_NAMES = {
    whole: 'Whole',
    half: 'Half',
    quarter: 'Quarter',
    eighth: 'Eighth',
    sixteenth: 'Sixteenth'
};

// Keyboard shortcuts for durations
export const DURATION_KEYS = {
    'w': 'whole',
    'h': 'half',
    'q': 'quarter',
    'e': 'eighth',
    's': 'sixteenth'
};

/**
 * Get the note name given a base tuning note and fret number
 * @param {string} tuningNote - The open string note (e.g., 'G')
 * @param {number} fret - The fret number
 * @returns {string} The resulting note name
 */
export function getNoteName(tuningNote, fret) {
    const baseIndex = CHROMATIC.indexOf(tuningNote);
    if (baseIndex === -1) return '?';
    const newIndex = (baseIndex + fret) % 12;
    return CHROMATIC[newIndex];
}

/**
 * Get the effective tuning for a string (accounting for capo)
 * @param {number} stringNum - String number (1-5)
 * @param {object} tuning - Current tuning object
 * @param {number} mainCapo - Main capo position
 * @param {number} fifthCapo - 5th string capo position
 * @returns {string} The effective note name
 */
export function getEffectiveTuning(stringNum, tuning, mainCapo, fifthCapo) {
    const baseTuning = tuning[stringNum];
    const capoFret = stringNum === 5 ? fifthCapo : mainCapo;
    return getNoteName(baseTuning, capoFret);
}

/**
 * Calculate MIDI note number for a fretted note
 * @param {number} stringNum - String number (1-5)
 * @param {number} fret - Fret number
 * @param {object} tuning - Current tuning object
 * @param {number} mainCapo - Main capo position
 * @param {number} fifthCapo - 5th string capo position
 * @returns {number} MIDI note number
 */
export function getMidiNote(stringNum, fret, tuning, mainCapo, fifthCapo) {
    const tuningNote = tuning[stringNum];
    const capoFret = stringNum === 5 ? fifthCapo : mainCapo;

    // Start with the default open string MIDI note
    const defaultNote = DEFAULT_TUNING[stringNum];
    const defaultMidi = STRING_MIDI_BASE[stringNum];

    // Adjust for custom tuning (semitones from default)
    const tuningOffset = NOTE_TO_SEMITONE[tuningNote] - NOTE_TO_SEMITONE[defaultNote];

    // Total MIDI note = base + tuning adjustment + capo + fret
    return defaultMidi + tuningOffset + capoFret + fret;
}

/**
 * Convert MIDI note number to frequency in Hz
 * @param {number} midi - MIDI note number
 * @returns {number} Frequency in Hz
 */
export function midiToFrequency(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
}
