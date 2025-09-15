# Data Model: Browser-Based Piano Learning Tool

**Date**: 2025-09-14
**Feature**: Browser-Based Piano Learning Tool
**Phase**: Phase 1 Design

## Core Entities

### Recording
Represents a captured musical performance including note sequences, timing, and duration.

**Fields**:
- `id`: string (UUID) - Unique identifier for the recording
- `name`: string - User-defined name for the recording
- `duration`: number - Total duration in milliseconds
- `createdAt`: Date - Timestamp of when recording was created
- `audioBlob`: Blob - Binary audio data (WAV format)
- `noteEvents`: NoteEvent[] - Array of note events for visual playback
- `tempo`: number - BPM at time of recording
- `isLooping`: boolean - Whether recording is set to loop

**Validation Rules**:
- `name` must be 1-100 characters
- `duration` must be positive number
- `audioBlob` must be valid WAV format
- `noteEvents` array cannot be empty
- `tempo` must be between 60-200 BPM

**State Transitions**:
- Created → Playing → Paused/Stopped
- Playing → Looping (if isLooping enabled)

### Preset
Represents saved user configurations including volume, tempo, preferred lessons, and custom key mappings.

**Fields**:
- `id`: string (UUID) - Unique identifier for the preset
- `name`: string - User-defined preset name
- `volume`: number - Master volume level (0-1)
- `metronomeEnabled`: boolean - Whether metronome is active
- `metronomeTempo`: number - Metronome BPM
- `keyMappings`: KeyMapping[] - Custom keyboard-to-piano mappings
- `favoriteFeatures`: string[] - Array of feature IDs user prefers
- `createdAt`: Date - Timestamp of preset creation
- `lastUsed`: Date - Timestamp of last usage

**Validation Rules**:
- `name` must be 1-50 characters
- `volume` must be between 0-1
- `metronomeTempo` must be between 60-200 BPM
- `keyMappings` must contain valid key codes
- `favoriteFeatures` must reference existing features

**State Transitions**:
- Created → Active → Inactive
- Active presets automatically save changes

### Lesson
Represents a structured learning exercise including note sequences, instructions, and progress tracking.

**Fields**:
- `id`: string - Unique lesson identifier
- `title`: string - Display title for the lesson
- `description`: string - Lesson description and objectives
- `type`: LessonType - Enum: 'scale' | 'chord' | 'ear-training'
- `difficulty`: number - Difficulty level (1-5)
- `noteSequence`: NoteEvent[] - Expected note sequence
- `instructions`: string[] - Step-by-step instructions
- `completionCriteria`: CompletionCriteria - Requirements for completion
- `isCompleted`: boolean - User completion status
- `bestScore`: number - Highest achieved score (0-100)
- `completedAt`: Date | null - When lesson was completed

**Validation Rules**:
- `title` must be 1-100 characters
- `difficulty` must be 1-5
- `noteSequence` cannot be empty for scale/chord lessons
- `bestScore` must be 0-100
- `instructions` array cannot be empty

**State Transitions**:
- Available → In Progress → Completed
- Completed lessons can be retaken

### NoteEvent
Represents a single musical note activation including pitch, duration, velocity, and timestamp.

**Fields**:
- `id`: string (UUID) - Unique event identifier
- `pitch`: number - MIDI note number (21-108 for piano)
- `velocity`: number - Note velocity/volume (0-127)
- `startTime`: number - Start timestamp in milliseconds
- `duration`: number - Note duration in milliseconds
- `source`: EventSource - Enum: 'keyboard' | 'mouse' | 'midi' | 'touch'

**Validation Rules**:
- `pitch` must be between 21-108 (piano range)
- `velocity` must be between 0-127
- `startTime` must be non-negative
- `duration` must be positive
- `source` must be valid EventSource enum value

**State Transitions**:
- Created → Playing → Stopped
- Multiple notes can play simultaneously

## Supporting Types

### KeyMapping
Maps computer keyboard keys to piano notes.

**Fields**:
- `keyCode`: string - Computer keyboard key code
- `pianoKey`: number - MIDI note number
- `isCustom`: boolean - Whether mapping is user-customized

### CompletionCriteria
Defines requirements for lesson completion.

**Fields**:
- `minAccuracy`: number - Minimum accuracy percentage (0-100)
- `maxErrors`: number - Maximum allowed errors
- `tempoRequirement`: number | null - Required tempo (BPM)
- `timeLimit`: number | null - Time limit in seconds

### LessonType
Enumeration of lesson categories.

**Values**:
- `'scale'` - Scale practice lessons
- `'chord'` - Chord practice lessons
- `'ear-training'` - Ear training exercises

### EventSource
Enumeration of input sources for note events.

**Values**:
- `'keyboard'` - Computer keyboard input
- `'mouse'` - Mouse click input
- `'midi'` - MIDI device input
- `'touch'` - Touch screen input

## Relationships

### Recording ↔ NoteEvent
- One-to-many relationship
- Each recording contains multiple note events
- Note events belong to exactly one recording
- Cascade delete: Deleting recording deletes associated note events

### Preset ↔ KeyMapping
- One-to-many relationship
- Each preset can have multiple custom key mappings
- Key mappings belong to exactly one preset
- Default mappings exist independently of presets

### Lesson ↔ NoteEvent
- One-to-many relationship (for note sequence)
- Template lessons have predefined note sequences
- User progress tracked separately from template

## Storage Strategy

### IndexedDB Object Stores
- **recordings**: Store Recording entities with audioBlob
- **presets**: Store Preset entities with settings
- **lessons**: Store Lesson entities and progress
- **noteEvents**: Store NoteEvent entities linked to recordings
- **keyMappings**: Store custom KeyMapping configurations

### Data Access Patterns
- **Recordings**: Load recent recordings on startup, lazy-load older ones
- **Presets**: Cache active preset in memory, persist changes immediately
- **Lessons**: Load lesson list on app start, load detailed content on-demand
- **Note Events**: Stream during playback, batch during recording

### Offline Synchronization
- All data stored locally in IndexedDB
- No server synchronization required
- Export/import functionality for data portability
- Service worker ensures data availability offline