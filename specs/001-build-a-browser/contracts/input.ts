// Input Contract - Browser-Based Piano Learning Tool
// Date: 2025-09-14
// Phase: Phase 1 Design

// Core Input Interface
export interface InputEngine {
  // Input Management
  initialize(): Promise<void>;
  destroy(): Promise<void>;

  // Event Handling
  addEventListener(type: InputEventType, handler: InputEventHandler): void;
  removeEventListener(type: InputEventType, handler: InputEventHandler): void;

  // Configuration
  setKeyMapping(mappings: KeyMapping[]): Promise<void>;
  getKeyMapping(): KeyMapping[];
  resetKeyMapping(): Promise<void>;
}

export interface MIDIEngine {
  // MIDI Device Management
  initialize(): Promise<void>;
  getAvailableDevices(): Promise<MIDIDevice[]>;
  connectDevice(deviceId: string): Promise<void>;
  disconnectDevice(deviceId: string): Promise<void>;

  // MIDI Event Handling
  addEventListener(handler: MIDIEventHandler): void;
  removeEventListener(handler: MIDIEventHandler): void;
}

export interface TouchEngine {
  // Touch Configuration
  initialize(container: HTMLElement): Promise<void>;
  setMultiTouchEnabled(enabled: boolean): Promise<void>;
  setPressureSensitive(enabled: boolean): Promise<void>;

  // Touch Event Handling
  addEventListener(handler: TouchEventHandler): void;
  removeEventListener(handler: TouchEventHandler): void;
}

// Data Types
export interface KeyMapping {
  keyCode: string; // e.g., 'KeyA', 'KeyS'
  pianoKey: number; // MIDI note number
  isCustom: boolean;
  displayName: string; // e.g., 'A', 'S'
}

export interface MIDIDevice {
  id: string;
  name: string;
  manufacturer: string;
  type: 'input' | 'output';
  state: 'connected' | 'disconnected';
}

export interface InputEvent {
  type: InputEventType;
  source: InputSource;
  pitch: number; // MIDI note number
  velocity: number; // 0-127
  timestamp: number; // milliseconds
  originalEvent?: Event;
}

export interface MIDIInputEvent {
  type: 'note-on' | 'note-off';
  pitch: number;
  velocity: number;
  channel: number;
  timestamp: number;
  device: MIDIDevice;
}

export interface TouchInputEvent {
  type: 'touch-start' | 'touch-end' | 'touch-move';
  pitch: number;
  velocity: number;
  pressure: number; // 0-1
  x: number;
  y: number;
  touchId: number;
  timestamp: number;
}

// Enums and Types
export type InputEventType = 'note-on' | 'note-off' | 'sustain-on' | 'sustain-off';
export type InputSource = 'keyboard' | 'mouse' | 'midi' | 'touch';

export type InputEventHandler = (event: InputEvent) => void;
export type MIDIEventHandler = (event: MIDIInputEvent) => void;
export type TouchEventHandler = (event: TouchInputEvent) => void;

// Default Key Mappings
export const DEFAULT_KEY_MAPPINGS: KeyMapping[] = [
  // White keys (C4-B4)
  { keyCode: 'KeyA', pianoKey: 60, isCustom: false, displayName: 'A' }, // C4
  { keyCode: 'KeyS', pianoKey: 62, isCustom: false, displayName: 'S' }, // D4
  { keyCode: 'KeyD', pianoKey: 64, isCustom: false, displayName: 'D' }, // E4
  { keyCode: 'KeyF', pianoKey: 65, isCustom: false, displayName: 'F' }, // F4
  { keyCode: 'KeyG', pianoKey: 67, isCustom: false, displayName: 'G' }, // G4
  { keyCode: 'KeyH', pianoKey: 69, isCustom: false, displayName: 'H' }, // A4
  { keyCode: 'KeyJ', pianoKey: 71, isCustom: false, displayName: 'J' }, // B4

  // Black keys
  { keyCode: 'KeyW', pianoKey: 61, isCustom: false, displayName: 'W' }, // C#4
  { keyCode: 'KeyE', pianoKey: 63, isCustom: false, displayName: 'E' }, // D#4
  { keyCode: 'KeyT', pianoKey: 66, isCustom: false, displayName: 'T' }, // F#4
  { keyCode: 'KeyY', pianoKey: 68, isCustom: false, displayName: 'Y' }, // G#4
  { keyCode: 'KeyU', pianoKey: 70, isCustom: false, displayName: 'U' }, // A#4
];

// Error Types
export class InputError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'InputError';
  }
}

export class MIDIError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'MIDIError';
  }
}

// Input Events
export type InputEngineEvent =
  | { type: 'device-connected'; device: MIDIDevice }
  | { type: 'device-disconnected'; device: MIDIDevice }
  | { type: 'key-mapping-changed'; mappings: KeyMapping[] }
  | { type: 'input-error'; error: InputError }
  | { type: 'multi-touch-detected'; touchCount: number };

// Accessibility Support
export interface AccessibilityOptions {
  screenReaderAnnouncements: boolean;
  highContrastMode: boolean;
  largeTextMode: boolean;
  reducedMotion: boolean;
  keyboardNavigation: boolean;
}

export interface AccessibilityEngine {
  setOptions(options: Partial<AccessibilityOptions>): Promise<void>;
  getOptions(): AccessibilityOptions;
  announceNote(pitch: number): Promise<void>;
  announceLessonProgress(progress: string): Promise<void>;
}