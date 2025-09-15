# Claude Code Context: Piano Learning Tool

## Project Overview
Browser-based piano learning tool with low-latency audio, offline PWA capabilities, and comprehensive accessibility features.

## Technical Stack
- **Language**: TypeScript + modern JavaScript (ES2022+)
- **Frontend**: Preact + Vite
- **Audio**: Web Audio API (+ selective Tone.js components)
- **State**: Zustand
- **Styling**: Tailwind CSS
- **Storage**: IndexedDB
- **PWA**: Workbox Service Worker
- **Testing**: Vitest + Playwright

## Architecture
- Feature-first folder structure
- Audio engine hooks (playNote, stopNote, schedule)
- Client-side only (no server required)
- Offline-first design with local storage

## Performance Requirements
- <100ms input-to-sound latency (desktop)
- <1 minute onboarding time
- PWA compliant for offline usage
- Mobile responsive with multi-touch support

## Key Features
- Real-time piano playing (keyboard/mouse/MIDI/touch)
- Audio recording with WAV export
- Guided lessons (scales, chords, ear training)
- Metronome with adjustable tempo
- User presets and progress tracking
- Full accessibility (ARIA, screen readers, keyboard navigation)

## Recent Changes
- Phase 1 design completed: data models, contracts, quickstart guide
- Audio engine contract defined with <100ms latency requirement
- Storage contracts for IndexedDB-based persistence
- Lesson system architecture with progress tracking

## Development Notes
- Use Web Audio API directly for optimal latency
- Preact chosen over React for bundle size (3KB vs 45KB)
- Runtime caching strategy for audio files
- Multi-touch piano interface for mobile
- Comprehensive accessibility implementation planned

## File Structure
```
specs/001-build-a-browser/
├── spec.md              # Feature specification
├── plan.md              # Implementation plan
├── research.md          # Technical research
├── data-model.md        # Data models and entities
├── quickstart.md        # Development and testing guide
└── contracts/           # TypeScript interface contracts
    ├── audio-engine.ts  # Audio and recording interfaces
    ├── storage.ts       # Data persistence interfaces
    ├── lessons.ts       # Learning system interfaces
    └── input.ts         # Input handling interfaces
```