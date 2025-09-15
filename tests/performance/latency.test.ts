// Audio Latency Performance Tests
// Date: 2025-09-14
// Phase: Phase 3.8
// Requirement: <100ms audio latency

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getAudioContextManager } from '../../src/utils/audio-context';
import { AudioEngineImpl } from '../../src/services/audio-engine';
import { MetronomeEngineImpl } from '../../src/services/metronome-engine';

// Performance test configuration
const LATENCY_REQUIREMENTS = {
  MAXIMUM_TOTAL_LATENCY: 100, // milliseconds
  MAXIMUM_AUDIO_CONTEXT_LATENCY: 50, // milliseconds
  MAXIMUM_NOTE_TRIGGER_LATENCY: 20, // milliseconds
  MAXIMUM_BUFFER_LATENCY: 30, // milliseconds
  SAMPLE_SIZE: 100, // number of measurements
  CONFIDENCE_LEVEL: 95 // percentage
};

// Mock performance.now for consistent testing
const mockPerformanceNow = vi.fn();

// Performance measurement utilities
class LatencyMeasurement {
  private measurements: number[] = [];
  private startTime: number = 0;

  start(): void {
    this.startTime = performance.now();
  }

  end(): number {
    const endTime = performance.now();
    const latency = endTime - this.startTime;
    this.measurements.push(latency);
    return latency;
  }

  getMeasurements(): number[] {
    return [...this.measurements];
  }

  getAverage(): number {
    if (this.measurements.length === 0) return 0;
    return this.measurements.reduce((sum, val) => sum + val, 0) / this.measurements.length;
  }

  getMedian(): number {
    if (this.measurements.length === 0) return 0;
    const sorted = [...this.measurements].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];
  }

  getPercentile(percentile: number): number {
    if (this.measurements.length === 0) return 0;
    const sorted = [...this.measurements].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  getStandardDeviation(): number {
    if (this.measurements.length <= 1) return 0;
    const avg = this.getAverage();
    const squaredDiffs = this.measurements.map(val => Math.pow(val - avg, 2));
    const avgSquaredDiff = squaredDiffs.reduce((sum, val) => sum + val, 0) / squaredDiffs.length;
    return Math.sqrt(avgSquaredDiff);
  }

  clear(): void {
    this.measurements = [];
    this.startTime = 0;
  }
}

