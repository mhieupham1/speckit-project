import { Recording, NoteEvent } from '../models/recording.js';

interface RecordingEngine {
  startRecording(): Promise<void>;
  stopRecording(): Promise<Recording>;
  pauseRecording(): Promise<void>;
  resumeRecording(): Promise<void>;
  playRecording(recording: Recording): Promise<void>;
  stopPlayback(): Promise<void>;
  pausePlayback(): Promise<void>;
  setLooping(enabled: boolean): Promise<void>;
  exportToWAV(recording: Recording): Promise<Blob>;
}

export class RecordingError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'RecordingError';
  }
}

export type RecordingEngineEvent =
  | { type: 'recording-start' }
  | { type: 'recording-stop'; recording: Recording }
  | { type: 'playback-start' }
  | { type: 'playback-end' }
  | { type: 'error'; error: Error };

export class MediaRecorderEngine implements RecordingEngine {
  private audioContext: AudioContext | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordingStartTime: number = 0;
  private recordingPaused: boolean = false;
  private pauseStartTime: number = 0;
  private totalPauseDuration: number = 0;
  private recordedNoteEvents: NoteEvent[] = [];
  private recordedChunks: Blob[] = [];
  private isRecording: boolean = false;
  private isPlaying: boolean = false;
  private playbackSource: AudioBufferSourceNode | null = null;
  private playbackStartTime: number = 0;
  private playbackPaused: boolean = false;
  private playbackTimeout: number | null = null;
  private loopEnabled: boolean = false;
  private currentRecording: Recording | null = null;
  private eventListeners: Map<string, Set<(event: RecordingEngineEvent) => void>> = new Map();
  private recordingName: string = '';
  private tempo: number = 120;

  constructor(audioContext?: AudioContext) {
    this.audioContext = audioContext || null;
  }

  async initialize(audioContext: AudioContext): Promise<void> {
    this.audioContext = audioContext;
  }

