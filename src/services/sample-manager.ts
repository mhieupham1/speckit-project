export class SampleManagerError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'SampleManagerError';
  }
}

export type SampleManagerEvent =
  | { type: 'sample-loaded'; sampleId: string }
  | { type: 'sample-error'; sampleId: string; error: Error }
  | { type: 'all-samples-loaded' }
  | { type: 'loading-progress'; loaded: number; total: number }
  | { type: 'memory-warning'; usage: number; limit: number };

export interface SampleInfo {
  id: string;
  name: string;
  url: string;
  pitch: number; // MIDI note number
  velocity?: number; // Default velocity if not specified
  buffer?: AudioBuffer;
  size?: number; // Size in bytes
  isLoaded: boolean;
  loadTime?: number;
}

export interface SampleSet {
  id: string;
  name: string;
  samples: SampleInfo[];
  isComplete: boolean;
}

export class AudioSampleManager {
  private audioContext: AudioContext | null = null;
  private samples: Map<string, SampleInfo> = new Map();
  private sampleSets: Map<string, SampleSet> = new Map();
  private eventListeners: Map<string, Set<(event: SampleManagerEvent) => void>> = new Map();
  private memoryLimit: number = 50 * 1024 * 1024; // 50MB default limit
  private currentMemoryUsage: number = 0;
  private loadingQueue: Set<string> = new Set();
  private maxConcurrentLoads: number = 4;

  constructor(audioContext?: AudioContext) {
    this.audioContext = audioContext || null;
    this.setupDefaultSampleSets();
  }

  async initialize(audioContext: AudioContext): Promise<void> {
    this.audioContext = audioContext;
  }

  // Load individual sample
  async loadSample(sampleInfo: Omit<SampleInfo, 'isLoaded' | 'buffer'>): Promise<void> {
    if (!this.audioContext) {
      throw new SampleManagerError('Audio context not available', 'NO_AUDIO_CONTEXT');
    }

    const sampleId = sampleInfo.id;

    if (this.loadingQueue.has(sampleId)) {
      return; // Already loading
    }

    if (this.samples.has(sampleId) && this.samples.get(sampleId)!.isLoaded) {
      return; // Already loaded
    }

    try {
      this.loadingQueue.add(sampleId);

      const sample: SampleInfo = {
        ...sampleInfo,
        isLoaded: false,
        buffer: undefined
      };

      this.samples.set(sampleId, sample);

      const startTime = performance.now();

      // Fetch audio file
      const response = await fetch(sampleInfo.url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const arrayBuffer = await response.arrayBuffer();

      // Check memory limit
      if (this.currentMemoryUsage + arrayBuffer.byteLength > this.memoryLimit) {
        this.emit('memory-warning', {
          usage: this.currentMemoryUsage + arrayBuffer.byteLength,
          limit: this.memoryLimit
        });

        // Try to free some memory
        await this.freeOldSamples();

        // Check again after cleanup
        if (this.currentMemoryUsage + arrayBuffer.byteLength > this.memoryLimit) {
          throw new SampleManagerError(
            `Sample ${sampleId} would exceed memory limit`,
            'MEMORY_LIMIT_EXCEEDED'
          );
        }
      }

      // Decode audio
      const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer.slice(0));

      const loadTime = performance.now() - startTime;

      // Update sample info
      sample.buffer = audioBuffer;
      sample.size = arrayBuffer.byteLength;
      sample.isLoaded = true;
      sample.loadTime = loadTime;

      this.currentMemoryUsage += arrayBuffer.byteLength;
      this.loadingQueue.delete(sampleId);

      this.emit('sample-loaded', { sampleId });

    } catch (error) {
      this.loadingQueue.delete(sampleId);

      const sampleError = new SampleManagerError(
        `Failed to load sample ${sampleId}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SAMPLE_LOAD_FAILED'
      );

      this.emit('sample-error', { sampleId, error: sampleError });
      throw sampleError;
    }
  }

  // Load multiple samples in parallel
  async loadSamples(samples: Omit<SampleInfo, 'isLoaded' | 'buffer'>[]): Promise<void> {
    const chunks = this.chunkArray(samples, this.maxConcurrentLoads);

    for (const chunk of chunks) {
      await Promise.all(
        chunk.map(sample => this.loadSample(sample).catch(error => {
          console.error(`Failed to load sample ${sample.id}:`, error);
          return null; // Continue with other samples
        }))
      );

      // Emit progress
      const loaded = Array.from(this.samples.values()).filter(s => s.isLoaded).length;
      this.emit('loading-progress', { loaded, total: samples.length });
    }
  }

  // Load entire sample set
  async loadSampleSet(setId: string): Promise<void> {
    const sampleSet = this.sampleSets.get(setId);
    if (!sampleSet) {
      throw new SampleManagerError(`Sample set ${setId} not found`, 'SAMPLE_SET_NOT_FOUND');
    }

    try {
      await this.loadSamples(sampleSet.samples);
      sampleSet.isComplete = true;

      this.emit('all-samples-loaded', {});

    } catch (error) {
      throw new SampleManagerError(
        `Failed to load sample set ${setId}: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SAMPLE_SET_LOAD_FAILED'
      );
    }
  }