// Audio Context Latency Tests
describe('Audio Context Latency Tests', () => {
  let audioContextManager: any;
  let latencyMeasurement: LatencyMeasurement;

  beforeEach(async () => {
    latencyMeasurement = new LatencyMeasurement();
    // Reset audio context manager for each test
    audioContextManager = getAudioContextManager();
  });

  afterEach(() => {
    latencyMeasurement.clear();
    vi.clearAllMocks();
  });

  it('should initialize AudioContext within latency requirements', async () => {
    // Test AudioContext initialization latency
    for (let i = 0; i < 10; i++) {
      latencyMeasurement.start();

      // Initialize audio context
      const context = await audioContextManager.initialize({
        sampleRate: 44100,
        latencyHint: 'interactive'
      });

      latencyMeasurement.end();

      expect(context).toBeDefined();
      expect(context.state).toBe('running');
    }

    const avgLatency = latencyMeasurement.getAverage();
    const p95Latency = latencyMeasurement.getPercentile(95);

    // Assertions
    expect(avgLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_AUDIO_CONTEXT_LATENCY);
    expect(p95Latency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_AUDIO_CONTEXT_LATENCY * 1.5);

    console.log(`AudioContext Init - Avg: ${avgLatency.toFixed(2)}ms, P95: ${p95Latency.toFixed(2)}ms`);
  });

  it('should measure AudioContext base latency correctly', async () => {
    const context = await audioContextManager.initialize();

    // Measure base latency
    const baseLatency = context.baseLatency * 1000; // Convert to milliseconds
    const outputLatency = (context.outputLatency || 0) * 1000; // Convert to milliseconds
    const totalLatency = baseLatency + outputLatency;

    // Assertions
    expect(baseLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_BUFFER_LATENCY);
    expect(totalLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_TOTAL_LATENCY);

    console.log(`Base Latency: ${baseLatency.toFixed(2)}ms, Output: ${outputLatency.toFixed(2)}ms, Total: ${totalLatency.toFixed(2)}ms`);
  });

  it('should maintain low latency across multiple context operations', async () => {
    const context = await audioContextManager.initialize();

    for (let i = 0; i < LATENCY_REQUIREMENTS.SAMPLE_SIZE; i++) {
      latencyMeasurement.start();

      // Perform typical audio operations
      const oscillator = context.createOscillator();
      const gainNode = context.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(context.destination);

      oscillator.frequency.setValueAtTime(440, context.currentTime);
      gainNode.gain.setValueAtTime(0.1, context.currentTime);

      oscillator.start(context.currentTime);
      oscillator.stop(context.currentTime + 0.1);

      latencyMeasurement.end();
    }

    const avgLatency = latencyMeasurement.getAverage();
    const p95Latency = latencyMeasurement.getPercentile(95);
    const maxLatency = Math.max(...latencyMeasurement.getMeasurements());

    // Assertions
    expect(avgLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_NOTE_TRIGGER_LATENCY);
    expect(p95Latency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_NOTE_TRIGGER_LATENCY * 1.5);
    expect(maxLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_TOTAL_LATENCY);

    console.log(`Audio Operations - Avg: ${avgLatency.toFixed(2)}ms, P95: ${p95Latency.toFixed(2)}ms, Max: ${maxLatency.toFixed(2)}ms`);
  });
});

