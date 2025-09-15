interface MetronomeEngine {
  start(tempo: number): Promise<void>;
  stop(): Promise<void>;
  setTempo(tempo: number): Promise<void>;
  getTempo(): number;
  setVolume(volume: number): Promise<void>;
  setSound(soundType: 'click' | 'beep' | 'wood'): Promise<void>;
}

export class MetronomeError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'MetronomeError';
  }
}

export type MetronomeEvent =
  | { type: 'tick'; beat: number; isDownbeat: boolean }
  | { type: 'tempo-change'; tempo: number }
  | { type: 'start' }
  | { type: 'stop' }
  | { type: 'error'; error: Error };

export class WebMetronomeEngine implements MetronomeEngine {
  private audioContext: AudioContext | null = null;
  private isRunning: boolean = false;
  private tempo: number = 120; // BPM
  private volume: number = 0.5;
  private soundType: 'click' | 'beep' | 'wood' = 'click';
  private nextTickTime: number = 0;
  private currentBeat: number = 0;
  private beatsPerMeasure: number = 4;
  private schedulerTimer: number | null = null;
  private lookAhead: number = 25; // 25ms lookahead
  private scheduleAheadTime: number = 0.1; // 100ms scheduling window
  private eventListeners: Map<string, Set<(event: MetronomeEvent) => void>> = new Map();

  // Oscillator pools for different sounds
  private clickBuffer: AudioBuffer | null = null;
  private beepBuffer: AudioBuffer | null = null;
  private woodBuffer: AudioBuffer | null = null;

  constructor(audioContext?: AudioContext) {
    this.audioContext = audioContext || null;
  }

  async initialize(audioContext: AudioContext): Promise<void> {
    this.audioContext = audioContext;
    await this.createSoundBuffers();
  }

  async start(tempo: number): Promise<void> {
    if (!this.audioContext) {
      throw new MetronomeError('Audio context not available', 'NO_AUDIO_CONTEXT');
    }

    if (this.isRunning) {
      await this.stop();
    }

    try {
      this.tempo = this.validateTempo(tempo);
      this.isRunning = true;
      this.currentBeat = 0;

      // Set the next tick time to start immediately
      this.nextTickTime = this.audioContext.currentTime;

      // Start the scheduling loop
      this.startScheduler();

      this.emit('start', {});

    } catch (error) {
      const metronomeError = new MetronomeError(
        `Failed to start metronome: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'START_FAILED'
      );
      this.emit('error', { error: metronomeError });
      throw metronomeError;
    }
  }

  async stop(): Promise<void> {
    try {
      this.isRunning = false;
      this.currentBeat = 0;

      if (this.schedulerTimer) {
        clearInterval(this.schedulerTimer);
        this.schedulerTimer = null;
      }

      this.emit('stop', {});

    } catch (error) {
      const metronomeError = new MetronomeError(
        `Failed to stop metronome: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'STOP_FAILED'
      );
      this.emit('error', { error: metronomeError });
      throw metronomeError;
    }
  }

