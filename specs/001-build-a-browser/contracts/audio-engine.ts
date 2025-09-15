// Audio Engine Contract - Browser-Based Piano Learning Tool
// Date: 2025-09-14
// Phase: Phase 1 Design

export interface AudioEngine {
  // Core Audio Operations
  playNote(pitch: number, velocity: number): Promise<void>;
  stopNote(pitch: number): Promise<void>;
  stopAllNotes(): Promise<void>;

  // Configuration
  setVolume(volume: number): Promise<void>; // 0-1
  getVolume(): number;

  // Audio Context Management
  initialize(): Promise<void>;
  destroy(): Promise<void>;
  getLatency(): number; // Returns current latency in ms
}

export interface RecordingEngine {
  // Recording Operations
  startRecording(): Promise<void>;
  stopRecording(): Promise<Recording>;
  pauseRecording(): Promise<void>;
  resumeRecording(): Promise<void>;

  // Playback Operations
  playRecording(recording: Recording): Promise<void>;
  stopPlayback(): Promise<void>;
  pausePlayback(): Promise<void>;
  setLooping(enabled: boolean): Promise<void>;

  // Export Operations
  exportToWAV(recording: Recording): Promise<Blob>;
}

export interface MetronomeEngine {
  // Metronome Control
  start(tempo: number): Promise<void>; // BPM
  stop(): Promise<void>;
  setTempo(tempo: number): Promise<void>;
  getTempo(): number;

  // Configuration
  setVolume(volume: number): Promise<void>; // 0-1
  setSound(soundType: 'click' | 'beep' | 'wood'): Promise<void>;
}

// Data Types
export interface Recording {
  id: string;
  name: string;
  duration: number; // milliseconds
  createdAt: Date;
  audioBlob: Blob;
  noteEvents: NoteEvent[];
  tempo: number;
  isLooping: boolean;
}

export interface NoteEvent {
  id: string;
  pitch: number; // MIDI note number 21-108
  velocity: number; // 0-127
  startTime: number; // milliseconds
  duration: number; // milliseconds
  source: 'keyboard' | 'mouse' | 'midi' | 'touch';
}

// Error Types
export class AudioEngineError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'AudioEngineError';
  }
}

export class RecordingError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'RecordingError';
  }
}

// Event Types
export type AudioEngineEvent =
  | { type: 'note-start'; pitch: number; velocity: number }
  | { type: 'note-end'; pitch: number }
  | { type: 'recording-start' }
  | { type: 'recording-stop'; recording: Recording }
  | { type: 'playback-start' }
  | { type: 'playback-end' }
  | { type: 'latency-change'; latency: number }
  | { type: 'error'; error: Error };