  // Get sample for playback
  getSample(sampleId: string): AudioBuffer | null {
    const sample = this.samples.get(sampleId);
    return sample?.buffer || null;
  }

  // Get best sample for a given pitch and velocity
  getBestSample(pitch: number, velocity: number = 64): AudioBuffer | null {
    let bestSample: SampleInfo | null = null;
    let bestScore = Infinity;

    for (const sample of this.samples.values()) {
      if (!sample.isLoaded || !sample.buffer) continue;

      // Score based on pitch distance and velocity matching
      const pitchDistance = Math.abs(sample.pitch - pitch);
      const velocityDistance = Math.abs((sample.velocity || 64) - velocity);
      const score = pitchDistance * 2 + velocityDistance * 0.5;

      if (score < bestScore) {
        bestScore = score;
        bestSample = sample;
      }
    }

    return bestSample?.buffer || null;
  }

  // Get multiple samples for multi-sampling
  getMultiSamples(pitch: number, velocity: number = 64, count: number = 3): AudioBuffer[] {
    const samples = Array.from(this.samples.values())
      .filter(sample => sample.isLoaded && sample.buffer)
      .map(sample => ({
        sample,
        score: Math.abs(sample.pitch - pitch) * 2 + Math.abs((sample.velocity || 64) - velocity) * 0.5
      }))
      .sort((a, b) => a.score - b.score)
      .slice(0, count)
      .map(item => item.sample.buffer!);

    return samples;
  }

  // Memory management
  async unloadSample(sampleId: string): Promise<void> {
    const sample = this.samples.get(sampleId);
    if (!sample || !sample.buffer) return;

    this.currentMemoryUsage -= sample.size || 0;
    sample.buffer = undefined;
    sample.isLoaded = false;
  }

  async freeOldSamples(): Promise<void> {
    // Free samples that haven't been used recently
    // This is a simple LRU-style cleanup
    const sortedSamples = Array.from(this.samples.values())
      .filter(sample => sample.isLoaded)
      .sort((a, b) => (a.loadTime || 0) - (b.loadTime || 0));

    // Free oldest 25% of samples
    const toFree = Math.floor(sortedSamples.length * 0.25);
    for (let i = 0; i < toFree; i++) {
      await this.unloadSample(sortedSamples[i].id);
    }
  }

  setMemoryLimit(limitBytes: number): void {
    this.memoryLimit = limitBytes;
  }

  getMemoryUsage(): {
    current: number;
    limit: number;
    percentage: number;
    sampleCount: number;
  } {
    return {
      current: this.currentMemoryUsage,
      limit: this.memoryLimit,
      percentage: (this.currentMemoryUsage / this.memoryLimit) * 100,
      sampleCount: Array.from(this.samples.values()).filter(s => s.isLoaded).length
    };
  }

  // Sample set management
  addSampleSet(sampleSet: SampleSet): void {
    this.sampleSets.set(sampleSet.id, sampleSet);
  }

