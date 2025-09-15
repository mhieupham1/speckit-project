import { Recording, RecordingModel } from '../models/recording.js';
import { Preset, PresetModel } from '../models/preset.js';
import { LessonProgress, LessonProgressModel } from '../models/lesson.js';
import { IndexedDBStorageEngine } from './storage-engine.js';

export interface DataAccessOptions {
  sortBy?: 'name' | 'createdAt' | 'lastUsed' | 'bestScore' | 'attempts';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
  filter?: (item: any) => boolean;
}

export class DataAccessError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'DataAccessError';
  }
}

export class DataAccessService {
  private storageEngine: IndexedDBStorageEngine;

  constructor(storageEngine: IndexedDBStorageEngine) {
    this.storageEngine = storageEngine;
  }

  // Recording Data Access Patterns

  async createRecording(params: {
    name: string;
    audioBlob: Blob;
    noteEvents: Recording['noteEvents'];
    tempo?: number;
    isLooping?: boolean;
  }): Promise<RecordingModel> {
    try {
      const recording = RecordingModel.create(params);
      await this.storageEngine.saveRecording(recording.toJSON());
      return recording;
    } catch (error) {
      throw new DataAccessError(
        `Failed to create recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'CREATE_RECORDING_FAILED'
      );
    }
  }

  async getRecordingById(id: string): Promise<RecordingModel | null> {
    try {
      const recording = await this.storageEngine.getRecording(id);
      return recording ? RecordingModel.fromJSON(recording) : null;
    } catch (error) {
      throw new DataAccessError(
        `Failed to get recording by ID: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_RECORDING_FAILED'
      );
    }
  }

  async getRecordings(options: DataAccessOptions = {}): Promise<RecordingModel[]> {
    try {
      let recordings = await this.storageEngine.getAllRecordings();

      // Apply filter
      if (options.filter) {
        recordings = recordings.filter(options.filter);
      }

      // Apply sorting
      if (options.sortBy) {
        recordings = this.sortRecordings(recordings, options.sortBy, options.sortOrder || 'desc');
      }

      // Apply pagination
      if (options.offset) {
        recordings = recordings.slice(options.offset);
      }
      if (options.limit) {
        recordings = recordings.slice(0, options.limit);
      }

      return recordings.map(r => RecordingModel.fromJSON(r));

    } catch (error) {
      throw new DataAccessError(
        `Failed to get recordings: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_RECORDINGS_FAILED'
      );
    }
  }

  async getRecentRecordings(count: number = 10): Promise<RecordingModel[]> {
    return this.getRecordings({
      sortBy: 'createdAt',
      sortOrder: 'desc',
      limit: count
    });
  }

  async searchRecordings(query: string): Promise<RecordingModel[]> {
    const searchQuery = query.toLowerCase();
    return this.getRecordings({
      filter: (recording: Recording) =>
        recording.name.toLowerCase().includes(searchQuery) ||
        recording.tempo.toString().includes(searchQuery)
    });
  }

  async updateRecording(id: string, updates: Partial<Recording>): Promise<RecordingModel> {
    try {
      const existing = await this.getRecordingById(id);
      if (!existing) {
        throw new DataAccessError(`Recording ${id} not found`, 'RECORDING_NOT_FOUND');
      }

      const updated = { ...existing.toJSON(), ...updates, id };
      await this.storageEngine.saveRecording(updated);
      return RecordingModel.fromJSON(updated);

    } catch (error) {
      throw new DataAccessError(
        `Failed to update recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'UPDATE_RECORDING_FAILED'
      );
    }
  }

  async deleteRecording(id: string): Promise<void> {
    try {
      await this.storageEngine.deleteRecording(id);
    } catch (error) {
      throw new DataAccessError(
        `Failed to delete recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'DELETE_RECORDING_FAILED'
      );
    }
  }

  // Preset Data Access Patterns

  async createPreset(params: {
    name: string;
    volume?: number;
    metronomeEnabled?: boolean;
    metronomeTempo?: number;
    keyMappings?: Preset['keyMappings'];
    favoriteFeatures?: string[];
  }): Promise<PresetModel> {
    try {
      const preset = PresetModel.create(params);
      await this.storageEngine.savePreset(preset.toJSON());
      return preset;
    } catch (error) {
      throw new DataAccessError(
        `Failed to create preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'CREATE_PRESET_FAILED'
      );
    }
  }

