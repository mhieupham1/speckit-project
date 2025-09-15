# Tasks: Browser-Based Piano Learning Tool

**Input**: Design documents from `/Users/hieu/WebstormProjects/speckit/travel-project/specs/001-build-a-browser/`
**Prerequisites**: plan.md, research.md, data-model.md, contracts/

## Format: `[ID] [P?] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- Include exact file paths in descriptions

## Path Conventions
- **Single project**: `src/`, `tests/` at repository root
- Frontend-only PWA with no backend dependencies

## Phase 3.1: Setup

- [ ] T001 Create project structure with Vite + TypeScript + Preact configuration in root directory
- [ ] T002 Initialize package.json with dependencies: Vite, TypeScript, Preact, Zustand, Tailwind CSS, Workbox, Vitest, Playwright
- [ ] T003 [P] Configure ESLint, Prettier, and TypeScript settings in eslint.config.js, prettier.config.js, tsconfig.json

## Phase 3.2: Tests First (TDD) ⚠️ MUST COMPLETE BEFORE 3.3

**CRITICAL: These tests MUST be written and MUST FAIL before ANY implementation**

### Contract Tests
- [ ] T004 [P] Contract test for AudioEngine interface in tests/contract/audio-engine.test.ts
- [ ] T005 [P] Contract test for RecordingEngine interface in tests/contract/recording-engine.test.ts
- [ ] T006 [P] Contract test for MetronomeEngine interface in tests/contract/metronome-engine.test.ts
- [ ] T007 [P] Contract test for StorageEngine interface in tests/contract/storage-engine.test.ts
- [ ] T008 [P] Contract test for LessonEngine interface in tests/contract/lesson-engine.test.ts
- [ ] T009 [P] Contract test for InputEngine interface in tests/contract/input-engine.test.ts
- [ ] T010 [P] Contract test for MIDIEngine interface in tests/contract/midi-engine.test.ts

### Integration Tests
- [ ] T011 [P] Integration test for piano playing (<100ms latency) in tests/integration/piano-playing.test.ts
- [ ] T012 [P] Integration test for recording and playback flow in tests/integration/recording-flow.test.ts
- [ ] T013 [P] Integration test for lesson completion workflow in tests/integration/lesson-completion.test.ts
- [ ] T014 [P] Integration test for offline functionality in tests/integration/offline-mode.test.ts
- [ ] T015 [P] Integration test for mobile touch interface in tests/integration/mobile-touch.test.ts

## Phase 3.3: Core Implementation (ONLY after tests are failing)

### Data Models
- [ ] T016 [P] Recording model with validation in src/models/recording.ts
- [ ] T017 [P] Preset model with validation in src/models/preset.ts
- [ ] T018 [P] Lesson model with validation in src/models/lesson.ts
- [ ] T019 [P] NoteEvent model with validation in src/models/note-event.ts
- [ ] T020 [P] KeyMapping model with validation in src/models/key-mapping.ts

### Audio Engine Implementation
- [ ] T021 Web Audio API-based AudioEngine implementation in src/services/audio-engine.ts
- [ ] T022 RecordingEngine with MediaRecorder API integration in src/services/recording-engine.ts
- [ ] T023 MetronomeEngine with precise scheduling in src/services/metronome-engine.ts
- [ ] T024 Audio sample preloading and management in src/services/sample-manager.ts

### Storage Implementation
- [ ] T025 IndexedDB StorageEngine implementation in src/services/storage-engine.ts
- [ ] T026 Database schema and migrations in src/services/db-schema.ts
- [ ] T027 Data access patterns for recordings, presets, lessons in src/services/data-access.ts

### Input Handling Implementation
- [ ] T028 InputEngine with keyboard, mouse, touch support in src/services/input-engine.ts
- [ ] T029 MIDIEngine with WebMIDI API integration in src/services/midi-engine.ts
- [ ] T030 Default key mappings and customization in src/services/key-mappings.ts

### Lesson System Implementation
- [ ] T031 LessonEngine with progress tracking in src/services/lesson-engine.ts
- [ ] T032 Ear training exercises and scoring in src/services/ear-training.ts
- [ ] T033 Built-in lesson data (scales, chords) in src/data/lesson-library.ts

## Phase 3.4: UI Components

- [ ] T034 88-key piano keyboard component in src/components/PianoKeyboard.tsx
- [ ] T035 Audio controls (record, play, stop, loop) in src/components/AudioControls.tsx
- [ ] T036 Metronome controls with tap tempo in src/components/MetronomeControls.tsx
- [ ] T037 Lesson selector and progress display in src/components/LessonInterface.tsx
- [ ] T038 Settings panel for presets and customization in src/components/Settings.tsx
- [ ] T039 Mobile-responsive layout wrapper in src/components/MobileLayout.tsx

## Phase 3.5: Main Application

