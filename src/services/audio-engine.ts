interface AudioEngine {
  playNote(pitch: number, velocity: number): Promise<void>;
  stopNote(pitch: number): Promise<void>;
  stopAllNotes(): Promise<void>;
  setVolume(volume: number): Promise<void>;
  getVolume(): number;
  initialize(): Promise<void>;
  destroy(): Promise<void>;
  getLatency(): number;
}

export class AudioEngineError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'AudioEngineError';
  }
}

export type AudioEngineEvent =
  | { type: 'note-start'; pitch: number; velocity: number }
  | { type: 'note-end'; pitch: number }
  | { type: 'latency-change'; latency: number }
  | { type: 'error'; error: Error };

export class WebAudioEngine implements AudioEngine {
  private audioContext: AudioContext | null = null;
  private masterVolume: GainNode | null = null;
  private activeNotes: Map<number, { oscillator: OscillatorNode; gainNode: GainNode }> = new Map();
  private volume: number = 0.7;
  private eventListeners: Map<string, Set<(event: AudioEngineEvent) => void>> = new Map();
  private latencyBuffer: number = 0;
  private isInitialized: boolean = false;

  async initialize(): Promise<void> {
    try {
      if (this.audioContext && this.audioContext.state !== 'closed') {
        await this.audioContext.close();
      }

      // Create new audio context with low latency settings
      this.audioContext = new AudioContext({
        latencyHint: 'interactive',
        sampleRate: 44100
      });

      // Create master volume control
      this.masterVolume = this.audioContext.createGain();
      this.masterVolume.gain.value = this.volume;
      this.masterVolume.connect(this.audioContext.destination);

      // Resume context if suspended (required for user gesture compliance)
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      // Calculate latency buffer
      this.calculateLatency();

      this.isInitialized = true;

      // Emit latency change event
      this.emit('latency-change', { latency: this.getLatency() });

    } catch (error) {
      const audioError = new AudioEngineError(
        `Failed to initialize audio engine: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'INIT_FAILED'
      );
      this.emit('error', { error: audioError });
      throw audioError;
    }
  }

  async destroy(): Promise<void> {
    try {
      // Stop all active notes
      await this.stopAllNotes();

      // Close audio context
      if (this.audioContext) {
        await this.audioContext.close();
        this.audioContext = null;
      }

      // Clear references
      this.masterVolume = null;
      this.activeNotes.clear();
      this.eventListeners.clear();
      this.isInitialized = false;

    } catch (error) {
      const audioError = new AudioEngineError(
        `Failed to destroy audio engine: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'DESTROY_FAILED'
      );
      this.emit('error', { error: audioError });
      throw audioError;
    }
  }

  async playNote(pitch: number, velocity: number): Promise<void> {
    if (!this.audioContext || !this.masterVolume || !this.isInitialized) {
      throw new AudioEngineError('Audio engine not initialized', 'NOT_INITIALIZED');
    }

    if (pitch < 21 || pitch > 108) {
      throw new AudioEngineError(`Invalid pitch: ${pitch}. Must be between 21-108`, 'INVALID_PITCH');
    }

    if (velocity < 0 || velocity > 127) {
      throw new AudioEngineError(`Invalid velocity: ${velocity}. Must be between 0-127`, 'INVALID_VELOCITY');
    }

    try {
      // Stop existing note if playing
      if (this.activeNotes.has(pitch)) {
        await this.stopNote(pitch);
      }

      const currentTime = this.audioContext.currentTime + this.latencyBuffer / 1000;

      // Convert MIDI note to frequency: f = 440 * 2^((n-69)/12)
      const frequency = 440 * Math.pow(2, (pitch - 69) / 12);

      // Convert MIDI velocity to gain (exponential curve for more natural response)
      const gain = Math.pow(velocity / 127, 2) * this.volume;

      // Create oscillator
      const oscillator = this.audioContext.createOscillator();
      oscillator.type = 'sawtooth'; // Piano-like waveform
      oscillator.frequency.setValueAtTime(frequency, currentTime);

      // Create envelope (ADSR approximation)
      const gainNode = this.audioContext.createGain();
      gainNode.gain.setValueAtTime(0, currentTime);

      // Attack
      gainNode.gain.linearRampToValueAtTime(gain, currentTime + 0.01);

      // Decay
      gainNode.gain.exponentialRampToValueAtTime(gain * 0.8, currentTime + 0.1);

      // Connect nodes
      oscillator.connect(gainNode);
      gainNode.connect(this.masterVolume);

      // Start oscillator
      oscillator.start(currentTime);

      // Store active note
      this.activeNotes.set(pitch, { oscillator, gainNode });

      // Emit note start event
      this.emit('note-start', { pitch, velocity });

    } catch (error) {
      const audioError = new AudioEngineError(
        `Failed to play note ${pitch}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'PLAY_NOTE_FAILED'
      );
      this.emit('error', { error: audioError });
      throw audioError;
    }
  }

  async stopNote(pitch: number): Promise<void> {
    if (!this.audioContext || !this.isInitialized) {
      throw new AudioEngineError('Audio engine not initialized', 'NOT_INITIALIZED');
    }

    const activeNote = this.activeNotes.get(pitch);
    if (!activeNote) {
      return; // Note not playing
    }

    try {
      const currentTime = this.audioContext.currentTime + this.latencyBuffer / 1000;
      const { oscillator, gainNode } = activeNote;

      // Release envelope
      gainNode.gain.cancelScheduledValues(currentTime);
      gainNode.gain.setValueAtTime(gainNode.gain.value, currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.001, currentTime + 0.3);

      // Stop oscillator after release
      oscillator.stop(currentTime + 0.3);

      // Clean up
      this.activeNotes.delete(pitch);

      // Emit note end event
      this.emit('note-end', { pitch });

    } catch (error) {
      const audioError = new AudioEngineError(
        `Failed to stop note ${pitch}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'STOP_NOTE_FAILED'
      );
      this.emit('error', { error: audioError });
      throw audioError;
    }
  }

