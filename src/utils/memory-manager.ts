/**
 * Memory management for audio samples and buffers
 * Optimizes memory usage for audio-heavy piano application
 */

export interface MemoryStats {
  usedBytes: number;
  totalBytes: number;
  utilization: number;
  fragmentationRatio: number;
  gcCount: number;
  lastGcTime: number;
}

export interface AudioSampleInfo {
  id: string;
  buffer: AudioBuffer;
  size: number;
  lastUsed: number;
  useCount: number;
  priority: 'critical' | 'high' | 'normal' | 'low';
  preloaded: boolean;
}

export interface MemoryPoolOptions {
  maxMemoryMB: number;
  maxSamples: number;
  gcThresholdMB: number;
  gcIntervalMs: number;
  preloadCriticalSamples: boolean;
  enableMemoryPressureDetection: boolean;
}

/**
 * Advanced memory manager for audio samples with intelligent caching,
 * garbage collection, and memory pressure handling
 */
export class AudioMemoryManager {
  private samples = new Map<string, AudioSampleInfo>();
  private memoryPool: ArrayBuffer[] = [];
  private usedMemory = 0;
  private gcCount = 0;
  private lastGcTime = 0;
  private gcTimer: number | null = null;
  private memoryPressureListeners = new Set<(pressure: number) => void>();

  private readonly options: MemoryPoolOptions;

  constructor(options: Partial<MemoryPoolOptions> = {}) {
    this.options = {
      maxMemoryMB: 128,
      maxSamples: 200,
      gcThresholdMB: 96,
      gcIntervalMs: 30000,
      preloadCriticalSamples: true,
      enableMemoryPressureDetection: true,
      ...options
    };

    this.startGarbageCollectionTimer();
    this.setupMemoryPressureDetection();
  }

  /**
   * Store audio sample with memory management
   */
  storeSample(
    id: string,
    buffer: AudioBuffer,
    priority: AudioSampleInfo['priority'] = 'normal'
  ): boolean {
    const size = this.calculateBufferSize(buffer);

    // Check if we have enough memory
    if (!this.canAllocate(size)) {
      this.performGarbageCollection();

      if (!this.canAllocate(size)) {
        console.warn(`Cannot store sample ${id}: insufficient memory`);
        return false;
      }
    }

    // Remove existing sample if present
    if (this.samples.has(id)) {
      this.removeSample(id);
    }

    const sampleInfo: AudioSampleInfo = {
      id,
      buffer,
      size,
      lastUsed: performance.now(),
      useCount: 0,
      priority,
      preloaded: priority === 'critical'
    };

    this.samples.set(id, sampleInfo);
    this.usedMemory += size;

    return true;
  }

  /**
   * Retrieve audio sample and update usage stats
   */
  getSample(id: string): AudioBuffer | null {
    const sample = this.samples.get(id);
    if (!sample) {
      return null;
    }

    // Update usage statistics
    sample.lastUsed = performance.now();
    sample.useCount++;

    return sample.buffer;
  }

  /**
   * Remove specific sample from memory
   */
  removeSample(id: string): boolean {
    const sample = this.samples.get(id);
    if (!sample) {
      return false;
    }

    this.usedMemory -= sample.size;
    this.samples.delete(id);

    return true;
  }

  /**
   * Preload critical samples for optimal performance
   */
  async preloadCriticalSamples(samplePaths: Array<{ id: string; url: string; priority?: AudioSampleInfo['priority'] }>): Promise<void> {
    if (!this.options.preloadCriticalSamples) {
      return;
    }

    const audioContext = new AudioContext();
    const loadPromises = samplePaths.map(async ({ id, url, priority = 'critical' }) => {
      try {
        const response = await fetch(url);
        const arrayBuffer = await response.arrayBuffer();
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

        this.storeSample(id, audioBuffer, priority);
      } catch (error) {
        console.warn(`Failed to preload sample ${id}:`, error);
      }
    });

    await Promise.all(loadPromises);
    audioContext.close();
  }

  /**
   * Smart garbage collection based on usage patterns and priority
   */
  performGarbageCollection(): void {
    const now = performance.now();
    const candidates = Array.from(this.samples.values())
      .filter(sample => sample.priority !== 'critical')
      .sort((a, b) => {
        // Sort by priority first, then by usage score
        const priorityScore = this.getPriorityScore(a) - this.getPriorityScore(b);
        if (priorityScore !== 0) return priorityScore;

        return this.calculateUsageScore(a, now) - this.calculateUsageScore(b, now);
      });

    const targetReduction = this.usedMemory - (this.options.maxMemoryMB * 1024 * 1024 * 0.8);
    let freedMemory = 0;

    for (const candidate of candidates) {
      if (freedMemory >= targetReduction) break;

      this.removeSample(candidate.id);
      freedMemory += candidate.size;
    }

    this.gcCount++;
    this.lastGcTime = now;

    // Notify listeners about memory cleanup
    this.notifyMemoryPressureListeners(this.getMemoryPressure());
  }

  /**
   * Get current memory statistics
   */
  getMemoryStats(): MemoryStats {
    const maxMemory = this.options.maxMemoryMB * 1024 * 1024;

    return {
      usedBytes: this.usedMemory,
      totalBytes: maxMemory,
      utilization: this.usedMemory / maxMemory,
      fragmentationRatio: this.calculateFragmentationRatio(),
      gcCount: this.gcCount,
      lastGcTime: this.lastGcTime
    };
  }

  /**
   * Get detailed sample information for debugging
   */
  getSampleInfo(): AudioSampleInfo[] {
    return Array.from(this.samples.values());
  }