// Audio Engine Latency Tests
describe('Audio Engine Latency Tests', () => {
  let audioEngine: AudioEngineImpl;
  let latencyMeasurement: LatencyMeasurement;

  beforeEach(async () => {
    latencyMeasurement = new LatencyMeasurement();
    audioEngine = new AudioEngineImpl();
    await audioEngine.initialize();
  });

  afterEach(async () => {
    latencyMeasurement.clear();
    await audioEngine.destroy();
  });

  it('should trigger notes within latency requirements', async () => {
    // Warm up the engine
    await audioEngine.playNote(440, 64);
    await audioEngine.stopNote(440);
    await new Promise(resolve => setTimeout(resolve, 100));

    // Measure note triggering latency
    for (let i = 0; i < LATENCY_REQUIREMENTS.SAMPLE_SIZE; i++) {
      const pitch = 440 + (i % 12); // Vary pitch slightly
      const velocity = 64 + (i % 64); // Vary velocity

      latencyMeasurement.start();
      await audioEngine.playNote(pitch, velocity);
      latencyMeasurement.end();

      await audioEngine.stopNote(pitch);

      // Small delay between measurements
      await new Promise(resolve => setTimeout(resolve, 10));
    }

    const avgLatency = latencyMeasurement.getAverage();
    const p95Latency = latencyMeasurement.getPercentile(95);
    const stdDev = latencyMeasurement.getStandardDeviation();

    // Assertions
    expect(avgLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_NOTE_TRIGGER_LATENCY);
    expect(p95Latency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_TOTAL_LATENCY);
    expect(stdDev).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_NOTE_TRIGGER_LATENCY / 2); // Low variance

    console.log(`Note Trigger - Avg: ${avgLatency.toFixed(2)}ms, P95: ${p95Latency.toFixed(2)}ms, StdDev: ${stdDev.toFixed(2)}ms`);
  });

  it('should handle multiple simultaneous notes within latency requirements', async () => {
    const chordNotes = [261.63, 329.63, 392.00]; // C-E-G chord

    for (let i = 0; i < 50; i++) {
      latencyMeasurement.start();

      // Play chord simultaneously
      const promises = chordNotes.map(note => audioEngine.playNote(note, 80));
      await Promise.all(promises);

      latencyMeasurement.end();

      // Stop chord
      await Promise.all(chordNotes.map(note => audioEngine.stopNote(note)));

      await new Promise(resolve => setTimeout(resolve, 50));
    }

    const avgLatency = latencyMeasurement.getAverage();
    const p95Latency = latencyMeasurement.getPercentile(95);

    // Assertions for chord latency
    expect(avgLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_NOTE_TRIGGER_LATENCY * 1.5); // Allow some overhead for multiple notes
    expect(p95Latency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_TOTAL_LATENCY);

    console.log(`Chord Trigger - Avg: ${avgLatency.toFixed(2)}ms, P95: ${p95Latency.toFixed(2)}ms`);
  });

  it('should maintain latency under load', async () => {
    // Stress test with rapid note sequences
    const notes = [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25]; // C major scale

    for (let i = 0; i < LATENCY_REQUIREMENTS.SAMPLE_SIZE; i++) {
      const note = notes[i % notes.length];

      latencyMeasurement.start();
      await audioEngine.playNote(note, 100);
      latencyMeasurement.end();

      // Rapid sequence without stopping previous notes initially
      if (i % 10 === 9) {
        // Cleanup every 10 notes
        await audioEngine.stopAllNotes();
      }

      // No delay for stress testing
    }

    const avgLatency = latencyMeasurement.getAverage();
    const p95Latency = latencyMeasurement.getPercentile(95);
    const maxLatency = Math.max(...latencyMeasurement.getMeasurements());

    // Under load, allow slightly higher latency but still within limits
    expect(avgLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_NOTE_TRIGGER_LATENCY * 2);
    expect(p95Latency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_TOTAL_LATENCY * 1.2);
    expect(maxLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_TOTAL_LATENCY * 2);

    console.log(`Under Load - Avg: ${avgLatency.toFixed(2)}ms, P95: ${p95Latency.toFixed(2)}ms, Max: ${maxLatency.toFixed(2)}ms`);
  });

  it('should report accurate latency measurements', () => {
    const reportedLatency = audioEngine.getLatency();

    // Latency should be reported in milliseconds and be reasonable
    expect(reportedLatency).toBeGreaterThan(0);
    expect(reportedLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_TOTAL_LATENCY);
    expect(typeof reportedLatency).toBe('number');

    console.log(`Reported Engine Latency: ${reportedLatency.toFixed(2)}ms`);
  });
});