  async getPresetById(id: string): Promise<PresetModel | null> {
    try {
      const preset = await this.storageEngine.getPreset(id);
      return preset ? PresetModel.fromJSON(preset) : null;
    } catch (error) {
      throw new DataAccessError(
        `Failed to get preset by ID: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_PRESET_FAILED'
      );
    }
  }

  async getPresets(options: DataAccessOptions = {}): Promise<PresetModel[]> {
    try {
      let presets = await this.storageEngine.getAllPresets();

      // Apply filter
      if (options.filter) {
        presets = presets.filter(options.filter);
      }

      // Apply sorting
      if (options.sortBy) {
        presets = this.sortPresets(presets, options.sortBy, options.sortOrder || 'desc');
      }

      // Apply pagination
      if (options.offset) {
        presets = presets.slice(options.offset);
      }
      if (options.limit) {
        presets = presets.slice(0, options.limit);
      }

      return presets.map(p => PresetModel.fromJSON(p));

    } catch (error) {
      throw new DataAccessError(
        `Failed to get presets: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_PRESETS_FAILED'
      );
    }
  }

  async getActivePreset(): Promise<PresetModel | null> {
    try {
      const preset = await this.storageEngine.getActivePreset();
      return preset ? PresetModel.fromJSON(preset) : null;
    } catch (error) {
      throw new DataAccessError(
        `Failed to get active preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_ACTIVE_PRESET_FAILED'
      );
    }
  }

  async setActivePreset(presetId: string): Promise<void> {
    try {
      await this.storageEngine.setActivePreset(presetId);
    } catch (error) {
      throw new DataAccessError(
        `Failed to set active preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SET_ACTIVE_PRESET_FAILED'
      );
    }
  }

  async updatePreset(id: string, updates: Partial<Preset>): Promise<PresetModel> {
    try {
      const existing = await this.getPresetById(id);
      if (!existing) {
        throw new DataAccessError(`Preset ${id} not found`, 'PRESET_NOT_FOUND');
      }

      const updated = { ...existing.toJSON(), ...updates, id, lastUsed: new Date() };
      await this.storageEngine.savePreset(updated);
      return PresetModel.fromJSON(updated);

    } catch (error) {
      throw new DataAccessError(
        `Failed to update preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'UPDATE_PRESET_FAILED'
      );
    }
  }

  async deletePreset(id: string): Promise<void> {
    try {
      await this.storageEngine.deletePreset(id);
    } catch (error) {
      throw new DataAccessError(
        `Failed to delete preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'DELETE_PRESET_FAILED'
      );
    }
  }

  async createDefaultPresetIfNeeded(): Promise<PresetModel | null> {
    try {
      const presets = await this.getPresets();
      if (presets.length === 0) {
        const defaultPreset = PresetModel.createDefault();
        await this.storageEngine.savePreset(defaultPreset.toJSON());
        await this.setActivePreset(defaultPreset.id);
        return defaultPreset;
      }
      return null;
    } catch (error) {
      throw new DataAccessError(
        `Failed to create default preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'CREATE_DEFAULT_PRESET_FAILED'
      );
    }
  }

  // Lesson Progress Data Access Patterns

  async getLessonProgress(lessonId: string): Promise<LessonProgressModel | null> {
    try {
      const progress = await this.storageEngine.getLessonProgress(lessonId);
      return progress ? LessonProgressModel.fromJSON(progress) : null;
    } catch (error) {
      throw new DataAccessError(
        `Failed to get lesson progress: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_LESSON_PROGRESS_FAILED'
      );
    }
  }

  async getAllLessonProgress(options: DataAccessOptions = {}): Promise<LessonProgressModel[]> {
    try {
      let progress = await this.storageEngine.getAllLessonProgress();

      // Apply filter
      if (options.filter) {
        progress = progress.filter(options.filter);
      }

      // Apply sorting
      if (options.sortBy) {
        progress = this.sortLessonProgress(progress, options.sortBy, options.sortOrder || 'desc');
      }

      // Apply pagination
      if (options.offset) {
        progress = progress.slice(options.offset);
      }
      if (options.limit) {
        progress = progress.slice(0, options.limit);
      }

      return progress.map(p => LessonProgressModel.fromJSON(p));

    } catch (error) {
      throw new DataAccessError(
        `Failed to get all lesson progress: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_ALL_LESSON_PROGRESS_FAILED'
      );
    }
  }

  async getCompletedLessons(): Promise<LessonProgressModel[]> {
    return this.getAllLessonProgress({
      filter: (progress: LessonProgress) => progress.isCompleted,
      sortBy: 'bestScore',
      sortOrder: 'desc'
    });
  }

  async getInProgressLessons(): Promise<LessonProgressModel[]> {
    return this.getAllLessonProgress({
      filter: (progress: LessonProgress) => !progress.isCompleted && progress.attempts > 0
    });
  }

  async updateLessonProgress(
    lessonId: string,
    score: number,
    accuracy: number,
    practiceTime: number
  ): Promise<LessonProgressModel> {
    try {
      let progress = await this.getLessonProgress(lessonId);

      if (!progress) {
        progress = LessonProgressModel.create(lessonId);
      }

      progress.recordAttempt(score, accuracy, practiceTime);
      await this.storageEngine.saveLessonProgress(lessonId, progress.toJSON());

      return progress;

    } catch (error) {
      throw new DataAccessError(
        `Failed to update lesson progress: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'UPDATE_LESSON_PROGRESS_FAILED'
      );
    }
  }

