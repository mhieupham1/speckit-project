import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { AudioEngine, RecordingEngine, MetronomeEngine } from '../../specs/001-build-a-browser/contracts/audio-engine';

describe('AudioEngine Contract', () => {
  let audioEngine: AudioEngine;

  beforeEach(() => {
    // This will fail until we implement AudioEngine
    audioEngine = {} as AudioEngine;
  });

  describe('Core Audio Operations', () => {
    it('should play a note with specified pitch and velocity', async () => {
      await expect(audioEngine.playNote(60, 127)).resolves.toBeUndefined();
    });

    it('should stop a specific note by pitch', async () => {
      await expect(audioEngine.stopNote(60)).resolves.toBeUndefined();
    });

    it('should stop all notes at once', async () => {
      await expect(audioEngine.stopAllNotes()).resolves.toBeUndefined();
    });
  });

  describe('Configuration', () => {
    it('should set volume between 0 and 1', async () => {
      await expect(audioEngine.setVolume(0.5)).resolves.toBeUndefined();
    });

    it('should get current volume', () => {
      expect(audioEngine.getVolume()).toBeTypeOf('number');
    });

    it('should reject invalid volume values', async () => {
      await expect(audioEngine.setVolume(-1)).rejects.toThrow();
      await expect(audioEngine.setVolume(2)).rejects.toThrow();
    });
  });

  describe('Audio Context Management', () => {
    it('should initialize the audio engine', async () => {
      await expect(audioEngine.initialize()).resolves.toBeUndefined();
    });

    it('should destroy the audio engine', async () => {
      await expect(audioEngine.destroy()).resolves.toBeUndefined();
    });

    it('should return current latency in milliseconds', () => {
      const latency = audioEngine.getLatency();
      expect(latency).toBeTypeOf('number');
      expect(latency).toBeGreaterThanOrEqual(0);
    });
  });
});

describe('RecordingEngine Contract', () => {
  let recordingEngine: RecordingEngine;

  beforeEach(() => {
    // This will fail until we implement RecordingEngine
    recordingEngine = {} as RecordingEngine;
  });

  describe('Recording Operations', () => {
    it('should start recording', async () => {
      await expect(recordingEngine.startRecording()).resolves.toBeUndefined();
    });

    it('should stop recording and return Recording object', async () => {
      const recording = await recordingEngine.stopRecording();
      expect(recording).toHaveProperty('id');
      expect(recording).toHaveProperty('name');
      expect(recording).toHaveProperty('duration');
      expect(recording).toHaveProperty('audioBlob');
      expect(recording).toHaveProperty('noteEvents');
    });

    it('should pause recording', async () => {
      await expect(recordingEngine.pauseRecording()).resolves.toBeUndefined();
    });

    it('should resume recording', async () => {
      await expect(recordingEngine.resumeRecording()).resolves.toBeUndefined();
    });
  });

  describe('Playback Operations', () => {
    it('should play a recording', async () => {
      const mockRecording = {
        id: 'test-1',
        name: 'Test Recording',
        duration: 1000,
        createdAt: new Date(),
        audioBlob: new Blob(),
        noteEvents: [],
        tempo: 120,
        isLooping: false
      };
      await expect(recordingEngine.playRecording(mockRecording)).resolves.toBeUndefined();
    });

    it('should stop playback', async () => {
      await expect(recordingEngine.stopPlayback()).resolves.toBeUndefined();
    });

    it('should pause playback', async () => {
      await expect(recordingEngine.pausePlayback()).resolves.toBeUndefined();
    });

    it('should set looping mode', async () => {
      await expect(recordingEngine.setLooping(true)).resolves.toBeUndefined();
      await expect(recordingEngine.setLooping(false)).resolves.toBeUndefined();
    });
  });

  describe('Export Operations', () => {
    it('should export recording to WAV format', async () => {
      const mockRecording = {
        id: 'test-1',
        name: 'Test Recording',
        duration: 1000,
        createdAt: new Date(),
        audioBlob: new Blob(),
        noteEvents: [],
        tempo: 120,
        isLooping: false
      };
      const wavBlob = await recordingEngine.exportToWAV(mockRecording);
      expect(wavBlob).toBeInstanceOf(Blob);
      expect(wavBlob.type).toBe('audio/wav');
    });
  });
});

describe('MetronomeEngine Contract', () => {
  let metronomeEngine: MetronomeEngine;

  beforeEach(() => {
    // This will fail until we implement MetronomeEngine
    metronomeEngine = {} as MetronomeEngine;
  });

  describe('Metronome Control', () => {
    it('should start metronome with specified tempo', async () => {
      await expect(metronomeEngine.start(120)).resolves.toBeUndefined();
    });

    it('should stop metronome', async () => {
      await expect(metronomeEngine.stop()).resolves.toBeUndefined();
    });

    it('should set tempo', async () => {
      await expect(metronomeEngine.setTempo(100)).resolves.toBeUndefined();
    });

    it('should get current tempo', () => {
      const tempo = metronomeEngine.getTempo();
      expect(tempo).toBeTypeOf('number');
      expect(tempo).toBeGreaterThan(0);
    });

    it('should reject invalid tempo values', async () => {
      await expect(metronomeEngine.setTempo(0)).rejects.toThrow();
      await expect(metronomeEngine.setTempo(-10)).rejects.toThrow();
    });
  });

  describe('Configuration', () => {
    it('should set volume between 0 and 1', async () => {
      await expect(metronomeEngine.setVolume(0.5)).resolves.toBeUndefined();
    });

    it('should set sound type', async () => {
      await expect(metronomeEngine.setSound('click')).resolves.toBeUndefined();
      await expect(metronomeEngine.setSound('beep')).resolves.toBeUndefined();
      await expect(metronomeEngine.setSound('wood')).resolves.toBeUndefined();
    });

    it('should reject invalid sound types', async () => {
      // @ts-expect-error Testing invalid input
      await expect(metronomeEngine.setSound('invalid')).rejects.toThrow();
    });
  });
});