  async setTempo(tempo: number): Promise<void> {
    try {
      const newTempo = this.validateTempo(tempo);
      this.tempo = newTempo;

      this.emit('tempo-change', { tempo: newTempo });

    } catch (error) {
      const metronomeError = new MetronomeError(
        `Failed to set tempo: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SET_TEMPO_FAILED'
      );
      this.emit('error', { error: metronomeError });
      throw metronomeError;
    }
  }

  getTempo(): number {
    return this.tempo;
  }

  async setVolume(volume: number): Promise<void> {
    if (volume < 0 || volume > 1) {
      throw new MetronomeError(`Invalid volume: ${volume}. Must be between 0-1`, 'INVALID_VOLUME');
    }

    this.volume = volume;
  }

  async setSound(soundType: 'click' | 'beep' | 'wood'): Promise<void> {
    if (!['click', 'beep', 'wood'].includes(soundType)) {
      throw new MetronomeError(`Invalid sound type: ${soundType}`, 'INVALID_SOUND_TYPE');
    }

    this.soundType = soundType;
  }

  // Advanced metronome features
  setBeatsPerMeasure(beats: number): void {
    if (beats < 1 || beats > 16) {
      throw new MetronomeError(`Invalid beats per measure: ${beats}. Must be between 1-16`, 'INVALID_BEATS');
    }
    this.beatsPerMeasure = beats;
  }

  getBeatsPerMeasure(): number {
    return this.beatsPerMeasure;
  }

  getCurrentBeat(): number {
    return this.currentBeat;
  }

  isActive(): boolean {
    return this.isRunning;
  }

  // Tap tempo functionality
  private tapTimes: number[] = [];

  tap(): void {
    const now = Date.now();
    this.tapTimes.push(now);

    // Keep only the last 8 taps for better accuracy
    if (this.tapTimes.length > 8) {
      this.tapTimes.shift();
    }

    if (this.tapTimes.length >= 2) {
      const intervals = [];
      for (let i = 1; i < this.tapTimes.length; i++) {
        intervals.push(this.tapTimes[i] - this.tapTimes[i - 1]);
      }

      // Calculate average interval
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;

      // Convert to BPM
      const newTempo = Math.round(60000 / avgInterval);

      // Validate and set new tempo
      if (newTempo >= 60 && newTempo <= 200) {
        this.setTempo(newTempo);
      }
    }
  }

  clearTapTempo(): void {
    this.tapTimes = [];
  }

  // Event handling
  addEventListener(type: string, handler: (event: MetronomeEvent) => void): void {
    if (!this.eventListeners.has(type)) {
      this.eventListeners.set(type, new Set());
    }
    this.eventListeners.get(type)!.add(handler);
  }

  removeEventListener(type: string, handler: (event: MetronomeEvent) => void): void {
    const handlers = this.eventListeners.get(type);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  private emit(type: MetronomeEvent['type'], data: any): void {
    const handlers = this.eventListeners.get(type);
    if (handlers) {
      const event = { type, ...data } as MetronomeEvent;
      handlers.forEach(handler => {
        try {
          handler(event);
        } catch (error) {
          console.error('Error in metronome event handler:', error);
        }
      });
    }
  }

  // Private methods
  private validateTempo(tempo: number): number {
    if (tempo < 60 || tempo > 200) {
      throw new MetronomeError(`Invalid tempo: ${tempo}. Must be between 60-200 BPM`, 'INVALID_TEMPO');
    }
    return Math.round(tempo);
  }

  private startScheduler(): void {
    // Use a high-precision timer for scheduling
    this.schedulerTimer = window.setInterval(() => {
      this.schedule();
    }, this.lookAhead);
  }

  private schedule(): void {
    if (!this.audioContext || !this.isRunning) return;

    // Schedule all ticks that fall within the lookahead window
    while (this.nextTickTime < this.audioContext.currentTime + this.scheduleAheadTime) {
      this.scheduleTick(this.nextTickTime);
      this.nextTick();
    }
  }

  private scheduleTick(time: number): void {
    if (!this.audioContext) return;

    try {
      const isDownbeat = this.currentBeat === 0;

      // Create and play the appropriate sound
      this.playTickSound(time, isDownbeat);

      // Emit tick event
      this.emit('tick', {
        beat: this.currentBeat + 1, // 1-indexed for display
        isDownbeat
      });

    } catch (error) {
      console.error('Error scheduling tick:', error);
    }
  }

  private playTickSound(time: number, isDownbeat: boolean): void {
    if (!this.audioContext) return;

    let buffer: AudioBuffer | null = null;

    switch (this.soundType) {
      case 'click':
        buffer = this.clickBuffer;
        break;
      case 'beep':
        buffer = this.beepBuffer;
        break;
      case 'wood':
        buffer = this.woodBuffer;
        break;
    }

    if (buffer) {
      // Use pre-generated audio buffer
      const source = this.audioContext.createBufferSource();
      const gainNode = this.audioContext.createGain();

      source.buffer = buffer;

      // Make downbeats slightly louder
      const volume = this.volume * (isDownbeat ? 1.2 : 1.0);
      gainNode.gain.setValueAtTime(Math.min(volume, 1.0), time);

      source.connect(gainNode);
      gainNode.connect(this.audioContext.destination);

      source.start(time);
    } else {
      // Fallback to oscillator-based sound
      this.playOscillatorTick(time, isDownbeat);
    }
  }

  private playOscillatorTick(time: number, isDownbeat: boolean): void {
    if (!this.audioContext) return;

    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    // Different frequencies for different sounds and downbeats
    let frequency = 800;
    switch (this.soundType) {
      case 'click':
        frequency = isDownbeat ? 1000 : 800;
        break;
      case 'beep':
        frequency = isDownbeat ? 880 : 660;
        break;
      case 'wood':
        frequency = isDownbeat ? 300 : 200;
        break;
    }

    oscillator.frequency.setValueAtTime(frequency, time);
    oscillator.type = this.soundType === 'wood' ? 'square' : 'sine';

    // Short envelope for percussive sound
    const volume = this.volume * (isDownbeat ? 1.2 : 1.0);
    gainNode.gain.setValueAtTime(0, time);
    gainNode.gain.linearRampToValueAtTime(Math.min(volume, 1.0), time + 0.001);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.1);

    oscillator.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    oscillator.start(time);
    oscillator.stop(time + 0.1);
  }

  private nextTick(): void {
    // Calculate time for next tick
    const secondsPerBeat = 60.0 / this.tempo;
    this.nextTickTime += secondsPerBeat;

    // Advance beat counter
    this.currentBeat = (this.currentBeat + 1) % this.beatsPerMeasure;
  }

  private async createSoundBuffers(): Promise<void> {
    if (!this.audioContext) return;

    try {
      // Create click sound buffer
      this.clickBuffer = this.createClickBuffer();

      // Create beep sound buffer
      this.beepBuffer = this.createBeepBuffer();

      // Create wood sound buffer
      this.woodBuffer = this.createWoodBuffer();

    } catch (error) {
      console.warn('Failed to create sound buffers, will use oscillator fallback:', error);
    }
  }

  private createClickBuffer(): AudioBuffer {
    if (!this.audioContext) throw new Error('No audio context');

    const sampleRate = this.audioContext.sampleRate;
    const duration = 0.1; // 100ms
    const buffer = this.audioContext.createBuffer(1, sampleRate * duration, sampleRate);
    const data = buffer.getChannelData(0);

    // Generate click sound with noise burst
    for (let i = 0; i < buffer.length; i++) {
      const t = i / sampleRate;
      const envelope = Math.exp(-t * 50); // Exponential decay
      data[i] = (Math.random() * 2 - 1) * envelope * 0.3;
    }

    return buffer;
  }

  private createBeepBuffer(): AudioBuffer {
    if (!this.audioContext) throw new Error('No audio context');

    const sampleRate = this.audioContext.sampleRate;
    const duration = 0.1;
    const buffer = this.audioContext.createBuffer(1, sampleRate * duration, sampleRate);
    const data = buffer.getChannelData(0);

    // Generate sine wave beep
    for (let i = 0; i < buffer.length; i++) {
      const t = i / sampleRate;
      const envelope = Math.exp(-t * 30);
      data[i] = Math.sin(2 * Math.PI * 800 * t) * envelope * 0.3;
    }

    return buffer;
  }

  private createWoodBuffer(): AudioBuffer {
    if (!this.audioContext) throw new Error('No audio context');

    const sampleRate = this.audioContext.sampleRate;
    const duration = 0.15;
    const buffer = this.audioContext.createBuffer(1, sampleRate * duration, sampleRate);
    const data = buffer.getChannelData(0);

    // Generate wood block sound with filtered noise
    for (let i = 0; i < buffer.length; i++) {
      const t = i / sampleRate;
      const envelope = Math.exp(-t * 20);
      const noise = (Math.random() * 2 - 1);
      // Simple low-pass filter simulation
      const filtered = noise * (1 - Math.abs(noise) * 0.5);
      data[i] = filtered * envelope * 0.4;
    }

    return buffer;
  }

  // Performance monitoring
  getPerformanceMetrics(): {
    isRunning: boolean;
    tempo: number;
    currentBeat: number;
    nextTickTime: number;
    lookAhead: number;
  } {
    return {
      isRunning: this.isRunning,
      tempo: this.tempo,
      currentBeat: this.currentBeat,
      nextTickTime: this.nextTickTime,
      lookAhead: this.lookAhead
    };
  }
}

// Factory function
export function createMetronomeEngine(audioContext?: AudioContext): WebMetronomeEngine {
  return new WebMetronomeEngine(audioContext);
}

// Default export
export default WebMetronomeEngine;