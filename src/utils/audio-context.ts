// Audio Context Initialization with User Gesture Handling
// Date: 2025-09-14
// Phase: Phase 3.5

import { usePianoStore } from '../store/piano-store';

// Type definitions for Web Audio API and DOM
type AudioContextOptions = {
  latencyHint?: 'balanced' | 'interactive' | 'playback' | number;
  sampleRate?: number;
};

// Web Audio API types
type AnalyserNode = globalThis.AnalyserNode;
type AudioWorkletNode = globalThis.AudioWorkletNode;
type HTMLButtonElement = globalThis.HTMLButtonElement;

// Extend global types for browser APIs
declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

// Audio Context State
interface AudioContextState {
  context: AudioContext | null;
  isInitialized: boolean;
  isRunning: boolean;
  sampleRate: number;
  baseLatency: number;
  outputLatency: number;
}

// Audio Context Manager
export class AudioContextManager {
  private static instance: AudioContextManager | null = null;
  private state: AudioContextState;
  private userGesturePromise: Promise<void> | null = null;
  private userGestureResolver: (() => void) | null = null;
  private initializationPromise: Promise<AudioContext> | null = null;
  private eventListeners: (() => void)[] = [];

  private constructor() {
    this.state = {
      context: null,
      isInitialized: false,
      isRunning: false,
      sampleRate: 44100,
      baseLatency: 0,
      outputLatency: 0,
    };

    this.setupUserGestureDetection();
  }

  // Singleton pattern
  static getInstance(): AudioContextManager {
    if (!AudioContextManager.instance) {
      AudioContextManager.instance = new AudioContextManager();
    }
    return AudioContextManager.instance;
  }

  // Setup user gesture detection
  private setupUserGestureDetection(): void {
    if (typeof window === 'undefined') return;

    // Create a promise that resolves when user interacts
    this.userGesturePromise = new Promise((resolve) => {
      this.userGestureResolver = resolve;
    });

    // List of events that constitute user gestures
    const userGestureEvents = [
      'click',
      'touchstart',
      'touchend',
      'mousedown',
      'keydown',
      'keyup',
    ];

    const handleUserGesture = () => {
      if (this.userGestureResolver) {
        this.userGestureResolver();
        this.userGestureResolver = null;
      }

      // Remove all event listeners after first gesture
      this.cleanupGestureListeners();
    };

    // Add event listeners
    userGestureEvents.forEach(event => {
      const listener = () => handleUserGesture();
      document.addEventListener(event, listener, { once: true, passive: true });
      this.eventListeners.push(() => document.removeEventListener(event, listener));
    });
  }

  // Clean up gesture listeners
  private cleanupGestureListeners(): void {
    this.eventListeners.forEach(cleanup => cleanup());
    this.eventListeners = [];
  }

  // Wait for user gesture
  async waitForUserGesture(): Promise<void> {
    if (!this.userGesturePromise) {
      return; // Already received user gesture
    }
    return this.userGesturePromise;
  }

  // Initialize audio context
  async initialize(options?: AudioContextOptions): Promise<AudioContext> {
    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    this.initializationPromise = this.performInitialization(options);
    return this.initializationPromise;
  }

  private async performInitialization(options?: AudioContextOptions): Promise<AudioContext> {
    // Initializing AudioContext

    try {
      // Wait for user gesture if needed
      if (this.userGesturePromise) {
        // Waiting for user gesture to initialize audio
        await this.userGesturePromise;
        // User gesture received, proceeding with audio initialization
      }

      // Check for AudioContext support
      if (!window.AudioContext && !window.webkitAudioContext) {
        throw new Error('AudioContext is not supported in this browser');
      }

      // Create AudioContext
      const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
      const defaultOptions: AudioContextOptions = {
        sampleRate: 44100,
        latencyHint: 'interactive',
      };

      const finalOptions = { ...defaultOptions, ...options };
      this.state.context = new AudioContextConstructor(finalOptions);

      // Get actual sample rate
      this.state.sampleRate = this.state.context.sampleRate;

      // Calculate latency
      this.updateLatencyInfo();

      // Handle context state changes
      this.setupContextStateHandling();

      // Resume context if it's suspended
      if (this.state.context.state === 'suspended') {
        // Resuming suspended AudioContext
        await this.state.context.resume();
      }

      this.state.isInitialized = true;
      this.state.isRunning = this.state.context.state === 'running';

      // AudioContext initialized successfully:
      // Sample Rate: ${this.state.sampleRate} Hz
      // Base Latency: ${(this.state.baseLatency * 1000).toFixed(1)} ms
      // Output Latency: ${(this.state.outputLatency * 1000).toFixed(1)} ms
      // Total Latency: ${((this.state.baseLatency + this.state.outputLatency) * 1000).toFixed(1)} ms
      // State: ${this.state.context.state}

      // Update store
      const store = usePianoStore.getState();
      store.setAudioInitialized(true);
      store.setLatency((this.state.baseLatency + this.state.outputLatency) * 1000);

      return this.state.context;
    } catch (error) {
      // AudioContext initialization failed
      this.state.isInitialized = false;
      throw error;
    }
  }

