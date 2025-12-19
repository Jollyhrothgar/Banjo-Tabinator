/**
 * Audio Module
 *
 * Handles audio playback using Web Audio API.
 * Currently uses simple oscillator synthesis, but designed to be
 * swappable with a sampler implementation in the future.
 */

import { getMidiNote, midiToFrequency, DURATIONS } from './music.js';

// Audio state
let audioContext = null;
let isPlaying = false;
let playbackTimeout = null;

// Playback settings
const BPM = 120;
const SIXTEENTH_DURATION = 60 / BPM / 4; // Duration of one sixteenth note in seconds

/**
 * Get or create the audio context
 * @returns {AudioContext}
 */
function getAudioContext() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioContext;
}

/**
 * Play a single note using oscillator synthesis
 * @param {number} frequency - Note frequency in Hz
 * @param {number} startTime - Start time in audio context time
 * @param {number} duration - Duration in seconds
 * @param {AudioContext} audioCtx - Audio context to use
 */
function playOscillatorNote(frequency, startTime, duration, audioCtx) {
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    // Use triangle wave for a plucked string approximation
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(frequency, startTime);

    // Envelope: quick attack, medium decay (banjo-like)
    gainNode.gain.setValueAtTime(0, startTime);
    gainNode.gain.linearRampToValueAtTime(0.3, startTime + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration * 0.8);
    gainNode.gain.linearRampToValueAtTime(0, startTime + duration);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start(startTime);
    oscillator.stop(startTime + duration);
}

/**
 * Collect all notes from state with their timing information
 * @param {Object} state - Application state
 * @returns {Array} Array of note objects with position, frequency, duration
 */
function collectNotesForPlayback(state) {
    const notes = [];

    for (let barIndex = 0; barIndex < state.bars.length; barIndex++) {
        const barOffset = barIndex * 16; // Position in sixteenths from start

        for (let string = 1; string <= 5; string++) {
            const barNotes = state.bars[barIndex][string];
            for (let xPos in barNotes) {
                const note = barNotes[xPos];
                const position = barOffset + parseInt(xPos);
                const midiNote = getMidiNote(
                    string,
                    note.fret,
                    state.tuning,
                    state.mainCapo,
                    state.fifthCapo
                );
                const frequency = midiToFrequency(midiNote);

                notes.push({
                    position,
                    frequency,
                    duration: note.duration * SIXTEENTH_DURATION
                });
            }
        }
    }

    return notes.sort((a, b) => a.position - b.position);
}

/**
 * Start playback of the tablature
 * @param {Object} state - Application state
 * @param {Function} onStop - Callback when playback stops
 * @returns {boolean} Whether playback started successfully
 */
export function startPlayback(state, onStop) {
    if (isPlaying) return false;

    const audioCtx = getAudioContext();
    const notes = collectNotesForPlayback(state);

    if (notes.length === 0) return false;

    isPlaying = true;

    // Schedule all notes
    const startTime = audioCtx.currentTime + 0.1;
    notes.forEach(note => {
        const noteStartTime = startTime + note.position * SIXTEENTH_DURATION;
        playOscillatorNote(note.frequency, noteStartTime, note.duration, audioCtx);
    });

    // Calculate total duration and stop after
    const lastNote = notes[notes.length - 1];
    const totalDuration = (lastNote.position * SIXTEENTH_DURATION + lastNote.duration) * 1000 + 200;

    playbackTimeout = setTimeout(() => {
        stopPlayback();
        if (onStop) onStop();
    }, totalDuration);

    return true;
}

/**
 * Stop playback
 */
export function stopPlayback() {
    isPlaying = false;
    if (playbackTimeout) {
        clearTimeout(playbackTimeout);
        playbackTimeout = null;
    }
}

/**
 * Check if currently playing
 * @returns {boolean}
 */
export function getIsPlaying() {
    return isPlaying;
}

/**
 * Toggle playback state
 * @param {Object} state - Application state
 * @param {Function} onStart - Callback when playback starts
 * @param {Function} onStop - Callback when playback stops
 */
export function togglePlayback(state, onStart, onStop) {
    if (isPlaying) {
        stopPlayback();
        if (onStop) onStop();
    } else {
        if (startPlayback(state, onStop)) {
            if (onStart) onStart();
        }
    }
}