- [ ] T040 Zustand state management setup in src/store/piano-store.ts
- [ ] T041 Main App component integration in src/App.tsx
- [ ] T042 Service initialization and dependency injection in src/services/index.ts
- [ ] T043 Audio context initialization with user gesture handling in src/utils/audio-context.ts

## Phase 3.6: PWA Implementation

- [ ] T044 [P] PWA manifest.json with offline capabilities
- [ ] T045 Service worker with Workbox for audio caching in public/sw.js
- [ ] T046 [P] Offline detection and user feedback in src/components/OfflineStatus.tsx
- [ ] T047 Install prompt and PWA features in src/utils/pwa-utils.ts

## Phase 3.7: Accessibility & Mobile

- [ ] T048 [P] ARIA labels and roles for piano interface in src/utils/accessibility.ts
- [ ] T049 [P] Keyboard navigation support throughout app in src/utils/keyboard-nav.ts
- [ ] T050 [P] Screen reader announcements for musical feedback in src/utils/screen-reader.ts
- [ ] T051 Multi-touch gesture handling for mobile in src/utils/touch-gestures.ts
- [ ] T052 [P] Focus trap management for modal interfaces in src/utils/focus-trap.ts

## Phase 3.8: Performance & Quality

- [ ] T053 [P] Audio latency performance tests with <100ms requirement in tests/performance/latency.test.ts
- [ ] T054 [P] Bundle size optimization and code splitting in vite.config.ts
- [ ] T055 [P] Memory management for audio samples in src/utils/memory-manager.ts
- [ ] T056 WAV export functionality with proper encoding in src/utils/wav-export.ts

## Phase 3.9: E2E Testing & Validation

- [ ] T057 [P] E2E test for complete piano playing workflow in tests/e2e/piano-playing.spec.ts
- [ ] T058 [P] E2E test for recording and export flow in tests/e2e/recording-export.spec.ts
- [ ] T059 [P] E2E test for lesson completion in tests/e2e/lesson-completion.spec.ts
- [ ] T060 [P] E2E test for offline functionality in tests/e2e/offline-mode.spec.ts
- [ ] T061 [P] Performance validation with Lighthouse audit in tests/e2e/performance.spec.ts

## Dependencies

### Setup Dependencies
- T001 → T002 → T003 (sequential setup)

### Test Dependencies
- T003 → T004-T015 (tests need setup complete)

### Implementation Dependencies
- T004-T015 → T016-T033 (TDD: tests before implementation)
- T016-T020 → T021-T033 (models before services)
- T021-T033 → T034-T039 (services before UI components)
- T034-T039 → T040-T043 (components before main app)
- T040-T043 → T044-T047 (main app before PWA)

### Polish Dependencies
- T044-T047 → T048-T061 (PWA before final polish)

## Parallel Execution Examples

### Phase 3.2: Contract Tests (run together after T003)
```bash
Task: "Contract test for AudioEngine interface in tests/contract/audio-engine.test.ts"
Task: "Contract test for RecordingEngine interface in tests/contract/recording-engine.test.ts"
Task: "Contract test for MetronomeEngine interface in tests/contract/metronome-engine.test.ts"
Task: "Contract test for StorageEngine interface in tests/contract/storage-engine.test.ts"
```

### Phase 3.3: Data Models (run together after contract tests fail)
```bash
Task: "Recording model with validation in src/models/recording.ts"
Task: "Preset model with validation in src/models/preset.ts"
Task: "Lesson model with validation in src/models/lesson.ts"
Task: "NoteEvent model with validation in src/models/note-event.ts"
```

### Phase 3.7: Accessibility Features (run together)
```bash
Task: "ARIA labels and roles for piano interface in src/utils/accessibility.ts"
Task: "Keyboard navigation support throughout app in src/utils/keyboard-nav.ts"
Task: "Screen reader announcements for musical feedback in src/utils/screen-reader.ts"
Task: "Focus trap management for modal interfaces in src/utils/focus-trap.ts"
```

## Notes

- [P] tasks = different files, no dependencies between them
- Verify all contract tests fail before implementing
- Audio engine implementation must achieve <100ms latency target
- PWA must work completely offline with IndexedDB storage
- Full accessibility compliance with ARIA standards
- Mobile responsive with multi-touch piano interface
- Commit after each task completion
- Run `npm run test` and `npm run type-check` after each implementation task

## Validation Checklist

- [x] All contracts have corresponding tests (T004-T010)
- [x] All entities have model tasks (T016-T020)
- [x] All tests come before implementation (Phase 3.2 → 3.3)
- [x] Parallel tasks truly independent (different files)
- [x] Each task specifies exact file path
- [x] No task modifies same file as another [P] task
- [x] Performance requirements addressed (<100ms latency)
- [x] PWA and offline functionality covered
- [x] Mobile and accessibility requirements included