  // Update latency information
  private updateLatencyInfo(): void {
    if (!this.state.context) return;

    this.state.baseLatency = this.state.context.baseLatency || 0;

    // Try to get output latency (newer browsers)
    if ('outputLatency' in this.state.context) {
      this.state.outputLatency = this.state.context.outputLatency as number;
    } else {
      // Estimate output latency for older browsers
      this.state.outputLatency = 0.01; // ~10ms estimate
    }
  }

  // Setup context state handling
  private setupContextStateHandling(): void {
    if (!this.state.context) return;

    const handleStateChange = () => {
      if (this.state.context) {
        this.state.isRunning = this.state.context.state === 'running';
        // AudioContext state changed
      }
    };

    this.state.context.addEventListener('statechange', handleStateChange);
  }

  // Get current audio context
  getContext(): AudioContext | null {
    return this.state.context;
  }

  // Get audio context state information
  getState(): AudioContextState {
    return { ...this.state };
  }

  // Check if audio context is initialized
  isInitialized(): boolean {
    return this.state.isInitialized && this.state.context !== null;
  }

  // Check if audio context is running
  isRunning(): boolean {
    return this.state.isRunning;
  }

  // Resume audio context (e.g., after user interaction)
  async resume(): Promise<void> {
    if (!this.state.context) {
      throw new Error('AudioContext not initialized');
    }

    if (this.state.context.state === 'suspended') {
      // Resuming AudioContext
      await this.state.context.resume();
      this.state.isRunning = true;
    }
  }

  // Suspend audio context
  async suspend(): Promise<void> {
    if (!this.state.context) {
      throw new Error('AudioContext not initialized');
    }

    if (this.state.context.state === 'running') {
      // Suspending AudioContext
      await this.state.context.suspend();
      this.state.isRunning = false;
    }
  }

  // Close audio context
  async close(): Promise<void> {
    if (!this.state.context) return;

    // Closing AudioContext
    await this.state.context.close();

    this.state.context = null;
    this.state.isInitialized = false;
    this.state.isRunning = false;

    this.initializationPromise = null;
    this.cleanupGestureListeners();
  }

  // Get optimal buffer size for low latency
  getOptimalBufferSize(): number {
    if (!this.state.context) return 256;

    // Calculate optimal buffer size based on sample rate
    const targetLatency = 0.005; // 5ms target
    const bufferSize = Math.pow(2, Math.ceil(Math.log2(this.state.sampleRate * targetLatency)));

    // Clamp to reasonable range
    return Math.max(128, Math.min(2048, bufferSize));
  }

  // Get current latency in milliseconds
  getCurrentLatency(): number {
    return (this.state.baseLatency + this.state.outputLatency) * 1000;
  }

  // Create gain node (preferred over deprecated ScriptProcessor for most cases)
  createGainNode(): GainNode | null {
    if (!this.state.context) return null;
    return this.state.context.createGain();
  }

  // Create analyzer node for audio analysis
  createAnalyzer(): AnalyserNode | null {
    if (!this.state.context) return null;
    const analyzer = this.state.context.createAnalyser();
    analyzer.fftSize = this.getOptimalBufferSize() * 2;
    return analyzer;
  }

