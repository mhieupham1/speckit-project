import { describe, it, expect, beforeEach } from 'vitest';
import type { StorageEngine, Recording, Preset, LessonProgress } from '../../specs/001-build-a-browser/contracts/storage';

describe('StorageEngine Contract', () => {
  let storageEngine: StorageEngine;

  beforeEach(() => {
    // This will fail until we implement StorageEngine
    storageEngine = {} as StorageEngine;
  });

  describe('Recording Operations', () => {
    const mockRecording: Recording = {
      id: 'test-recording-1',
      name: 'Test Recording',
      duration: 1000,
      createdAt: new Date(),
      audioBlob: new Blob(),
      noteEvents: [],
      tempo: 120,
      isLooping: false
    };

    it('should save a recording', async () => {
      await expect(storageEngine.saveRecording(mockRecording)).resolves.toBeUndefined();
    });

    it('should retrieve a recording by id', async () => {
      const recording = await storageEngine.getRecording('test-recording-1');
      if (recording) {
        expect(recording).toHaveProperty('id');
        expect(recording).toHaveProperty('name');
        expect(recording).toHaveProperty('duration');
      } else {
        expect(recording).toBeNull();
      }
    });

    it('should retrieve all recordings', async () => {
      const recordings = await storageEngine.getAllRecordings();
      expect(Array.isArray(recordings)).toBe(true);
    });

    it('should delete a recording', async () => {
      await expect(storageEngine.deleteRecording('test-recording-1')).resolves.toBeUndefined();
    });
  });

  describe('Preset Operations', () => {
    const mockPreset: Preset = {
      id: 'test-preset-1',
      name: 'Test Preset',
      volume: 0.8,
      metronomeEnabled: true,
      metronomeTempo: 120,
      keyMappings: [],
      favoriteFeatures: ['recording', 'metronome'],
      createdAt: new Date(),
      lastUsed: new Date()
    };

    it('should save a preset', async () => {
      await expect(storageEngine.savePreset(mockPreset)).resolves.toBeUndefined();
    });

    it('should retrieve a preset by id', async () => {
      const preset = await storageEngine.getPreset('test-preset-1');
      if (preset) {
        expect(preset).toHaveProperty('id');
        expect(preset).toHaveProperty('name');
        expect(preset).toHaveProperty('volume');
      } else {
        expect(preset).toBeNull();
      }
    });

    it('should retrieve all presets', async () => {
      const presets = await storageEngine.getAllPresets();
      expect(Array.isArray(presets)).toBe(true);
    });

    it('should delete a preset', async () => {
      await expect(storageEngine.deletePreset('test-preset-1')).resolves.toBeUndefined();
    });

    it('should get active preset', async () => {
      const activePreset = await storageEngine.getActivePreset();
      if (activePreset) {
        expect(activePreset).toHaveProperty('id');
      } else {
        expect(activePreset).toBeNull();
      }
    });

    it('should set active preset', async () => {
      await expect(storageEngine.setActivePreset('test-preset-1')).resolves.toBeUndefined();
    });
  });

  describe('Lesson Progress Operations', () => {
    const mockProgress: LessonProgress = {
      lessonId: 'c-major-scale',
      isCompleted: false,
      bestScore: 85,
      completedAt: null,
      attempts: 3,
      totalPracticeTime: 600
    };

    it('should save lesson progress', async () => {
      await expect(storageEngine.saveLessonProgress('c-major-scale', mockProgress)).resolves.toBeUndefined();
    });

    it('should retrieve lesson progress by id', async () => {
      const progress = await storageEngine.getLessonProgress('c-major-scale');
      if (progress) {
        expect(progress).toHaveProperty('lessonId');
        expect(progress).toHaveProperty('bestScore');
        expect(progress).toHaveProperty('attempts');
      } else {
        expect(progress).toBeNull();
      }
    });

    it('should retrieve all lesson progress', async () => {
      const allProgress = await storageEngine.getAllLessonProgress();
      expect(Array.isArray(allProgress)).toBe(true);
    });
  });

  describe('Storage Management', () => {
    it('should get storage usage information', async () => {
      const usage = await storageEngine.getStorageUsage();
      expect(usage).toHaveProperty('used');
      expect(usage).toHaveProperty('available');
      expect(usage).toHaveProperty('recordingsSize');
      expect(usage).toHaveProperty('presetsSize');
      expect(typeof usage.used).toBe('number');
      expect(typeof usage.available).toBe('number');
    });

    it('should clear all data', async () => {
      await expect(storageEngine.clearAllData()).resolves.toBeUndefined();
    });

    it('should export data', async () => {
      const exportData = await storageEngine.exportData();
      expect(exportData).toHaveProperty('version');
      expect(exportData).toHaveProperty('exportDate');
      expect(exportData).toHaveProperty('recordings');
      expect(exportData).toHaveProperty('presets');
      expect(exportData).toHaveProperty('lessonProgress');
      expect(Array.isArray(exportData.recordings)).toBe(true);
      expect(Array.isArray(exportData.presets)).toBe(true);
      expect(Array.isArray(exportData.lessonProgress)).toBe(true);
    });

    it('should import data', async () => {
      const mockExportData = {
        version: '1.0.0',
        exportDate: new Date(),
        recordings: [],
        presets: [],
        lessonProgress: []
      };
      await expect(storageEngine.importData(mockExportData)).resolves.toBeUndefined();
    });
  });

  describe('Error Handling', () => {
    it('should throw StorageError for invalid operations', async () => {
      await expect(storageEngine.getRecording('')).rejects.toThrow();
      await expect(storageEngine.deleteRecording('')).rejects.toThrow();
      await expect(storageEngine.setActivePreset('')).rejects.toThrow();
    });
  });
});