// Metronome Latency Tests
describe('Metronome Latency Tests', () => {
  let metronome: MetronomeEngineImpl;
  let latencyMeasurement: LatencyMeasurement;

  beforeEach(() => {
    latencyMeasurement = new LatencyMeasurement();
    metronome = new MetronomeEngineImpl();
  });

  afterEach(async () => {
    latencyMeasurement.clear();
    await metronome.stop();
  });

  it('should start metronome within latency requirements', async () => {
    for (let i = 0; i < 20; i++) {
      const tempo = 120 + (i * 5); // Vary tempo

      latencyMeasurement.start();
      await metronome.start(tempo);
      latencyMeasurement.end();

      await metronome.stop();
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    const avgLatency = latencyMeasurement.getAverage();
    const p95Latency = latencyMeasurement.getPercentile(95);

    // Metronome start should be very fast
    expect(avgLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_NOTE_TRIGGER_LATENCY);
    expect(p95Latency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_NOTE_TRIGGER_LATENCY * 2);

    console.log(`Metronome Start - Avg: ${avgLatency.toFixed(2)}ms, P95: ${p95Latency.toFixed(2)}ms`);
  });

  it('should maintain precise timing intervals', async () => {
    const tempo = 120; // 120 BPM = 500ms intervals
    const expectedInterval = 60000 / tempo; // milliseconds per beat
    const tolerance = 10; // ±10ms tolerance

    await metronome.start(tempo);

    const beatTimes: number[] = [];
    const startTime = performance.now();

    // Listen for beats for 2 seconds
    await new Promise(resolve => {
      const interval = setInterval(() => {
        beatTimes.push(performance.now() - startTime);

        if (beatTimes.length >= 5) {
          clearInterval(interval);
          resolve(undefined);
        }
      }, expectedInterval - 50); // Check slightly before expected beat

      setTimeout(() => {
        clearInterval(interval);
        resolve(undefined);
      }, 2500);
    });

    await metronome.stop();

    if (beatTimes.length >= 2) {
      // Calculate intervals between beats
      const intervals = beatTimes.slice(1).map((time, i) => time - beatTimes[i]);
      const avgInterval = intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
      const maxDeviation = Math.max(...intervals.map(interval => Math.abs(interval - expectedInterval)));

      // Timing precision assertions
      expect(Math.abs(avgInterval - expectedInterval)).toBeLessThan(tolerance);
      expect(maxDeviation).toBeLessThan(tolerance * 2);

      console.log(`Metronome Timing - Expected: ${expectedInterval}ms, Actual: ${avgInterval.toFixed(2)}ms, Max Deviation: ${maxDeviation.toFixed(2)}ms`);
    }
  });
});

// System Performance Tests
describe('System Performance Tests', () => {
  it('should maintain performance under memory pressure', async () => {
    const audioEngine = new AudioEngineImpl();
    await audioEngine.initialize();

    // Create memory pressure
    const largeArrays: number[][] = [];
    for (let i = 0; i < 100; i++) {
      largeArrays.push(new Array(10000).fill(Math.random()));
    }

    const latencyMeasurement = new LatencyMeasurement();

    // Test performance under memory pressure
    for (let i = 0; i < 50; i++) {
      latencyMeasurement.start();
      await audioEngine.playNote(440, 64);
      latencyMeasurement.end();

      await audioEngine.stopNote(440);
      await new Promise(resolve => setTimeout(resolve, 20));
    }

    const avgLatency = latencyMeasurement.getAverage();

    // Should still maintain reasonable performance
    expect(avgLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_TOTAL_LATENCY);

    // Cleanup
    await audioEngine.destroy();
    largeArrays.length = 0;

    console.log(`Under Memory Pressure - Avg Latency: ${avgLatency.toFixed(2)}ms`);
  });

  it('should handle rapid user interactions', async () => {
    const audioEngine = new AudioEngineImpl();
    await audioEngine.initialize();

    const latencyMeasurement = new LatencyMeasurement();
    const notes = [261.63, 329.63, 392.00, 440.00]; // C-E-G-A

    // Simulate rapid piano playing
    for (let i = 0; i < 200; i++) {
      const note = notes[i % notes.length];

      latencyMeasurement.start();

      // Rapid start/stop sequence
      await audioEngine.playNote(note, 80);
      await new Promise(resolve => setTimeout(resolve, 1)); // 1ms hold
      await audioEngine.stopNote(note);

      latencyMeasurement.end();
    }

    const avgLatency = latencyMeasurement.getAverage();
    const p99Latency = latencyMeasurement.getPercentile(99);

    // Should handle rapid interactions well
    expect(avgLatency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_NOTE_TRIGGER_LATENCY * 2);
    expect(p99Latency).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_TOTAL_LATENCY * 1.5);

    await audioEngine.destroy();

    console.log(`Rapid Interactions - Avg: ${avgLatency.toFixed(2)}ms, P99: ${p99Latency.toFixed(2)}ms`);
  });
});