  // Create Audio Worklet (modern alternative to ScriptProcessor)
  async createAudioWorklet(moduleUrl: string, processorName: string): Promise<AudioWorkletNode | null> {
    if (!this.state.context) return null;

    try {
      await this.state.context.audioWorklet.addModule(moduleUrl);
      return new AudioWorkletNode(this.state.context, processorName);
    } catch (error) {
      // Use proper error handling instead of console.warn
      throw new Error(`Failed to create AudioWorklet ${processorName}: ${error}`);
    }
  }
}

// Convenience functions
let audioContextManager: AudioContextManager | null = null;

export function getAudioContextManager(): AudioContextManager {
  if (!audioContextManager) {
    audioContextManager = AudioContextManager.getInstance();
  }
  return audioContextManager;
}

export async function initializeAudioContext(options?: AudioContextOptions): Promise<AudioContext> {
  return getAudioContextManager().initialize(options);
}

export function getAudioContext(): AudioContext | null {
  return getAudioContextManager().getContext();
}

export function isAudioContextReady(): boolean {
  return getAudioContextManager().isInitialized() && getAudioContextManager().isRunning();
}

export async function ensureAudioContextRunning(): Promise<void> {
  const manager = getAudioContextManager();

  if (!manager.isInitialized()) {
    await manager.initialize();
  }

  if (!manager.isRunning()) {
    await manager.resume();
  }
}

// React hook for audio context
export function useAudioContext() {
  const manager = getAudioContextManager();

  return {
    context: manager.getContext(),
    state: manager.getState(),
    isInitialized: manager.isInitialized(),
    isRunning: manager.isRunning(),
    initialize: (options?: AudioContextOptions) => manager.initialize(options),
    resume: () => manager.resume(),
    suspend: () => manager.suspend(),
    close: () => manager.close(),
    getCurrentLatency: () => manager.getCurrentLatency(),
    waitForUserGesture: () => manager.waitForUserGesture(),
  };
}

// Audio Context initialization utilities
export interface AudioInitializerOptions {
  onInitialized?: (context: AudioContext) => void;
  onError?: (error: Error) => void;
  autoInitialize?: boolean;
}

// Utility function to handle audio initialization
export async function initializeAudioWithGesture(options: AudioInitializerOptions = {}): Promise<AudioContext | null> {
  const { onInitialized, onError, autoInitialize = true } = options;

  try {
    const manager = AudioContextManager.getInstance();

    if (manager.isInitialized()) {
      const context = manager.getContext();
      if (context) {
        onInitialized?.(context);
        return context;
      }
    }

    if (autoInitialize) {
      const context = await manager.initialize();
      onInitialized?.(context);
      return context;
    }

    return null;
  } catch (error) {
    onError?.(error as Error);
    return null;
  }
}

// Utility to create a simple gesture prompt
export function createAudioGesturePrompt(onEnable: () => void): HTMLElement {
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
  `;

  const dialog = document.createElement('div');
  dialog.style.cssText = `
    background: white;
    border-radius: 12px;
    padding: 32px;
    max-width: 400px;
    margin: 16px;
    text-align: center;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
  `;

  dialog.innerHTML = `
    <h2 style="font-size: 20px; font-weight: 600; color: #111; margin: 0 0 16px 0;">
      Enable Audio
    </h2>
    <p style="color: #666; margin: 0 0 24px 0; line-height: 1.5;">
      Click anywhere to enable audio playback. This is required by your browser for the piano to work.
    </p>
    <button id="enableAudioBtn" style="
      padding: 12px 24px;
      background: #3b82f6;
      color: white;
      border: none;
      border-radius: 8px;
      font-weight: 500;
      cursor: pointer;
      transition: background-color 0.2s;
    ">
      Enable Audio
    </button>
  `;

  const button = dialog.querySelector('#enableAudioBtn') as HTMLButtonElement;
  button.addEventListener('click', () => {
    onEnable();
    overlay.remove();
  });

  button.addEventListener('mouseover', () => {
    button.style.background = '#2563eb';
  });

  button.addEventListener('mouseout', () => {
    button.style.background = '#3b82f6';
  });

  overlay.appendChild(dialog);
  return overlay;
}

export default AudioContextManager;