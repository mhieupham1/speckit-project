import { KeyMapping } from '../models/preset.js';

// Re-export types from contracts
export interface InputEvent {
  type: InputEventType;
  source: InputSource;
  pitch: number; // MIDI note number
  velocity: number; // 0-127
  timestamp: number; // milliseconds
  originalEvent?: Event;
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

export type InputEventType = 'note-on' | 'note-off' | 'sustain-on' | 'sustain-off';
export type InputSource = 'keyboard' | 'mouse' | 'touch';

export type InputEventHandler = (event: InputEvent) => void;
export type TouchEventHandler = (event: TouchInputEvent) => void;

export class InputError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'InputError';
  }
}

export type InputEngineEvent =
  | { type: 'key-mapping-changed'; mappings: KeyMapping[] }
  | { type: 'input-error'; error: InputError }
  | { type: 'multi-touch-detected'; touchCount: number };

interface InputEngine {
  initialize(): Promise<void>;
  destroy(): Promise<void>;
  addEventListener(type: InputEventType, handler: InputEventHandler): void;
  removeEventListener(type: InputEventType, handler: InputEventHandler): void;
  setKeyMapping(mappings: KeyMapping[]): Promise<void>;
  getKeyMapping(): KeyMapping[];
  resetKeyMapping(): Promise<void>;
}

export class WebInputEngine implements InputEngine {
  private eventListeners: Map<InputEventType, Set<InputEventHandler>> = new Map();
  private engineEventListeners: Map<string, Set<(event: InputEngineEvent) => void>> = new Map();
  private keyMappings: Map<string, KeyMapping> = new Map();
  private pressedKeys: Set<string> = new Set();
  private activeNotes: Map<number, { source: InputSource; timestamp: number }> = new Map();
  private isInitialized: boolean = false;

  // Keyboard handling
  private keyDownHandler = (event: KeyboardEvent) => {
    this.handleKeyDown(event);
  };

  private keyUpHandler = (event: KeyboardEvent) => {
    this.handleKeyUp(event);
  };

  // Mouse handling
  private mouseDownHandler = (event: MouseEvent) => {
    this.handleMouseDown(event);
  };

  private mouseUpHandler = (event: MouseEvent) => {
    this.handleMouseUp(event);
  };

  private mouseMoveHandler = (event: MouseEvent) => {
    this.handleMouseMove(event);
  };

  // Touch handling
  private touchStartHandler = (event: TouchEvent) => {
    this.handleTouchStart(event);
  };

  private touchEndHandler = (event: TouchEvent) => {
    this.handleTouchEnd(event);
  };

  private touchMoveHandler = (event: TouchEvent) => {
    this.handleTouchMove(event);
  };

  // Focus handling
  private blurHandler = () => {
    this.handleBlur();
  };

  async initialize(): Promise<void> {
    try {
      // Set up keyboard event listeners
      document.addEventListener('keydown', this.keyDownHandler);
      document.addEventListener('keyup', this.keyUpHandler);
      window.addEventListener('blur', this.blurHandler);

      // Set up default key mappings
      await this.resetKeyMapping();

      this.isInitialized = true;

    } catch (error) {
      const inputError = new InputError(
        `Failed to initialize input engine: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'INIT_FAILED'
      );
      this.emitEngineEvent('input-error', { error: inputError });
      throw inputError;
    }
  }

  async destroy(): Promise<void> {
    try {
      // Remove keyboard event listeners
      document.removeEventListener('keydown', this.keyDownHandler);
      document.removeEventListener('keyup', this.keyUpHandler);
      window.removeEventListener('blur', this.blurHandler);

      // Stop all active notes
      for (const pitch of this.activeNotes.keys()) {
        this.emitInputEvent('note-off', 'keyboard', pitch, 0);
      }

      // Clear state
      this.eventListeners.clear();
      this.engineEventListeners.clear();
      this.keyMappings.clear();
      this.pressedKeys.clear();
      this.activeNotes.clear();
      this.isInitialized = false;

    } catch (error) {
      const inputError = new InputError(
        `Failed to destroy input engine: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'DESTROY_FAILED'
      );
      this.emitEngineEvent('input-error', { error: inputError });
      throw inputError;
    }
  }

  // Event listener management
  addEventListener(type: InputEventType, handler: InputEventHandler): void {
    if (!this.eventListeners.has(type)) {
      this.eventListeners.set(type, new Set());
    }
    this.eventListeners.get(type)!.add(handler);
  }