  async startRecording(): Promise<void> {
    if (!this.audioContext) {
      throw new RecordingError('Audio context not available', 'NO_AUDIO_CONTEXT');
    }

    if (this.isRecording) {
      throw new RecordingError('Recording already in progress', 'ALREADY_RECORDING');
    }

    try {
      // Get user media for audio recording
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 44100
        }
      });

      // Create MediaRecorder
      const options: MediaRecorderOptions = {
        mimeType: 'audio/webm;codecs=opus',
        audioBitsPerSecond: 128000
      };

      // Fallback to other formats if webm is not supported
      if (!MediaRecorder.isTypeSupported(options.mimeType!)) {
        if (MediaRecorder.isTypeSupported('audio/mp4')) {
          options.mimeType = 'audio/mp4';
        } else if (MediaRecorder.isTypeSupported('audio/wav')) {
          options.mimeType = 'audio/wav';
        } else {
          delete options.mimeType;
        }
      }

      this.mediaRecorder = new MediaRecorder(stream, options);

      // Set up event handlers
      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        // Stop all tracks to free up microphone
        stream.getTracks().forEach(track => track.stop());
      };

      // Start recording
      this.mediaRecorder.start(100); // Collect data every 100ms
      this.recordingStartTime = Date.now();
      this.isRecording = true;
      this.recordingPaused = false;
      this.totalPauseDuration = 0;
      this.recordedNoteEvents = [];
      this.recordedChunks = [];

      // Generate recording name with timestamp
      this.recordingName = `Recording ${new Date().toLocaleString()}`;

      this.emit('recording-start', {});

    } catch (error) {
      const recordingError = new RecordingError(
        `Failed to start recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'START_RECORDING_FAILED'
      );
      this.emit('error', { error: recordingError });
      throw recordingError;
    }
  }

  async stopRecording(): Promise<Recording> {
    if (!this.isRecording || !this.mediaRecorder) {
      throw new RecordingError('No recording in progress', 'NO_RECORDING');
    }

    try {
      return new Promise<Recording>((resolve, reject) => {
        this.mediaRecorder!.onstop = () => {
          try {
            // Create audio blob
            const audioBlob = new Blob(this.recordedChunks, {
              type: this.mediaRecorder!.mimeType || 'audio/webm'
            });

            // Calculate total duration
            const endTime = Date.now();
            const totalDuration = endTime - this.recordingStartTime - this.totalPauseDuration;

            // Create recording object
            const recording: Recording = {
              id: globalThis.crypto?.randomUUID() || `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
              name: this.recordingName,
              duration: totalDuration,
              createdAt: new Date(),
              audioBlob: audioBlob,
              noteEvents: [...this.recordedNoteEvents],
              tempo: this.tempo,
              isLooping: false
            };

            // Clean up
            this.isRecording = false;
            this.mediaRecorder = null;
            this.recordedChunks = [];
            this.recordedNoteEvents = [];

            this.emit('recording-stop', { recording });
            resolve(recording);

          } catch (error) {
            const recordingError = new RecordingError(
              `Failed to create recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
              'CREATE_RECORDING_FAILED'
            );
            this.emit('error', { error: recordingError });
            reject(recordingError);
          }
        };

        this.mediaRecorder!.stop();
      });

    } catch (error) {
      const recordingError = new RecordingError(
        `Failed to stop recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'STOP_RECORDING_FAILED'
      );
      this.emit('error', { error: recordingError });
      throw recordingError;
    }
  }

  async pauseRecording(): Promise<void> {
    if (!this.isRecording || !this.mediaRecorder || this.recordingPaused) {
      throw new RecordingError('No active recording to pause', 'NO_ACTIVE_RECORDING');
    }

    try {
      this.mediaRecorder.pause();
      this.recordingPaused = true;
      this.pauseStartTime = Date.now();
    } catch (error) {
      const recordingError = new RecordingError(
        `Failed to pause recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'PAUSE_RECORDING_FAILED'
      );
      this.emit('error', { error: recordingError });
      throw recordingError;
    }
  }

  async resumeRecording(): Promise<void> {
    if (!this.isRecording || !this.mediaRecorder || !this.recordingPaused) {
      throw new RecordingError('No paused recording to resume', 'NO_PAUSED_RECORDING');
    }

    try {
      this.mediaRecorder.resume();
      this.recordingPaused = false;
      this.totalPauseDuration += Date.now() - this.pauseStartTime;
    } catch (error) {
      const recordingError = new RecordingError(
        `Failed to resume recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'RESUME_RECORDING_FAILED'
      );
      this.emit('error', { error: recordingError });
      throw recordingError;
    }
  }

  async playRecording(recording: Recording): Promise<void> {
    if (!this.audioContext) {
      throw new RecordingError('Audio context not available', 'NO_AUDIO_CONTEXT');
    }

    if (this.isPlaying) {
      await this.stopPlayback();
    }

    try {
      // Convert blob to array buffer
      const arrayBuffer = await recording.audioBlob.arrayBuffer();

      // Decode audio data
      const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

      // Create source node
      this.playbackSource = this.audioContext.createBufferSource();
      this.playbackSource.buffer = audioBuffer;
      this.playbackSource.loop = this.loopEnabled;

      // Connect to destination
      this.playbackSource.connect(this.audioContext.destination);

      // Set up event handlers
      this.playbackSource.onended = () => {
        if (!this.loopEnabled) {
          this.isPlaying = false;
          this.playbackSource = null;
          this.emit('playback-end', {});
        }
      };

      // Start playback
      this.playbackSource.start(0);
      this.playbackStartTime = Date.now();
      this.isPlaying = true;
      this.currentRecording = recording;

      // Set timeout if not looping
      if (!this.loopEnabled) {
        this.playbackTimeout = window.setTimeout(() => {
          this.stopPlayback();
        }, recording.duration);
      }

      this.emit('playback-start', {});

    } catch (error) {
      const recordingError = new RecordingError(
        `Failed to play recording: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'PLAYBACK_FAILED'
      );
      this.emit('error', { error: recordingError });
      throw recordingError;
    }
  }

  async stopPlayback(): Promise<void> {
    if (!this.isPlaying || !this.playbackSource) {
      return;
    }

    try {
      this.playbackSource.stop();
      this.playbackSource.disconnect();
      this.playbackSource = null;
      this.isPlaying = false;
      this.playbackPaused = false;
      this.currentRecording = null;

      if (this.playbackTimeout) {
        clearTimeout(this.playbackTimeout);
        this.playbackTimeout = null;
      }

      this.emit('playback-end', {});

    } catch (error) {
      const recordingError = new RecordingError(
        `Failed to stop playback: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'STOP_PLAYBACK_FAILED'
      );
      this.emit('error', { error: recordingError });
      throw recordingError;
    }
  }

  async pausePlayback(): Promise<void> {
    // Web Audio API doesn't support pause/resume directly
    // This would require implementing custom playback timing
    throw new RecordingError('Playback pause not implemented', 'FEATURE_NOT_IMPLEMENTED');
  }

  async setLooping(enabled: boolean): Promise<void> {
    this.loopEnabled = enabled;

    if (this.playbackSource) {
      this.playbackSource.loop = enabled;
    }
  }

  async exportToWAV(recording: Recording): Promise<Blob> {
    try {
      // If the recording is already in WAV format, return as-is
      if (recording.audioBlob.type.includes('wav')) {
        return recording.audioBlob;
      }

      // Convert to WAV format
      if (!this.audioContext) {
        throw new RecordingError('Audio context not available', 'NO_AUDIO_CONTEXT');
      }

      const arrayBuffer = await recording.audioBlob.arrayBuffer();
      const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

      // Convert AudioBuffer to WAV
      const wavBlob = this.audioBufferToWav(audioBuffer);

      return wavBlob;

    } catch (error) {
      const recordingError = new RecordingError(
        `Failed to export to WAV: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'EXPORT_WAV_FAILED'
      );
      this.emit('error', { error: recordingError });
      throw recordingError;
    }
  }

  // Record note events during recording
  recordNoteEvent(noteEvent: NoteEvent): void {
    if (this.isRecording && !this.recordingPaused) {
      // Adjust timestamp to recording time
      const adjustedEvent: NoteEvent = {
        ...noteEvent,
        startTime: noteEvent.startTime - this.recordingStartTime
      };
      this.recordedNoteEvents.push(adjustedEvent);
    }
  }

  // Set recording parameters
  setRecordingName(name: string): void {
    this.recordingName = name;
  }

  setTempo(tempo: number): void {
    this.tempo = tempo;
  }

  // Event handling
  addEventListener(type: string, handler: (event: RecordingEngineEvent) => void): void {
    if (!this.eventListeners.has(type)) {
      this.eventListeners.set(type, new Set());
    }
    this.eventListeners.get(type)!.add(handler);
  }

  removeEventListener(type: string, handler: (event: RecordingEngineEvent) => void): void {
    const handlers = this.eventListeners.get(type);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  private emit(type: RecordingEngineEvent['type'], data: any): void {
    const handlers = this.eventListeners.get(type);
    if (handlers) {
      const event = { type, ...data } as RecordingEngineEvent;
      handlers.forEach(handler => {
        try {
          handler(event);
        } catch (error) {
          console.error('Error in recording event handler:', error);
        }
      });
    }
  }

  // Convert AudioBuffer to WAV blob
  private audioBufferToWav(audioBuffer: AudioBuffer): Blob {
    const numberOfChannels = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;
    const format = 1; // PCM
    const bitDepth = 16;

    const bytesPerSample = bitDepth / 8;
    const blockAlign = numberOfChannels * bytesPerSample;

    const buffer = audioBuffer.getChannelData(0);
    const length = buffer.length;
    const arrayBuffer = new ArrayBuffer(44 + length * bytesPerSample);
    const view = new DataView(arrayBuffer);

    // WAV header
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + length * bytesPerSample, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true); // fmt chunk size
    view.setUint16(20, format, true);
    view.setUint16(22, numberOfChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitDepth, true);
    writeString(36, 'data');
    view.setUint32(40, length * bytesPerSample, true);

    // Convert float samples to int16
    let offset = 44;
    for (let i = 0; i < length; i++) {
      const sample = Math.max(-1, Math.min(1, buffer[i]));
      view.setInt16(offset, sample * 0x7FFF, true);
      offset += 2;
    }

    return new Blob([arrayBuffer], { type: 'audio/wav' });
  }

  // Status methods
  isRecordingActive(): boolean {
    return this.isRecording;
  }

  isPlaybackActive(): boolean {
    return this.isPlaying;
  }

  getRecordingDuration(): number {
    if (!this.isRecording) return 0;
    return Date.now() - this.recordingStartTime - this.totalPauseDuration;
  }
}

// Factory function
export function createRecordingEngine(audioContext?: AudioContext): MediaRecorderEngine {
  return new MediaRecorderEngine(audioContext);
}

// Default export
export default MediaRecorderEngine;