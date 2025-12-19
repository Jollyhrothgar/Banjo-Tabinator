# Banjo Tablature Editor

A browser-based tablature editor for 5-string banjo. No build step required - just open `index.html` in a browser.

## Project Structure

```
banjo_tabinator/
├── index.html          # Main HTML file (entry point)
├── CLAUDE.md           # This file
├── css/
│   └── styles.css      # All styles
└── js/
    ├── main.js         # Application entry point, event wiring
    ├── state.js        # State management, data mutations
    ├── music.js        # Music theory (notes, MIDI, durations)
    ├── notation.js     # Notation calculations (stems, beams, spacing)
    ├── renderer.js     # DOM rendering
    ├── audio.js        # Web Audio playback
    ├── input.js        # Keyboard/mouse input handling
    └── io.js           # File import/export
```

## Module Responsibilities

### `main.js`
- Application initialization
- Wires up callbacks between modules
- Binds DOM events for header controls
- Coordinates module interactions

### `state.js`
- Single source of truth for application state
- State mutations (placeNote, deleteNote, duplicateBar, etc.)
- State serialization for save/load
- Focus position tracking

**State structure:**
```javascript
{
  tuning: { 1: 'D', 2: 'B', 3: 'G', 4: 'D', 5: 'G' },
  mainCapo: 0,
  fifthCapo: 0,
  currentDuration: 'quarter',
  bars: [{ 1: {}, 2: {}, 3: {}, 4: {}, 5: {} }, ...],
  focusedPosition: { barIndex, string, xPos } | null,
  fretInputBuffer: ''
}
```

### `music.js`
- Chromatic scale and note name calculations
- MIDI note number conversion
- Tuning and capo calculations
- Duration constants (whole=16, half=8, quarter=4, eighth=2, sixteenth=1)

### `notation.js`
- Layout constants (string height, stem area, positions per bar)
- Beam grouping logic (groups eighth notes by beat)
- Stem geometry calculations
- Ruler tick calculations

This module is separate from rendering so the same logic can be reused for print/PDF output.

### `renderer.js`
- Creates DOM elements for bars, strings, notes
- Renders stems and beams using notation.js calculations
- Updates focus highlights
- Manages tuning selectors

### `audio.js`
- Web Audio API playback
- Oscillator synthesis (triangle wave for banjo-like sound)
- Note scheduling and timing
- Play/stop control

Designed to be swappable with a sampler implementation.

### `input.js`
- Keyboard event handling
- Fret number entry with multi-digit support
- Arrow key and Tab navigation
- Duration shortcuts (Ctrl+W/H/Q/E/S)

### `io.js`
- JSON save/load
- ASCII tablature export
- File upload handling

## Key Concepts

### Bar/Note Structure
- Each bar has 16 positions (sixteenth note resolution)
- Notes stored as `bars[barIndex][string][position] = { fret, duration }`
- Duration is in sixteenth notes (quarter=4, eighth=2, etc.)

### Coordinate System
- Positions 0-15 within each bar
- Strings 1-5 (1=highest D, 5=5th string G)
- X positions are percentages: `position * 6.25%`

### Beaming Rules
- Eighth and sixteenth notes are beamed
- Grouped by beat (max 4 eighth notes per group)
- Stems go from lowest note down to beam
- Quarter/half notes get stems but no beam

## Testing Considerations

When adding tests, consider:

1. **Unit tests for `music.js`:**
   - `getNoteName()` - note transposition
   - `getMidiNote()` - MIDI calculation with tuning/capo
   - `midiToFrequency()` - frequency conversion

2. **Unit tests for `notation.js`:**
   - `groupNotesForBeaming()` - correct beat grouping
   - `calculateStemGeometry()` - stem positioning
   - `calculateBeamGeometry()` - beam width/position

3. **Unit tests for `state.js`:**
   - `hasConflict()` - timing conflict detection
   - `placeNote()` / `deleteNote()` - state mutations
   - `loadState()` / `exportState()` - serialization

4. **Integration tests:**
   - Full note entry flow
   - Bar duplication/deletion
   - Save/load round-trip

## Future Enhancements

Planned features that influenced the architecture:

- **Better audio:** Replace oscillators with samples (swap `audio.js`)
- **PDF export:** Use `notation.js` with a canvas/SVG renderer
- **External integrations:** StrumMachine embedding
- **Undo/redo:** Add to `state.js` with history stack

## Development

No build step required. To run:
1. Serve the directory with any static file server
2. Or open `index.html` directly (some browsers may restrict ES modules from file://)

```bash
# Simple Python server
python3 -m http.server 8000

# Then open http://localhost:8000
```