  removeEventListener(type: InputEventType, handler: InputEventHandler): void {
    const handlers = this.eventListeners.get(type);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  addEngineEventListener(type: string, handler: (event: InputEngineEvent) => void): void {
    if (!this.engineEventListeners.has(type)) {
      this.engineEventListeners.set(type, new Set());
    }
    this.engineEventListeners.get(type)!.add(handler);
  }

  removeEngineEventListener(type: string, handler: (event: InputEngineEvent) => void): void {
    const handlers = this.engineEventListeners.get(type);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  // Key mapping management
  async setKeyMapping(mappings: KeyMapping[]): Promise<void> {
    try {
      this.keyMappings.clear();
      mappings.forEach(mapping => {
        this.keyMappings.set(mapping.keyCode, mapping);
      });

      this.emitEngineEvent('key-mapping-changed', { mappings: this.getKeyMapping() });

    } catch (error) {
      const inputError = new InputError(
        `Failed to set key mapping: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SET_KEY_MAPPING_FAILED'
      );
      this.emitEngineEvent('input-error', { error: inputError });
      throw inputError;
    }
  }

  getKeyMapping(): KeyMapping[] {
    return Array.from(this.keyMappings.values());
  }

  async resetKeyMapping(): Promise<void> {
    const defaultMappings: KeyMapping[] = [
      // White keys (C4-B4)
      { keyCode: 'KeyA', pianoKey: 60, isCustom: false }, // C4
      { keyCode: 'KeyS', pianoKey: 62, isCustom: false }, // D4
      { keyCode: 'KeyD', pianoKey: 64, isCustom: false }, // E4
      { keyCode: 'KeyF', pianoKey: 65, isCustom: false }, // F4
      { keyCode: 'KeyG', pianoKey: 67, isCustom: false }, // G4
      { keyCode: 'KeyH', pianoKey: 69, isCustom: false }, // A4
      { keyCode: 'KeyJ', pianoKey: 71, isCustom: false }, // B4
      { keyCode: 'KeyK', pianoKey: 72, isCustom: false }, // C5

      // Black keys
      { keyCode: 'KeyW', pianoKey: 61, isCustom: false }, // C#4
      { keyCode: 'KeyE', pianoKey: 63, isCustom: false }, // D#4
      { keyCode: 'KeyT', pianoKey: 66, isCustom: false }, // F#4
      { keyCode: 'KeyY', pianoKey: 68, isCustom: false }, // G#4
      { keyCode: 'KeyU', pianoKey: 70, isCustom: false }, // A#4
      { keyCode: 'KeyI', pianoKey: 73, isCustom: false }, // C#5

      // Lower octave (C3-B3)
      { keyCode: 'KeyZ', pianoKey: 48, isCustom: false }, // C3
      { keyCode: 'KeyX', pianoKey: 50, isCustom: false }, // D3
      { keyCode: 'KeyC', pianoKey: 52, isCustom: false }, // E3
      { keyCode: 'KeyV', pianoKey: 53, isCustom: false }, // F3
      { keyCode: 'KeyB', pianoKey: 55, isCustom: false }, // G3
      { keyCode: 'KeyN', pianoKey: 57, isCustom: false }, // A3
      { keyCode: 'KeyM', pianoKey: 59, isCustom: false }, // B3

      // Lower octave black keys
      { keyCode: 'KeyQ', pianoKey: 49, isCustom: false }, // C#3
      { keyCode: 'Digit2', pianoKey: 51, isCustom: false }, // D#3
      { keyCode: 'Digit4', pianoKey: 54, isCustom: false }, // F#3
      { keyCode: 'Digit5', pianoKey: 56, isCustom: false }, // G#3
      { keyCode: 'Digit6', pianoKey: 58, isCustom: false }, // A#3
    ];

    await this.setKeyMapping(defaultMappings);
  }

  // Keyboard event handling
  private handleKeyDown(event: KeyboardEvent): void {
    // Prevent default for mapped keys
    const mapping = this.keyMappings.get(event.code);
    if (mapping) {
      event.preventDefault();
    }

    // Handle sustain pedal
    if (event.code === 'Space') {
      event.preventDefault();
      this.emitInputEvent('sustain-on', 'keyboard', 0, 127);
      return;
    }

    // Skip if key already pressed (repeat events)
    if (this.pressedKeys.has(event.code)) {
      return;
    }

    this.pressedKeys.add(event.code);

    if (mapping) {
      // Calculate velocity based on timing (simplified)
      let velocity = 64; // Default velocity
      if (event.shiftKey) velocity = Math.min(127, velocity + 30);
      if (event.ctrlKey || event.metaKey) velocity = Math.max(1, velocity - 30);

      this.activeNotes.set(mapping.pianoKey, {
        source: 'keyboard',
        timestamp: Date.now()
      });

      this.emitInputEvent('note-on', 'keyboard', mapping.pianoKey, velocity, event);
    }
  }

  private handleKeyUp(event: KeyboardEvent): void {
    const mapping = this.keyMappings.get(event.code);
    if (mapping) {
      event.preventDefault();
    }

    // Handle sustain pedal
    if (event.code === 'Space') {
      event.preventDefault();
      this.emitInputEvent('sustain-off', 'keyboard', 0, 0);
      return;
    }

    this.pressedKeys.delete(event.code);

    if (mapping && this.activeNotes.has(mapping.pianoKey)) {
      this.activeNotes.delete(mapping.pianoKey);
      this.emitInputEvent('note-off', 'keyboard', mapping.pianoKey, 0, event);
    }
  }

  private handleBlur(): void {
    // Stop all notes when window loses focus
    for (const [pitch, note] of this.activeNotes.entries()) {
      if (note.source === 'keyboard') {
        this.emitInputEvent('note-off', 'keyboard', pitch, 0);
      }
    }
    this.pressedKeys.clear();
    this.activeNotes.clear();
  }

  // Mouse event handling
  setupMouseInput(container: HTMLElement): void {
    container.addEventListener('mousedown', this.mouseDownHandler);
    container.addEventListener('mouseup', this.mouseUpHandler);
    container.addEventListener('mousemove', this.mouseMoveHandler);
    container.addEventListener('mouseleave', () => {
      // Stop all mouse notes when leaving container
      for (const [pitch, note] of this.activeNotes.entries()) {
        if (note.source === 'mouse') {
          this.emitInputEvent('note-off', 'mouse', pitch, 0);
        }
      }
    });
  }

  private handleMouseDown(event: MouseEvent): void {
    const pitch = this.calculatePitchFromPosition(event.clientX, event.clientY, event.target as HTMLElement);
    if (pitch >= 21 && pitch <= 108) {
      const velocity = this.calculateVelocityFromEvent(event);

      this.activeNotes.set(pitch, {
        source: 'mouse',
        timestamp: Date.now()
      });

      this.emitInputEvent('note-on', 'mouse', pitch, velocity, event);
    }
  }

  private handleMouseUp(event: MouseEvent): void {
    const pitch = this.calculatePitchFromPosition(event.clientX, event.clientY, event.target as HTMLElement);
    if (this.activeNotes.has(pitch)) {
      const note = this.activeNotes.get(pitch)!;
      if (note.source === 'mouse') {
        this.activeNotes.delete(pitch);
        this.emitInputEvent('note-off', 'mouse', pitch, 0, event);
      }
    }
  }

  private handleMouseMove(_event: MouseEvent): void {
    // Handle pitch bending or continuous control if needed
    // For now, this is a placeholder
  }

  // Touch event handling
  setupTouchInput(container: HTMLElement): void {
    container.addEventListener('touchstart', this.touchStartHandler, { passive: false });
    container.addEventListener('touchend', this.touchEndHandler, { passive: false });
    container.addEventListener('touchmove', this.touchMoveHandler, { passive: false });
  }

  private handleTouchStart(event: TouchEvent): void {
    event.preventDefault();

    const touchCount = event.touches.length;
    if (touchCount > 1) {
      this.emitEngineEvent('multi-touch-detected', { touchCount });
    }

    for (let i = 0; i < event.changedTouches.length; i++) {
      const touch = event.changedTouches[i];
      const pitch = this.calculatePitchFromPosition(touch.clientX, touch.clientY, event.target as HTMLElement);

      if (pitch >= 21 && pitch <= 108) {
        const velocity = this.calculateVelocityFromTouch(touch);
        const pressure = (touch as any).force || 0.5; // Use force if available

        this.activeNotes.set(pitch, {
          source: 'touch',
          timestamp: Date.now()
        });

        // Emit both input event and touch-specific event
        this.emitInputEvent('note-on', 'touch', pitch, velocity, event);

        const touchEvent: TouchInputEvent = {
          type: 'touch-start',
          pitch,
          velocity,
          pressure,
          x: touch.clientX,
          y: touch.clientY,
          touchId: touch.identifier,
          timestamp: Date.now()
        };
        this.emitTouchEvent(touchEvent);
      }
    }
  }

  private handleTouchEnd(event: TouchEvent): void {
    event.preventDefault();

    for (let i = 0; i < event.changedTouches.length; i++) {
      const touch = event.changedTouches[i];
      const pitch = this.calculatePitchFromPosition(touch.clientX, touch.clientY, event.target as HTMLElement);

      if (this.activeNotes.has(pitch)) {
        const note = this.activeNotes.get(pitch)!;
        if (note.source === 'touch') {
          this.activeNotes.delete(pitch);
          this.emitInputEvent('note-off', 'touch', pitch, 0, event);

          const touchEvent: TouchInputEvent = {
            type: 'touch-end',
            pitch,
            velocity: 0,
            pressure: 0,
            x: touch.clientX,
            y: touch.clientY,
            touchId: touch.identifier,
            timestamp: Date.now()
          };
          this.emitTouchEvent(touchEvent);
        }
      }
    }
  }

  private handleTouchMove(event: TouchEvent): void {
    event.preventDefault();

    for (let i = 0; i < event.changedTouches.length; i++) {
      const touch = event.changedTouches[i];
      const pressure = (touch as any).force || 0.5;

      // For now, just emit move events - could be used for pitch bending
      const pitch = this.calculatePitchFromPosition(touch.clientX, touch.clientY, event.target as HTMLElement);

      const touchEvent: TouchInputEvent = {
        type: 'touch-move',
        pitch,
        velocity: Math.round(pressure * 127),
        pressure,
        x: touch.clientX,
        y: touch.clientY,
        touchId: touch.identifier,
        timestamp: Date.now()
      };
      this.emitTouchEvent(touchEvent);
    }
  }

  // Utility methods
  private calculatePitchFromPosition(x: number, y: number, element: HTMLElement): number {
    // This is a simplified calculation - in a real implementation,
    // you'd need to map screen coordinates to piano keys based on the
    // actual piano keyboard component layout
    const rect = element.getBoundingClientRect();
    const relativeX = x - rect.left;
    const keyWidth = rect.width / 88; // 88 piano keys
    const keyIndex = Math.floor(relativeX / keyWidth);

    // Map to MIDI note range (21-108, A0-C8)
    return Math.max(21, Math.min(108, 21 + keyIndex));
  }

  private calculateVelocityFromEvent(event: MouseEvent | KeyboardEvent): number {
    // Simplified velocity calculation
    let velocity = 64; // Default

    if ('shiftKey' in event && event.shiftKey) {
      velocity = Math.min(127, velocity + 30);
    }
    if ('ctrlKey' in event && (event.ctrlKey || event.metaKey)) {
      velocity = Math.max(1, velocity - 30);
    }

    return velocity;
  }

  private calculateVelocityFromTouch(touch: Touch): number {
    // Use touch force if available, otherwise default
    const force = (touch as any).force || 0.5;
    return Math.round(force * 127);
  }

  // Event emission
  private emitInputEvent(
    type: InputEventType,
    source: InputSource,
    pitch: number,
    velocity: number,
    originalEvent?: Event
  ): void {
    const inputEvent: InputEvent = {
      type,
      source,
      pitch,
      velocity,
      timestamp: Date.now(),
      originalEvent
    };

    const handlers = this.eventListeners.get(type);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(inputEvent);
        } catch (error) {
          console.error('Error in input event handler:', error);
        }
      });
    }
  }

  private emitTouchEvent(_touchEvent: TouchInputEvent): void {
    // Emit to touch-specific handlers if implemented
    // For now, this is a placeholder for future touch-specific functionality
  }

  private emitEngineEvent(type: InputEngineEvent['type'], data: any): void {
    const handlers = this.engineEventListeners.get(type);
    if (handlers) {
      const event = { type, ...data } as InputEngineEvent;
      handlers.forEach(handler => {
        try {
          handler(event);
        } catch (error) {
          console.error('Error in input engine event handler:', error);
        }
      });
    }
  }

  // Status methods
  isReady(): boolean {
    return this.isInitialized;
  }

  getActiveNotes(): number[] {
    return Array.from(this.activeNotes.keys());
  }

  getPerformanceMetrics(): {
    activeNotes: number;
    keyMappings: number;
    pressedKeys: number;
    isInitialized: boolean;
  } {
    return {
      activeNotes: this.activeNotes.size,
      keyMappings: this.keyMappings.size,
      pressedKeys: this.pressedKeys.size,
      isInitialized: this.isInitialized
    };
  }
}

// Factory function
export function createInputEngine(): WebInputEngine {
  return new WebInputEngine();
}

// Default export
export default WebInputEngine;