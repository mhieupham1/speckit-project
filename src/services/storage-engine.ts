import { openDB, IDBPDatabase } from 'idb';
import { Recording } from '../models/recording.js';
import { Preset } from '../models/preset.js';
import { LessonProgress } from '../models/lesson.js';

// Re-export types from contracts for consistency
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

export class StorageError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'StorageError';
  }
}

export type StorageEvent =
  | { type: 'recording-saved'; recording: Recording }
  | { type: 'recording-deleted'; recordingId: string }
  | { type: 'preset-saved'; preset: Preset }
  | { type: 'preset-activated'; preset: Preset }
  | { type: 'storage-quota-warning'; usage: StorageUsage }
  | { type: 'storage-error'; error: StorageError };

interface PianoLearningDB {
  recordings: {
    key: string;
    value: {
      id: string;
      name: string;
      duration: number;
      createdAt: string; // ISO string
      audioBlob: Blob;
      noteEvents: any[]; // NoteEvent serialized
      tempo: number;
      isLooping: boolean;
    };
    indexes: {
      'by-created': string;
      'by-name': string;
    };
  };
  presets: {
    key: string;
    value: {
      id: string;
      name: string;
      volume: number;
      metronomeEnabled: boolean;
      metronomeTempo: number;
      keyMappings: any[]; // KeyMapping serialized
      favoriteFeatures: string[];
      createdAt: string; // ISO string
      lastUsed: string; // ISO string
    };
    indexes: {
      'by-last-used': string;
      'by-name': string;
    };
  };
  lessonProgress: {
    key: string;
    value: {
      lessonId: string;
      isCompleted: boolean;
      bestScore: number;
      completedAt: string | null; // ISO string or null
      attempts: number;
      totalPracticeTime: number;
      averageAccuracy: number;
    };
    indexes: {
      'by-completed': boolean;
      'by-score': number;
    };
  };
  settings: {
    key: string;
    value: {
      key: string;
      value: any;
      updatedAt: string; // ISO string
    };
  };
}

interface StorageEngine {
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

export class IndexedDBStorageEngine implements StorageEngine {
  private db: IDBPDatabase<PianoLearningDB> | null = null;
  private dbName = 'PianoLearningTool';
  private dbVersion = 1;
  private eventListeners: Map<string, Set<(event: StorageEvent) => void>> = new Map();
  private activePresetId: string | null = null;

