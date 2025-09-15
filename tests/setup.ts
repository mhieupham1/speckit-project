import { vi } from 'vitest';
import '@testing-library/jest-dom';

// Mock Web Audio API for testing
global.AudioContext = vi.fn().mockImplementation(() => ({
  createGain: vi.fn().mockReturnValue({
    connect: vi.fn(),
    disconnect: vi.fn(),
    gain: { value: 1 },
  }),
  createOscillator: vi.fn().mockReturnValue({
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    frequency: { value: 440 },
    type: 'sine',
  }),
  createBufferSource: vi.fn().mockReturnValue({
    connect: vi.fn(),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    buffer: null,
  }),
  decodeAudioData: vi.fn().mockResolvedValue({}),
  destination: {},
  currentTime: 0,
  sampleRate: 44100,
  state: 'running',
  resume: vi.fn().mockResolvedValue(undefined),
  suspend: vi.fn().mockResolvedValue(undefined),
  close: vi.fn().mockResolvedValue(undefined),
}));

// Mock MediaRecorder for recording tests
const MockMediaRecorder = vi.fn().mockImplementation(() => ({
  start: vi.fn(),
  stop: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  state: 'inactive',
  mimeType: 'audio/webm',
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  ondataavailable: null,
  onerror: null,
  onpause: null,
  onresume: null,
  onstart: vi.fn(),
  onstop: vi.fn(),
}));

// Add static method to mock
(
  MockMediaRecorder as unknown as { isTypeSupported: () => boolean }
).isTypeSupported = vi.fn().mockReturnValue(true);
global.MediaRecorder = MockMediaRecorder as unknown as typeof MediaRecorder;

// Mock IndexedDB for storage tests
global.indexedDB = {
  open: vi.fn(),
  deleteDatabase: vi.fn(),
  databases: vi.fn().mockResolvedValue([]),
  cmp: vi.fn(),
} as unknown as IDBFactory;

// Mock navigator.requestMIDIAccess for MIDI tests
Object.defineProperty(navigator, 'requestMIDIAccess', {
  writable: true,
  value: vi.fn().mockResolvedValue({
    inputs: new Map(),
    outputs: new Map(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }),
});

// Mock performance.now for timing tests
Object.defineProperty(performance, 'now', {
  writable: true,
  value: vi.fn(() => Date.now()),
});

// Mock Service Worker for PWA tests
Object.defineProperty(navigator, 'serviceWorker', {
  writable: true,
  value: {
    register: vi.fn().mockResolvedValue({}),
    ready: Promise.resolve({}),
    controller: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  },
});
