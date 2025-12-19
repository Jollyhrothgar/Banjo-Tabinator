/**
 * I/O Module
 *
 * Handles file import/export operations:
 * - JSON save/load for full project state
 * - ASCII tablature export
 */

import { state, loadState, exportState } from './state.js';
import { getEffectiveTuning } from './music.js';

/**
 * Download current state as JSON file
 */
export function downloadJSON() {
    const data = exportState();
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'banjo-tab.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

/**
 * Upload and parse a JSON file
 * @param {File} file - File object to read
 * @param {Function} onSuccess - Callback after successful load
 * @param {Function} onError - Callback on error
 */
export function uploadJSON(file, onSuccess, onError) {
    const reader = new FileReader();

    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            loadState(data);
            if (onSuccess) onSuccess();
        } catch (err) {
            if (onError) {
                onError(err);
            } else {
                alert('Error loading file: ' + err.message);
            }
        }
    };

    reader.onerror = () => {
        if (onError) {
            onError(new Error('Failed to read file'));
        }
    };

    reader.readAsText(file);
}

/**
 * Export tablature as ASCII text
 * @returns {string} ASCII tablature
 */
export function exportASCII() {
    let output = '';
    const barsPerRow = 4;
    const numRows = Math.ceil(state.bars.length / barsPerRow);

    for (let row = 0; row < numRows; row++) {
        for (let string = 1; string <= 5; string++) {
            const tuning = getEffectiveTuning(string, state.tuning, state.mainCapo, state.fifthCapo);
            let line = tuning.padEnd(3) + '|';

            const startBar = row * barsPerRow;
            const endBar = Math.min(startBar + barsPerRow, state.bars.length);

            for (let barIndex = startBar; barIndex < endBar; barIndex++) {
                let barContent = '';
                const notes = state.bars[barIndex][string];

                for (let xPos = 0; xPos < 16; xPos++) {
                    if (notes[xPos]) {
                        barContent += notes[xPos].fret.toString().padStart(2, '-');
                    } else {
                        barContent += '--';
                    }
                }
                line += barContent + '|';
            }
            output += line + '\n';
        }
        output += '\n';
    }

    return output;
}

/**
 * Copy ASCII tablature to clipboard
 */
export function copyASCIIToClipboard() {
    const ascii = exportASCII();
    navigator.clipboard.writeText(ascii).then(() => {
        alert('Tablature copied to clipboard!');
    }).catch(err => {
        console.error('Failed to copy:', err);
        alert('Failed to copy to clipboard');
    });
}

/**
 * Trigger file input dialog
 * @param {HTMLInputElement} fileInput - File input element
 */
export function triggerFileUpload(fileInput) {
    fileInput.click();
}