  async stopAllNotes(): Promise<void> {
    if (!this.isInitialized) {
      throw new AudioEngineError('Audio engine not initialized', 'NOT_INITIALIZED');
    }

    try {
      const pitches = Array.from(this.activeNotes.keys());
      await Promise.all(pitches.map(pitch => this.stopNote(pitch)));
    } catch (error) {
      const audioError = new AudioEngineError(
        `Failed to stop all notes: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'STOP_ALL_FAILED'
      );
      this.emit('error', { error: audioError });
      throw audioError;
    }
  }

  async setVolume(volume: number): Promise<void> {
    if (volume < 0 || volume > 1) {
      throw new AudioEngineError(`Invalid volume: ${volume}. Must be between 0-1`, 'INVALID_VOLUME');
    }

    this.volume = volume;

    if (this.masterVolume && this.audioContext) {
      const currentTime = this.audioContext.currentTime;
      this.masterVolume.gain.setValueAtTime(volume, currentTime);
    }
  }

  getVolume(): number {
    return this.volume;
  }

  getLatency(): number {
    if (!this.audioContext) {
      return 0;
    }

    // Calculate total latency: buffer size + output latency
    const bufferLatency = (this.audioContext.baseLatency || 0) * 1000;
    const outputLatency = (this.audioContext.outputLatency || 0) * 1000;

    return Math.round(bufferLatency + outputLatency + this.latencyBuffer);
  }

  // Event handling
  addEventListener(type: string, handler: (event: AudioEngineEvent) => void): void {
    if (!this.eventListeners.has(type)) {
      this.eventListeners.set(type, new Set());
    }
    this.eventListeners.get(type)!.add(handler);
  }

  removeEventListener(type: string, handler: (event: AudioEngineEvent) => void): void {
    const handlers = this.eventListeners.get(type);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  private emit(type: AudioEngineEvent['type'], data: any): void {
    const handlers = this.eventListeners.get(type);
    if (handlers) {
      const event = { type, ...data } as AudioEngineEvent;
      handlers.forEach(handler => {
        try {
          handler(event);
        } catch (error) {
          console.error('Error in audio event handler:', error);
        }
      });
    }
  }

  private calculateLatency(): void {
    if (!this.audioContext) return;

    // Estimate additional latency buffer for consistent timing
    // This helps achieve <100ms target latency
    const sampleRate = this.audioContext.sampleRate;
    const bufferSize = 256; // Typical buffer size for low latency

    this.latencyBuffer = (bufferSize / sampleRate) * 1000; // Convert to milliseconds
  }

  // Utility method for user gesture activation
  async resumeContext(): Promise<void> {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
  }

  // Health check method
  isReady(): boolean {
    return this.isInitialized &&
           this.audioContext !== null &&
           this.audioContext.state === 'running' &&
           this.masterVolume !== null;
  }

  // Performance monitoring
  getPerformanceMetrics(): {
    latency: number;
    activeNotes: number;
    contextState: AudioContextState;
    sampleRate: number;
  } {
    return {
      latency: this.getLatency(),
      activeNotes: this.activeNotes.size,
      contextState: this.audioContext?.state || 'closed',
      sampleRate: this.audioContext?.sampleRate || 0
    };
  }
}

// Factory function
export function createAudioEngine(): WebAudioEngine {
  return new WebAudioEngine();
}

// Default export
export default WebAudioEngine;