  /**
   * Clear all samples from memory
   */
  clearAll(): void {
    this.samples.clear();
    this.usedMemory = 0;
    this.memoryPool = [];
  }

  /**
   * Optimize memory layout by defragmenting
   */
  defragment(): void {
    // Create new optimized memory layout
    const sortedSamples = Array.from(this.samples.values())
      .sort((a, b) => b.useCount - a.useCount);

    // Clear and rebuild with optimal layout
    this.samples.clear();
    this.usedMemory = 0;

    for (const sample of sortedSamples) {
      this.storeSample(sample.id, sample.buffer, sample.priority);
    }
  }

  /**
   * Add listener for memory pressure events
   */
  onMemoryPressure(listener: (pressure: number) => void): () => void {
    this.memoryPressureListeners.add(listener);
    return () => this.memoryPressureListeners.delete(listener);
  }

  /**
   * Destroy memory manager and cleanup resources
   */
  destroy(): void {
    if (this.gcTimer) {
      clearInterval(this.gcTimer);
      this.gcTimer = null;
    }

    this.clearAll();
    this.memoryPressureListeners.clear();
  }

  // Private helper methods

  private calculateBufferSize(buffer: AudioBuffer): number {
    return buffer.length * buffer.numberOfChannels * 4; // 32-bit float
  }

  private canAllocate(size: number): boolean {
    const maxMemory = this.options.maxMemoryMB * 1024 * 1024;
    return (this.usedMemory + size) <= maxMemory && this.samples.size < this.options.maxSamples;
  }

  private getPriorityScore(sample: AudioSampleInfo): number {
    const scores = { critical: 0, high: 1, normal: 2, low: 3 };
    return scores[sample.priority];
  }

  private calculateUsageScore(sample: AudioSampleInfo, now: number): number {
    const timeSinceLastUse = now - sample.lastUsed;
    const ageWeight = Math.min(timeSinceLastUse / (1000 * 60 * 5), 1); // 5 minutes max
    const usageWeight = 1 / Math.max(sample.useCount, 1);

    return ageWeight + usageWeight;
  }

  private calculateFragmentationRatio(): number {
    if (this.samples.size === 0) return 0;

    const sizes = Array.from(this.samples.values()).map(s => s.size);
    const avgSize = sizes.reduce((sum, size) => sum + size, 0) / sizes.length;
    const variance = sizes.reduce((sum, size) => sum + Math.pow(size - avgSize, 2), 0) / sizes.length;

    return Math.sqrt(variance) / avgSize;
  }

  private getMemoryPressure(): number {
    const maxMemory = this.options.maxMemoryMB * 1024 * 1024;
    return this.usedMemory / maxMemory;
  }

  private startGarbageCollectionTimer(): void {
    this.gcTimer = setInterval(() => {
      const pressure = this.getMemoryPressure();
      const threshold = this.options.gcThresholdMB / this.options.maxMemoryMB;

      if (pressure > threshold) {
        this.performGarbageCollection();
      }
    }, this.options.gcIntervalMs);
  }

  private setupMemoryPressureDetection(): void {
    if (!this.options.enableMemoryPressureDetection || typeof navigator === 'undefined') {
      return;
    }

    // Monitor browser memory API if available
    if ('memory' in performance) {
      const memoryInfo = (performance as any).memory;

      setInterval(() => {
        if (memoryInfo.usedJSHeapSize / memoryInfo.totalJSHeapSize > 0.85) {
          this.performGarbageCollection();
        }
      }, 10000);
    }

    // Listen for memory pressure events
    if ('onmemory' in window) {
      (window as any).addEventListener('memory', () => {
        this.performGarbageCollection();
      });
    }
  }

  private notifyMemoryPressureListeners(pressure: number): void {
    for (const listener of this.memoryPressureListeners) {
      try {
        listener(pressure);
      } catch (error) {
        console.error('Error in memory pressure listener:', error);
      }
    }
  }
}

/**
 * Memory-efficient audio buffer pool for reusing buffers
 */
export class AudioBufferPool {
  private availableBuffers = new Map<string, AudioBuffer[]>();
  private maxBuffersPerSize = 5;

  /**
   * Get or create audio buffer of specified size
   */
  getBuffer(length: number, numberOfChannels: number, sampleRate: number): AudioBuffer {
    const key = `${length}_${numberOfChannels}_${sampleRate}`;
    const buffers = this.availableBuffers.get(key) || [];

    if (buffers.length > 0) {
      return buffers.pop()!;
    }

    // Create new buffer if none available
    const audioContext = new AudioContext();
    return audioContext.createBuffer(numberOfChannels, length, sampleRate);
  }

  /**
   * Return buffer to pool for reuse
   */
  returnBuffer(buffer: AudioBuffer): void {
    const key = `${buffer.length}_${buffer.numberOfChannels}_${buffer.sampleRate}`;
    const buffers = this.availableBuffers.get(key) || [];

    if (buffers.length < this.maxBuffersPerSize) {
      // Clear buffer data for security
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        buffer.getChannelData(channel).fill(0);
      }

      buffers.push(buffer);
      this.availableBuffers.set(key, buffers);
    }
  }

  /**
   * Clear all pooled buffers
   */
  clear(): void {
    this.availableBuffers.clear();
  }
}

// Global instances for easy access
export const audioMemoryManager = new AudioMemoryManager();
export const audioBufferPool = new AudioBufferPool();

// Cleanup on page unload
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    audioMemoryManager.destroy();
    audioBufferPool.clear();
  });
}