  getSampleSet(setId: string): SampleSet | null {
    return this.sampleSets.get(setId) || null;
  }

  getSampleSets(): SampleSet[] {
    return Array.from(this.sampleSets.values());
  }

  // Preload common samples based on usage patterns
  async preloadCommonSamples(): Promise<void> {
    const commonPitches = [60, 64, 67, 72]; // C4, E4, G4, C5 - common piano notes

    const commonSamples: Omit<SampleInfo, 'isLoaded' | 'buffer'>[] = commonPitches.map(pitch => ({
      id: `piano-${pitch}`,
      name: `Piano ${this.pitchToNoteName(pitch)}`,
      url: `/samples/piano/piano-${pitch}.mp3`,
      pitch,
      velocity: 64
    }));

    await this.loadSamples(commonSamples);
  }

  // Event handling
  addEventListener(type: string, handler: (event: SampleManagerEvent) => void): void {
    if (!this.eventListeners.has(type)) {
      this.eventListeners.set(type, new Set());
    }
    this.eventListeners.get(type)!.add(handler);
  }

  removeEventListener(type: string, handler: (event: SampleManagerEvent) => void): void {
    const handlers = this.eventListeners.get(type);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  private emit(type: SampleManagerEvent['type'], data: any): void {
    const handlers = this.eventListeners.get(type);
    if (handlers) {
      const event = { type, ...data } as SampleManagerEvent;
      handlers.forEach(handler => {
        try {
          handler(event);
        } catch (error) {
          console.error('Error in sample manager event handler:', error);
        }
      });
    }
  }

  // Utility methods
  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }

  private pitchToNoteName(pitch: number): string {
    const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const octave = Math.floor((pitch - 12) / 12);
    const noteIndex = (pitch - 12) % 12;
    return `${noteNames[noteIndex]}${octave}`;
  }

  private setupDefaultSampleSets(): void {
    // Piano sample set
    const pianoSamples: SampleInfo[] = [];
    for (let pitch = 21; pitch <= 108; pitch += 3) { // Every 3rd note
      pianoSamples.push({
        id: `piano-${pitch}`,
        name: `Piano ${this.pitchToNoteName(pitch)}`,
        url: `/samples/piano/piano-${pitch}.mp3`,
        pitch,
        velocity: 64,
        isLoaded: false
      });
    }

    this.addSampleSet({
      id: 'piano',
      name: 'Piano',
      samples: pianoSamples,
      isComplete: false
    });

    // Electric piano sample set
    const epSamples: SampleInfo[] = [];
    for (let pitch = 36; pitch <= 84; pitch += 6) { // Every 6th note
      epSamples.push({
        id: `ep-${pitch}`,
        name: `Electric Piano ${this.pitchToNoteName(pitch)}`,
        url: `/samples/electric-piano/ep-${pitch}.mp3`,
        pitch,
        velocity: 64,
        isLoaded: false
      });
    }

    this.addSampleSet({
      id: 'electric-piano',
      name: 'Electric Piano',
      samples: epSamples,
      isComplete: false
    });
  }

  // Performance monitoring
  getPerformanceMetrics(): {
    samplesLoaded: number;
    totalSamples: number;
    memoryUsage: number;
    memoryLimit: number;
    loadingQueue: number;
    sampleSets: number;
  } {
    return {
      samplesLoaded: Array.from(this.samples.values()).filter(s => s.isLoaded).length,
      totalSamples: this.samples.size,
      memoryUsage: this.currentMemoryUsage,
      memoryLimit: this.memoryLimit,
      loadingQueue: this.loadingQueue.size,
      sampleSets: this.sampleSets.size
    };
  }

  // Cleanup
  destroy(): void {
    this.samples.clear();
    this.sampleSets.clear();
    this.eventListeners.clear();
    this.loadingQueue.clear();
    this.currentMemoryUsage = 0;
  }
}

// Factory function
export function createSampleManager(audioContext?: AudioContext): AudioSampleManager {
  return new AudioSampleManager(audioContext);
}

// Default export
export default AudioSampleManager;