  async initialize(): Promise<void> {
    try {
      this.db = await openDB<PianoLearningDB>(this.dbName, this.dbVersion, {
        upgrade(db, _oldVersion, _newVersion) {
          // Create object stores
          if (!db.objectStoreNames.contains('recordings')) {
            const recordingsStore = db.createObjectStore('recordings', { keyPath: 'id' });
            recordingsStore.createIndex('by-created', 'createdAt');
            recordingsStore.createIndex('by-name', 'name');
          }

          if (!db.objectStoreNames.contains('presets')) {
            const presetsStore = db.createObjectStore('presets', { keyPath: 'id' });
            presetsStore.createIndex('by-last-used', 'lastUsed');
            presetsStore.createIndex('by-name', 'name');
          }

          if (!db.objectStoreNames.contains('lessonProgress')) {
            const progressStore = db.createObjectStore('lessonProgress', { keyPath: 'lessonId' });
            progressStore.createIndex('by-completed', 'isCompleted');
            progressStore.createIndex('by-score', 'bestScore');
          }

          if (!db.objectStoreNames.contains('settings')) {
            db.createObjectStore('settings', { keyPath: 'key' });
          }
        },
        blocked() {
          console.warn('Database upgrade blocked. Please close other tabs.');
        },
        blocking() {
          console.warn('Database is blocking newer version.');
        }
      });

      // Load active preset ID
      await this.loadActivePresetId();

    } catch (error) {
      const storageError = new StorageError(
        `Failed to initialize storage: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'INIT_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  // Recording Operations
  async saveRecording(recording: Recording): Promise<void> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const serializedRecording = {
        id: recording.id,
        name: recording.name,
        duration: recording.duration,
        createdAt: recording.createdAt.toISOString(),
        audioBlob: recording.audioBlob,
        noteEvents: recording.noteEvents,
        tempo: recording.tempo,
        isLooping: recording.isLooping
      };

      const tx = this.db.transaction('recordings', 'readwrite');
      await tx.store.put(serializedRecording);
      await tx.done;

      this.emit('recording-saved', { recording });

    } catch (error) {
      const storageError = new StorageError(
        `Failed to save recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SAVE_RECORDING_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async getRecording(id: string): Promise<Recording | null> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const result = await this.db.get('recordings', id);
      if (!result) return null;

      return {
        ...result,
        createdAt: new Date(result.createdAt)
      };

    } catch (error) {
      const storageError = new StorageError(
        `Failed to get recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_RECORDING_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async getAllRecordings(): Promise<Recording[]> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const results = await this.db.getAll('recordings');
      return results.map(result => ({
        ...result,
        createdAt: new Date(result.createdAt)
      })).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    } catch (error) {
      const storageError = new StorageError(
        `Failed to get recordings: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_RECORDINGS_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async deleteRecording(id: string): Promise<void> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const tx = this.db.transaction('recordings', 'readwrite');
      await tx.store.delete(id);
      await tx.done;

      this.emit('recording-deleted', { recordingId: id });

    } catch (error) {
      const storageError = new StorageError(
        `Failed to delete recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'DELETE_RECORDING_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  // Preset Operations
  async savePreset(preset: Preset): Promise<void> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const serializedPreset = {
        id: preset.id,
        name: preset.name,
        volume: preset.volume,
        metronomeEnabled: preset.metronomeEnabled,
        metronomeTempo: preset.metronomeTempo,
        keyMappings: preset.keyMappings,
        favoriteFeatures: preset.favoriteFeatures,
        createdAt: preset.createdAt.toISOString(),
        lastUsed: preset.lastUsed.toISOString()
      };

      const tx = this.db.transaction('presets', 'readwrite');
      await tx.store.put(serializedPreset);
      await tx.done;

      this.emit('preset-saved', { preset });

    } catch (error) {
      const storageError = new StorageError(
        `Failed to save preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SAVE_PRESET_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async getPreset(id: string): Promise<Preset | null> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const result = await this.db.get('presets', id);
      if (!result) return null;

      return {
        ...result,
        createdAt: new Date(result.createdAt),
        lastUsed: new Date(result.lastUsed)
      };

    } catch (error) {
      const storageError = new StorageError(
        `Failed to get preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_PRESET_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async getAllPresets(): Promise<Preset[]> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const results = await this.db.getAll('presets');
      return results.map(result => ({
        ...result,
        createdAt: new Date(result.createdAt),
        lastUsed: new Date(result.lastUsed)
      })).sort((a, b) => b.lastUsed.getTime() - a.lastUsed.getTime());

    } catch (error) {
      const storageError = new StorageError(
        `Failed to get presets: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_PRESETS_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async deletePreset(id: string): Promise<void> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const tx = this.db.transaction('presets', 'readwrite');
      await tx.store.delete(id);
      await tx.done;

      // Clear active preset if it was deleted
      if (this.activePresetId === id) {
        this.activePresetId = null;
        await this.saveActivePresetId(null);
      }

    } catch (error) {
      const storageError = new StorageError(
        `Failed to delete preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'DELETE_PRESET_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async getActivePreset(): Promise<Preset | null> {
    if (!this.activePresetId) return null;
    return this.getPreset(this.activePresetId);
  }

  async setActivePreset(presetId: string): Promise<void> {
    const preset = await this.getPreset(presetId);
    if (!preset) {
      throw new StorageError(`Preset ${presetId} not found`, 'PRESET_NOT_FOUND');
    }

    this.activePresetId = presetId;
    await this.saveActivePresetId(presetId);

    // Update preset's lastUsed timestamp
    preset.lastUsed = new Date();
    await this.savePreset(preset);

    this.emit('preset-activated', { preset });
  }

  // Lesson Progress Operations
  async saveLessonProgress(lessonId: string, progress: LessonProgress): Promise<void> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const serializedProgress = {
        lessonId: progress.lessonId,
        isCompleted: progress.isCompleted,
        bestScore: progress.bestScore,
        completedAt: progress.completedAt ? progress.completedAt.toISOString() : null,
        attempts: progress.attempts,
        totalPracticeTime: progress.totalPracticeTime,
        averageAccuracy: progress.averageAccuracy
      };

      const tx = this.db.transaction('lessonProgress', 'readwrite');
      await tx.store.put(serializedProgress);
      await tx.done;

    } catch (error) {
      const storageError = new StorageError(
        `Failed to save lesson progress: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SAVE_LESSON_PROGRESS_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async getLessonProgress(lessonId: string): Promise<LessonProgress | null> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const result = await this.db.get('lessonProgress', lessonId);
      if (!result) return null;

      return {
        ...result,
        completedAt: result.completedAt ? new Date(result.completedAt) : null
      };

    } catch (error) {
      const storageError = new StorageError(
        `Failed to get lesson progress: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_LESSON_PROGRESS_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async getAllLessonProgress(): Promise<LessonProgress[]> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const results = await this.db.getAll('lessonProgress');
      return results.map(result => ({
        ...result,
        completedAt: result.completedAt ? new Date(result.completedAt) : null
      }));

    } catch (error) {
      const storageError = new StorageError(
        `Failed to get lesson progress: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_LESSON_PROGRESS_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  // Storage Management
  async getStorageUsage(): Promise<StorageUsage> {
    try {
      let recordingsSize = 0;
      let presetsSize = 0;

      if (this.db) {
        // Estimate sizes (this is approximate)
        const recordings = await this.db.getAll('recordings');
        const presets = await this.db.getAll('presets');

        recordingsSize = recordings.reduce((total, recording) => {
          return total + recording.audioBlob.size;
        }, 0);

        presetsSize = presets.length * 1024; // Rough estimate
      }

      // Get quota information if available
      let used = recordingsSize + presetsSize;
      let available = 1024 * 1024 * 1024; // 1GB default

      if ('storage' in navigator && 'estimate' in navigator.storage) {
        const estimate = await navigator.storage.estimate();
        used = estimate.usage || used;
        available = estimate.quota || available;
      }

      const usage = {
        used,
        available,
        recordingsSize,
        presetsSize
      };

      // Check for quota warning (90% usage)
      if (used / available > 0.9) {
        this.emit('storage-quota-warning', { usage });
      }

      return usage;

    } catch (error) {
      const storageError = new StorageError(
        `Failed to get storage usage: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_STORAGE_USAGE_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async clearAllData(): Promise<void> {
    if (!this.db) {
      throw new StorageError('Storage not initialized', 'NOT_INITIALIZED');
    }

    try {
      const tx = this.db.transaction(['recordings', 'presets', 'lessonProgress', 'settings'], 'readwrite');

      await Promise.all([
        tx.objectStore('recordings').clear(),
        tx.objectStore('presets').clear(),
        tx.objectStore('lessonProgress').clear(),
        tx.objectStore('settings').clear()
      ]);

      await tx.done;

      this.activePresetId = null;

    } catch (error) {
      const storageError = new StorageError(
        `Failed to clear all data: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'CLEAR_DATA_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async exportData(): Promise<ExportData> {
    try {
      const [recordings, presets, lessonProgress] = await Promise.all([
        this.getAllRecordings(),
        this.getAllPresets(),
        this.getAllLessonProgress()
      ]);

      return {
        version: '1.0.0',
        exportDate: new Date(),
        recordings,
        presets,
        lessonProgress
      };

    } catch (error) {
      const storageError = new StorageError(
        `Failed to export data: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'EXPORT_DATA_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  async importData(data: ExportData): Promise<void> {
    try {
      // Import recordings
      for (const recording of data.recordings) {
        await this.saveRecording(recording);
      }

      // Import presets
      for (const preset of data.presets) {
        await this.savePreset(preset);
      }

      // Import lesson progress
      for (const progress of data.lessonProgress) {
        await this.saveLessonProgress(progress.lessonId, progress);
      }

    } catch (error) {
      const storageError = new StorageError(
        `Failed to import data: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'IMPORT_DATA_FAILED'
      );
      this.emit('storage-error', { error: storageError });
      throw storageError;
    }
  }

  // Event handling
  addEventListener(type: string, handler: (event: StorageEvent) => void): void {
    if (!this.eventListeners.has(type)) {
      this.eventListeners.set(type, new Set());
    }
    this.eventListeners.get(type)!.add(handler);
  }

  removeEventListener(type: string, handler: (event: StorageEvent) => void): void {
    const handlers = this.eventListeners.get(type);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  private emit(type: StorageEvent['type'], data: any): void {
    const handlers = this.eventListeners.get(type);
    if (handlers) {
      const event = { type, ...data } as StorageEvent;
      handlers.forEach(handler => {
        try {
          handler(event);
        } catch (error) {
          console.error('Error in storage event handler:', error);
        }
      });
    }
  }

  // Private helper methods
  private async saveActivePresetId(presetId: string | null): Promise<void> {
    if (!this.db) return;

    try {
      const tx = this.db.transaction('settings', 'readwrite');
      if (presetId) {
        await tx.store.put({
          key: 'activePreset',
          value: presetId,
          updatedAt: new Date().toISOString()
        });
      } else {
        await tx.store.delete('activePreset');
      }
      await tx.done;
    } catch (error) {
      console.warn('Failed to save active preset ID:', error);
    }
  }

  private async loadActivePresetId(): Promise<void> {
    if (!this.db) return;

    try {
      const setting = await this.db.get('settings', 'activePreset');
      this.activePresetId = setting?.value || null;
    } catch (error) {
      console.warn('Failed to load active preset ID:', error);
      this.activePresetId = null;
    }
  }

  // Cleanup
  async destroy(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    this.eventListeners.clear();
    this.activePresetId = null;
  }
}

// Factory function
export function createStorageEngine(): IndexedDBStorageEngine {
  return new IndexedDBStorageEngine();
}

// Default export
export default IndexedDBStorageEngine;