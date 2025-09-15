// Storage Contract - Browser-Based Piano Learning Tool
// Date: 2025-09-14
// Phase: Phase 1 Design

// Core Storage Interface
export interface StorageEngine {
  // Recording Operations
  saveRecording(recording: Recording): Promise<void>;
  getRecording(id: string): Promise<Recording | null>;
  getAllRecordings(): Promise<Recording[]>;
  deleteRecording(id: string): Promise<void>;

  // Preset Operations
  savePreset(preset: Preset): Promise<void>;
  getPreset(id: string): Promise<Preset | null>;
  getAllPresets(): Promise<Preset[]>;
  deletePreset(id: string): Promise<void>;
  getActivePreset(): Promise<Preset | null>;
  setActivePreset(presetId: string): Promise<void>;

  // Lesson Progress Operations
  saveLessonProgress(lessonId: string, progress: LessonProgress): Promise<void>;
  getLessonProgress(lessonId: string): Promise<LessonProgress | null>;
  getAllLessonProgress(): Promise<LessonProgress[]>;

  // Storage Management
  getStorageUsage(): Promise<StorageUsage>;
  clearAllData(): Promise<void>;
  exportData(): Promise<ExportData>;
  importData(data: ExportData): Promise<void>;
}

// Data Types
export interface Recording {
  id: string;
  name: string;
  duration: number;
  createdAt: Date;
  audioBlob: Blob;
  noteEvents: NoteEvent[];
  tempo: number;
  isLooping: boolean;
}

export interface Preset {
  id: string;
  name: string;
  volume: number;
  metronomeEnabled: boolean;
  metronomeTempo: number;
  keyMappings: KeyMapping[];
  favoriteFeatures: string[];
  createdAt: Date;
  lastUsed: Date;
}

export interface LessonProgress {
  lessonId: string;
  isCompleted: boolean;
  bestScore: number;
  completedAt: Date | null;
  attempts: number;
  totalPracticeTime: number; // seconds
}

export interface NoteEvent {
  id: string;
  pitch: number;
  velocity: number;
  startTime: number;
  duration: number;
  source: 'keyboard' | 'mouse' | 'midi' | 'touch';
}

export interface KeyMapping {
  keyCode: string;
  pianoKey: number;
  isCustom: boolean;
}

export interface StorageUsage {
  used: number; // bytes
  available: number; // bytes
  recordingsSize: number; // bytes
  presetsSize: number; // bytes
}

export interface ExportData {
  version: string;
  exportDate: Date;
  recordings: Recording[];
  presets: Preset[];
  lessonProgress: LessonProgress[];
}

// Error Types
export class StorageError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'StorageError';
  }
}

// Storage Events
export type StorageEvent =
  | { type: 'recording-saved'; recording: Recording }
  | { type: 'recording-deleted'; recordingId: string }
  | { type: 'preset-saved'; preset: Preset }
  | { type: 'preset-activated'; preset: Preset }
  | { type: 'storage-quota-warning'; usage: StorageUsage }
  | { type: 'storage-error'; error: StorageError };

// IndexedDB Schema
export interface DBSchema {
  recordings: {
    key: string;
    value: Recording;
    indexes: {
      'by-created': Date;
      'by-name': string;
    };
  };
  presets: {
    key: string;
    value: Preset;
    indexes: {
      'by-last-used': Date;
      'by-name': string;
    };
  };
  lessonProgress: {
    key: string;
    value: LessonProgress;
    indexes: {
      'by-completed': boolean;
      'by-score': number;
    };
  };
}