  async getUserProgressSummary(): Promise<{
    totalLessonsCompleted: number;
    totalPracticeTime: number;
    averageScore: number;
    totalAttempts: number;
    completionRate: number;
  }> {
    try {
      const allProgress = await this.getAllLessonProgress();

      const summary = allProgress.reduce(
        (acc, progress) => {
          if (progress.isCompleted) {
            acc.totalLessonsCompleted++;
          }
          acc.totalPracticeTime += progress.totalPracticeTime;
          acc.totalAttempts += progress.attempts;
          acc.totalScore += progress.bestScore;
          return acc;
        },
        {
          totalLessonsCompleted: 0,
          totalPracticeTime: 0,
          totalAttempts: 0,
          totalScore: 0
        }
      );

      return {
        totalLessonsCompleted: summary.totalLessonsCompleted,
        totalPracticeTime: summary.totalPracticeTime,
        averageScore: allProgress.length > 0 ? summary.totalScore / allProgress.length : 0,
        totalAttempts: summary.totalAttempts,
        completionRate: allProgress.length > 0 ? (summary.totalLessonsCompleted / allProgress.length) * 100 : 0
      };

    } catch (error) {
      throw new DataAccessError(
        `Failed to get user progress summary: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'GET_PROGRESS_SUMMARY_FAILED'
      );
    }
  }

  // Advanced Query Methods

  async getRecordingsByTempo(minTempo: number, maxTempo: number): Promise<RecordingModel[]> {
    return this.getRecordings({
      filter: (recording: Recording) => recording.tempo >= minTempo && recording.tempo <= maxTempo
    });
  }

  async getRecordingsByDuration(minDuration: number, maxDuration: number): Promise<RecordingModel[]> {
    return this.getRecordings({
      filter: (recording: Recording) => recording.duration >= minDuration && recording.duration <= maxDuration
    });
  }

  async getPresetsByFeature(feature: string): Promise<PresetModel[]> {
    return this.getPresets({
      filter: (preset: Preset) => preset.favoriteFeatures.includes(feature)
    });
  }

  async getLessonProgressByScoreRange(minScore: number, maxScore: number): Promise<LessonProgressModel[]> {
    return this.getAllLessonProgress({
      filter: (progress: LessonProgress) => progress.bestScore >= minScore && progress.bestScore <= maxScore
    });
  }

  // Bulk Operations

  async bulkDeleteRecordings(ids: string[]): Promise<void> {
    try {
      await Promise.all(ids.map(id => this.storageEngine.deleteRecording(id)));
    } catch (error) {
      throw new DataAccessError(
        `Failed to bulk delete recordings: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'BULK_DELETE_RECORDINGS_FAILED'
      );
    }
  }

  async bulkDeletePresets(ids: string[]): Promise<void> {
    try {
      await Promise.all(ids.map(id => this.storageEngine.deletePreset(id)));
    } catch (error) {
      throw new DataAccessError(
        `Failed to bulk delete presets: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'BULK_DELETE_PRESETS_FAILED'
      );
    }
  }

  // Utility sorting methods

  private sortRecordings(recordings: Recording[], sortBy: string, sortOrder: 'asc' | 'desc'): Recording[] {
    return recordings.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'createdAt':
          comparison = a.createdAt.getTime() - b.createdAt.getTime();
          break;
        default:
          return 0;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }

  private sortPresets(presets: Preset[], sortBy: string, sortOrder: 'asc' | 'desc'): Preset[] {
    return presets.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'lastUsed':
          comparison = a.lastUsed.getTime() - b.lastUsed.getTime();
          break;
        default:
          return 0;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }

  private sortLessonProgress(progress: LessonProgress[], sortBy: string, sortOrder: 'asc' | 'desc'): LessonProgress[] {
    return progress.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'bestScore':
          comparison = a.bestScore - b.bestScore;
          break;
        case 'attempts':
          comparison = a.attempts - b.attempts;
          break;
        default:
          return 0;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }
}

// Factory function
export function createDataAccessService(storageEngine: IndexedDBStorageEngine): DataAccessService {
  return new DataAccessService(storageEngine);
}

// Default export
export default DataAccessService;