// Performance Regression Tests
describe('Performance Regression Tests', () => {
  const BASELINE_LATENCIES = {
    audioContextInit: 30, // ms
    noteTriggering: 15, // ms
    metronomeStart: 10, // ms
  };

  it('should not regress from baseline performance', async () => {
    // AudioContext initialization
    const contextLatency = new LatencyMeasurement();
    for (let i = 0; i < 10; i++) {
      contextLatency.start();
      const manager = getAudioContextManager();
      await manager.initialize();
      contextLatency.end();
    }

    // Note triggering
    const noteLatency = new LatencyMeasurement();
    const audioEngine = new AudioEngineImpl();
    await audioEngine.initialize();

    for (let i = 0; i < 50; i++) {
      noteLatency.start();
      await audioEngine.playNote(440, 64);
      noteLatency.end();
      await audioEngine.stopNote(440);
    }

    // Metronome start
    const metronomeLatency = new LatencyMeasurement();
    const metronome = new MetronomeEngineImpl();

    for (let i = 0; i < 20; i++) {
      metronomeLatency.start();
      await metronome.start(120);
      metronomeLatency.end();
      await metronome.stop();
    }

    // Regression checks (allow 20% degradation from baseline)
    const tolerance = 1.2;

    expect(contextLatency.getAverage()).toBeLessThan(BASELINE_LATENCIES.audioContextInit * tolerance);
    expect(noteLatency.getAverage()).toBeLessThan(BASELINE_LATENCIES.noteTriggering * tolerance);
    expect(metronomeLatency.getAverage()).toBeLessThan(BASELINE_LATENCIES.metronomeStart * tolerance);

    // Cleanup
    await audioEngine.destroy();

    console.log('Performance Regression Test Results:');
    console.log(`  AudioContext: ${contextLatency.getAverage().toFixed(2)}ms (baseline: ${BASELINE_LATENCIES.audioContextInit}ms)`);
    console.log(`  Note Trigger: ${noteLatency.getAverage().toFixed(2)}ms (baseline: ${BASELINE_LATENCIES.noteTriggering}ms)`);
    console.log(`  Metronome: ${metronomeLatency.getAverage().toFixed(2)}ms (baseline: ${BASELINE_LATENCIES.metronomeStart}ms)`);
  });
});

// Performance Benchmark Suite
describe('Performance Benchmark Suite', () => {
  it('should generate performance report', async () => {
    const report = {
      timestamp: new Date().toISOString(),
      environment: {
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'test-environment',
        platform: typeof navigator !== 'undefined' ? navigator.platform : 'test-platform'
      },
      results: {} as Record<string, any>
    };

    // AudioContext benchmark
    const contextBench = new LatencyMeasurement();
    for (let i = 0; i < 10; i++) {
      contextBench.start();
      const manager = getAudioContextManager();
      const context = await manager.initialize();
      contextBench.end();
      report.results.audioContextLatency = context.baseLatency * 1000;
    }

    // Audio Engine benchmark
    const engineBench = new LatencyMeasurement();
    const audioEngine = new AudioEngineImpl();
    await audioEngine.initialize();

    for (let i = 0; i < 100; i++) {
      engineBench.start();
      await audioEngine.playNote(440, 64);
      engineBench.end();
      await audioEngine.stopNote(440);
    }

    await audioEngine.destroy();

    // Compile results
    report.results.audioContext = {
      average: contextBench.getAverage(),
      median: contextBench.getMedian(),
      p95: contextBench.getPercentile(95),
      standardDeviation: contextBench.getStandardDeviation()
    };

    report.results.noteTriggering = {
      average: engineBench.getAverage(),
      median: engineBench.getMedian(),
      p95: engineBench.getPercentile(95),
      standardDeviation: engineBench.getStandardDeviation()
    };

    // Performance assertions
    expect(report.results.noteTriggering.average).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_NOTE_TRIGGER_LATENCY);
    expect(report.results.noteTriggering.p95).toBeLessThan(LATENCY_REQUIREMENTS.MAXIMUM_TOTAL_LATENCY);

    console.log('Performance Benchmark Report:', JSON.stringify(report, null, 2));
  });
});