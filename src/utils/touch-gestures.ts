// Multi-touch Gesture Handling for Mobile
// Date: 2025-09-14
// Phase: Phase 3.7

import { useEffect, useRef, useCallback } from 'preact/hooks';

// Touch gesture configuration
export interface TouchGestureConfig {
  enabled: boolean;
  multiTouchEnabled: boolean;
  pressureSensitive: boolean;
  preventDefault: boolean;
  minTouchRadius: number;
  maxSimultaneousTouches: number;
  tapTimeout: number;
  longPressTimeout: number;
  swipeThreshold: number;
  pinchThreshold: number;
}

// Touch point information
export interface TouchPoint {
  id: number;
  x: number;
  y: number;
  pressure: number;
  radiusX: number;
  radiusY: number;
  timestamp: number;
  target: HTMLElement | null;
  initialX: number;
  initialY: number;
}

// Gesture types
export type GestureType =
  | 'tap'
  | 'long-press'
  | 'swipe'
  | 'pinch'
  | 'rotate'
  | 'pan'
  | 'multi-tap'
  | 'piano-key'
  | 'chord';

// Gesture event data
export interface GestureEvent {
  type: GestureType;
  touches: TouchPoint[];
  center: { x: number; y: number };
  scale?: number;
  rotation?: number;
  velocity?: { x: number; y: number };
  direction?: 'up' | 'down' | 'left' | 'right';
  distance?: number;
  duration: number;
  target: HTMLElement | null;
  originalEvent?: TouchEvent;
}

// Piano-specific touch events
export interface PianoTouchEvent {
  type: 'piano-note-start' | 'piano-note-end' | 'piano-chord-start' | 'piano-chord-end';
  notes: Array<{
    pitch: number;
    velocity: number;
    touchId: number;
    pressure: number;
    x: number;
    y: number;
  }>;
  timestamp: number;
  originalEvent: TouchEvent;
}

// Gesture callbacks
export interface GestureHandlers {
  onTap?: (event: GestureEvent) => void;
  onLongPress?: (event: GestureEvent) => void;
  onSwipe?: (event: GestureEvent) => void;
  onPinch?: (event: GestureEvent) => void;
  onRotate?: (event: GestureEvent) => void;
  onPan?: (event: GestureEvent) => void;
  onMultiTap?: (event: GestureEvent) => void;
  onPianoTouch?: (event: PianoTouchEvent) => void;
}

// Touch Gesture Manager
export class TouchGestureManager {
  private config: TouchGestureConfig;
  private handlers: GestureHandlers = {};
  private activeTouches: Map<number, TouchPoint> = new Map();
  private touchHistory: TouchPoint[] = [];
  private gestureStartTime: number = 0;
  private lastTapTime: number = 0;
  private tapCount: number = 0;
  private longPressTimer: number | null = null;
  private currentGesture: GestureType | null = null;
  private element: HTMLElement | null = null;

  // Piano-specific state
  private pianoKeys: Map<number, HTMLElement> = new Map();
  private activePianoNotes: Map<number, number> = new Map(); // touchId -> pitch

  constructor(element: HTMLElement, config: Partial<TouchGestureConfig> = {}) {
    this.element = element;
    this.config = {
      enabled: true,
      multiTouchEnabled: true,
      pressureSensitive: true,
      preventDefault: true,
      minTouchRadius: 10,
      maxSimultaneousTouches: 10,
      tapTimeout: 300,
      longPressTimeout: 500,
      swipeThreshold: 50,
      pinchThreshold: 10,
      ...config
    };

    if (this.config.enabled) {
      this.attachEventListeners();
      this.detectPianoKeys();
    }
  }

  private attachEventListeners(): void {
    if (!this.element) return;

    this.element.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
    this.element.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
    this.element.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });
    this.element.addEventListener('touchcancel', this.handleTouchCancel.bind(this), { passive: false });

    // Prevent context menu on long press
    this.element.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private detectPianoKeys(): void {
    if (!this.element) return;

    // Find all piano keys in the container
    const keys = this.element.querySelectorAll('[data-midi-note], [role="button"][aria-label*="key"]');
    keys.forEach((key) => {
      const midiNote = key.getAttribute('data-midi-note');
      if (midiNote) {
        this.pianoKeys.set(parseInt(midiNote), key as HTMLElement);
      }
    });
  }

  private handleTouchStart(event: TouchEvent): void {
    if (this.config.preventDefault) {
      event.preventDefault();
    }

    if (!this.config.enabled) return;

    const now = Date.now();
    this.gestureStartTime = now;

    // Process each new touch
    for (const touch of Array.from(event.changedTouches)) {
      if (this.activeTouches.size >= this.config.maxSimultaneousTouches) {
        break;
      }

      const touchPoint = this.createTouchPoint(touch, now);
      this.activeTouches.set(touch.identifier, touchPoint);
      this.touchHistory.push(touchPoint);
    }

    // Handle piano-specific touches
    this.handlePianoTouchStart(event);

    // Determine gesture type
    this.determineGesture();

    // Start long press timer for single touch
    if (this.activeTouches.size === 1 && !this.longPressTimer) {
      this.longPressTimer = window.setTimeout(() => {
        this.handleLongPress();
      }, this.config.longPressTimeout);
    }
  }

  private handleTouchMove(event: TouchEvent): void {
    if (this.config.preventDefault) {
      event.preventDefault();
    }

    if (!this.config.enabled || this.activeTouches.size === 0) return;

    const now = Date.now();

    // Update touch positions
    for (const touch of Array.from(event.changedTouches)) {
      const touchPoint = this.activeTouches.get(touch.identifier);
      if (touchPoint) {
        touchPoint.x = touch.clientX;
        touchPoint.y = touch.clientY;
        touchPoint.pressure = touch.force || 0.5;
        touchPoint.radiusX = touch.radiusX || 20;
        touchPoint.radiusY = touch.radiusY || 20;
        touchPoint.timestamp = now;
      }
    }

    // Handle piano-specific moves
    this.handlePianoTouchMove(event);

    // Clear long press timer if touch moved significantly
    if (this.longPressTimer && this.hasMoved()) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }

    // Handle ongoing gestures
    this.handleGestureMove(event);
  }

  private handleTouchEnd(event: TouchEvent): void {
    if (this.config.preventDefault) {
      event.preventDefault();
    }

    if (!this.config.enabled) return;

    const now = Date.now();

    // Remove ended touches
    for (const touch of Array.from(event.changedTouches)) {
      this.activeTouches.delete(touch.identifier);
    }

    // Handle piano-specific touches
    this.handlePianoTouchEnd(event);

    // Clear long press timer
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }

    // Handle gesture completion
    this.handleGestureEnd(event, now);

    // Clean up if no active touches
    if (this.activeTouches.size === 0) {
      this.currentGesture = null;
      this.trimTouchHistory();
    }
  }

  private handleTouchCancel(event: TouchEvent): void {
    // Treat as touch end
    this.handleTouchEnd(event);
  }

  private handlePianoTouchStart(event: TouchEvent): void {
    if (!this.handlers.onPianoTouch) return;

    const pianoNotes: PianoTouchEvent['notes'] = [];

    for (const touch of Array.from(event.changedTouches)) {
      const element = document.elementFromPoint(touch.clientX, touch.clientY) as HTMLElement;
      const pitch = this.getPianoKeyPitch(element);

      if (pitch !== null) {
        const velocity = this.calculateVelocity(touch);
        pianoNotes.push({
          pitch,
          velocity,
          touchId: touch.identifier,
          pressure: touch.force || 0.5,
          x: touch.clientX,
          y: touch.clientY
        });

        this.activePianoNotes.set(touch.identifier, pitch);
      }
    }

    if (pianoNotes.length > 0) {
      const gestureType = pianoNotes.length === 1 ? 'piano-note-start' : 'piano-chord-start';
      this.handlers.onPianoTouch({
        type: gestureType,
        notes: pianoNotes,
        timestamp: Date.now(),
        originalEvent: event
      });
    }
  }

  private handlePianoTouchMove(event: TouchEvent): void {
    // Handle sliding between piano keys
    for (const touch of Array.from(event.changedTouches)) {
      const currentPitch = this.activePianoNotes.get(touch.identifier);
      if (currentPitch === undefined) continue;

      const element = document.elementFromPoint(touch.clientX, touch.clientY) as HTMLElement;
      const newPitch = this.getPianoKeyPitch(element);

      if (newPitch !== null && newPitch !== currentPitch) {
        // End current note
        if (this.handlers.onPianoTouch) {
          this.handlers.onPianoTouch({
            type: 'piano-note-end',
            notes: [{
              pitch: currentPitch,
              velocity: 0,
              touchId: touch.identifier,
              pressure: touch.force || 0.5,
              x: touch.clientX,
              y: touch.clientY
            }],
            timestamp: Date.now(),
            originalEvent: event
          });
        }

        // Start new note
        const velocity = this.calculateVelocity(touch);
        this.activePianoNotes.set(touch.identifier, newPitch);

        if (this.handlers.onPianoTouch) {
          this.handlers.onPianoTouch({
            type: 'piano-note-start',
            notes: [{
              pitch: newPitch,
              velocity,
              touchId: touch.identifier,
              pressure: touch.force || 0.5,
              x: touch.clientX,
              y: touch.clientY
            }],
            timestamp: Date.now(),
            originalEvent: event
          });
        }
      }
    }
  }

  private handlePianoTouchEnd(event: TouchEvent): void {
    if (!this.handlers.onPianoTouch) return;

    const pianoNotes: PianoTouchEvent['notes'] = [];

    for (const touch of Array.from(event.changedTouches)) {
      const pitch = this.activePianoNotes.get(touch.identifier);
      if (pitch !== undefined) {
        pianoNotes.push({
          pitch,
          velocity: 0,
          touchId: touch.identifier,
          pressure: touch.force || 0.5,
          x: touch.clientX,
          y: touch.clientY
        });

        this.activePianoNotes.delete(touch.identifier);
      }
    }

    if (pianoNotes.length > 0) {
      const gestureType = pianoNotes.length === 1 ? 'piano-note-end' : 'piano-chord-end';
      this.handlers.onPianoTouch({
        type: gestureType,
        notes: pianoNotes,
        timestamp: Date.now(),
        originalEvent: event
      });
    }
  }

  private createTouchPoint(touch: Touch, timestamp: number): TouchPoint {
    return {
      id: touch.identifier,
      x: touch.clientX,
      y: touch.clientY,
      pressure: touch.force || 0.5,
      radiusX: touch.radiusX || 20,
      radiusY: touch.radiusY || 20,
      timestamp,
      target: touch.target as HTMLElement,
      initialX: touch.clientX,
      initialY: touch.clientY
    };
  }

  private determineGesture(): void {
    const touchCount = this.activeTouches.size;

    if (touchCount === 1) {
      this.currentGesture = 'tap'; // Will be refined based on movement/duration
    } else if (touchCount === 2) {
      this.currentGesture = 'pinch'; // Could become pan or rotate
    } else if (touchCount > 2) {
      this.currentGesture = 'multi-tap';
    }
  }

  private handleGestureMove(event: TouchEvent): void {
    if (!this.currentGesture) return;

    const touches = Array.from(this.activeTouches.values());

    switch (this.currentGesture) {
      case 'pinch':
        this.handlePinchGesture(touches);
        break;
      case 'pan':
        this.handlePanGesture(touches);
        break;
    }
  }

  private handleGestureEnd(event: TouchEvent, timestamp: number): void {
    if (this.activeTouches.size > 0) return; // Still have active touches

    const duration = timestamp - this.gestureStartTime;
    const touches = this.getRecentTouches();

    if (touches.length === 0) return;

    // Determine final gesture based on movement and timing
    if (this.currentGesture === 'tap') {
      if (duration < this.config.tapTimeout && !this.hasMoved()) {
        this.handleTap(touches, timestamp);
      } else if (this.hasMoved()) {
        this.handleSwipe(touches, duration);
      }
    }
  }

  private handleTap(touches: TouchPoint[], timestamp: number): void {
    const timeSinceLastTap = timestamp - this.lastTapTime;

    if (timeSinceLastTap < this.config.tapTimeout && this.tapCount > 0) {
      this.tapCount++;
    } else {
      this.tapCount = 1;
    }

    this.lastTapTime = timestamp;

    // Handle multi-tap after a delay
    setTimeout(() => {
      if (timestamp === this.lastTapTime) { // No newer taps
        const gestureEvent = this.createGestureEvent(
          this.tapCount === 1 ? 'tap' : 'multi-tap',
          touches,
          timestamp - this.gestureStartTime
        );

        if (this.tapCount === 1 && this.handlers.onTap) {
          this.handlers.onTap(gestureEvent);
        } else if (this.tapCount > 1 && this.handlers.onMultiTap) {
          this.handlers.onMultiTap(gestureEvent);
        }

        this.tapCount = 0;
      }
    }, this.config.tapTimeout);
  }

  private handleLongPress(): void {
    if (this.handlers.onLongPress) {
      const touches = Array.from(this.activeTouches.values());
      const gestureEvent = this.createGestureEvent('long-press', touches, this.config.longPressTimeout);
      this.handlers.onLongPress(gestureEvent);
    }
    this.longPressTimer = null;
  }

  private handleSwipe(touches: TouchPoint[], duration: number): void {
    if (!this.handlers.onSwipe || touches.length === 0) return;

    const touch = touches[0];
    const deltaX = touch.x - touch.initialX;
    const deltaY = touch.y - touch.initialY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

    if (distance < this.config.swipeThreshold) return;

    let direction: 'up' | 'down' | 'left' | 'right';
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      direction = deltaX > 0 ? 'right' : 'left';
    } else {
      direction = deltaY > 0 ? 'down' : 'up';
    }

    const velocity = {
      x: deltaX / duration,
      y: deltaY / duration
    };

    const gestureEvent = this.createGestureEvent('swipe', touches, duration);
    gestureEvent.direction = direction;
    gestureEvent.distance = distance;
    gestureEvent.velocity = velocity;

    this.handlers.onSwipe(gestureEvent);
  }

  private handlePinchGesture(touches: TouchPoint[]): void {
    if (touches.length !== 2 || !this.handlers.onPinch) return;

    const [touch1, touch2] = touches;
    const distance = this.calculateDistance(touch1, touch2);

    // Calculate scale based on initial distance
    const initialDistance = this.calculateDistance(
      { x: touch1.initialX, y: touch1.initialY } as TouchPoint,
      { x: touch2.initialX, y: touch2.initialY } as TouchPoint
    );

    const scale = distance / initialDistance;

    if (Math.abs(scale - 1) > this.config.pinchThreshold / 100) {
      const gestureEvent = this.createGestureEvent('pinch', touches, Date.now() - this.gestureStartTime);
      gestureEvent.scale = scale;
      this.handlers.onPinch(gestureEvent);
    }
  }

  private handlePanGesture(touches: TouchPoint[]): void {
    if (!this.handlers.onPan) return;

    const center = this.calculateCenter(touches);
    const initialCenter = this.calculateInitialCenter(touches);

    const deltaX = center.x - initialCenter.x;
    const deltaY = center.y - initialCenter.y;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

    const gestureEvent = this.createGestureEvent('pan', touches, Date.now() - this.gestureStartTime);
    gestureEvent.distance = distance;
    gestureEvent.velocity = {
      x: deltaX / (Date.now() - this.gestureStartTime),
      y: deltaY / (Date.now() - this.gestureStartTime)
    };

    this.handlers.onPan(gestureEvent);
  }

  private getPianoKeyPitch(element: HTMLElement | null): number | null {
    if (!element) return null;

    // Look for data attribute
    const midiNote = element.getAttribute('data-midi-note');
    if (midiNote) return parseInt(midiNote);

    // Look for aria-label containing MIDI information
    const ariaLabel = element.getAttribute('aria-label');
    if (ariaLabel) {
      const midiMatch = ariaLabel.match(/MIDI (\d+)/);
      if (midiMatch) return parseInt(midiMatch[1]);
    }

    // Check parent elements
    const parent = element.closest('[data-midi-note]');
    if (parent) {
      const parentMidi = parent.getAttribute('data-midi-note');
      if (parentMidi) return parseInt(parentMidi);
    }

    return null;
  }

  private calculateVelocity(touch: Touch): number {
    const pressure = this.config.pressureSensitive ? (touch.force || 0.5) : 0.7;
    return Math.round(Math.max(1, Math.min(127, pressure * 127)));
  }

  private calculateDistance(touch1: TouchPoint, touch2: TouchPoint): number {
    const deltaX = touch2.x - touch1.x;
    const deltaY = touch2.y - touch1.y;
    return Math.sqrt(deltaX * deltaX + deltaY * deltaY);
  }

  private calculateCenter(touches: TouchPoint[]): { x: number; y: number } {
    const sumX = touches.reduce((sum, touch) => sum + touch.x, 0);
    const sumY = touches.reduce((sum, touch) => sum + touch.y, 0);
    return {
      x: sumX / touches.length,
      y: sumY / touches.length
    };
  }

  private calculateInitialCenter(touches: TouchPoint[]): { x: number; y: number } {
    const sumX = touches.reduce((sum, touch) => sum + touch.initialX, 0);
    const sumY = touches.reduce((sum, touch) => sum + touch.initialY, 0);
    return {
      x: sumX / touches.length,
      y: sumY / touches.length
    };
  }

  private hasMoved(threshold: number = 10): boolean {
    return Array.from(this.activeTouches.values()).some(touch => {
      const deltaX = touch.x - touch.initialX;
      const deltaY = touch.y - touch.initialY;
      return Math.sqrt(deltaX * deltaX + deltaY * deltaY) > threshold;
    });
  }

  private getRecentTouches(maxAge: number = 1000): TouchPoint[] {
    const cutoff = Date.now() - maxAge;
    return this.touchHistory.filter(touch => touch.timestamp > cutoff);
  }

  private trimTouchHistory(): void {
    const cutoff = Date.now() - 5000; // Keep last 5 seconds
    this.touchHistory = this.touchHistory.filter(touch => touch.timestamp > cutoff);
  }

  private createGestureEvent(type: GestureType, touches: TouchPoint[], duration: number): GestureEvent {
    return {
      type,
      touches: [...touches],
      center: this.calculateCenter(touches),
      duration,
      target: touches[0]?.target || null
    };
  }

  // Public API
  public setHandlers(handlers: Partial<GestureHandlers>): void {
    this.handlers = { ...this.handlers, ...handlers };
  }

  public enable(): void {
    this.config.enabled = true;
  }

  public disable(): void {
    this.config.enabled = false;
    this.cleanup();
  }

  public setMultiTouch(enabled: boolean): void {
    this.config.multiTouchEnabled = enabled;
  }

  public setPressureSensitive(enabled: boolean): void {
    this.config.pressureSensitive = enabled;
  }

  private cleanup(): void {
    this.activeTouches.clear();
    this.activePianoNotes.clear();
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  public destroy(): void {
    this.cleanup();
    if (this.element) {
      this.element.removeEventListener('touchstart', this.handleTouchStart);
      this.element.removeEventListener('touchmove', this.handleTouchMove);
      this.element.removeEventListener('touchend', this.handleTouchEnd);
      this.element.removeEventListener('touchcancel', this.handleTouchCancel);
    }
  }
}

// React hook for touch gestures
export function useTouchGestures(
  elementRef: React.RefObject<HTMLElement>,
  handlers: Partial<GestureHandlers>,
  config?: Partial<TouchGestureConfig>
) {
  const managerRef = useRef<TouchGestureManager | null>(null);

  useEffect(() => {
    if (elementRef.current) {
      managerRef.current = new TouchGestureManager(elementRef.current, config);
      managerRef.current.setHandlers(handlers);
    }

    return () => {
      if (managerRef.current) {
        managerRef.current.destroy();
      }
    };
  }, [elementRef.current]);

  // Update handlers when they change
  useEffect(() => {
    if (managerRef.current) {
      managerRef.current.setHandlers(handlers);
    }
  }, [handlers]);

  return {
    manager: managerRef.current,
    enable: () => managerRef.current?.enable(),
    disable: () => managerRef.current?.disable(),
    setMultiTouch: (enabled: boolean) => managerRef.current?.setMultiTouch(enabled),
    setPressureSensitive: (enabled: boolean) => managerRef.current?.setPressureSensitive(enabled)
  };
}

// Hook specifically for piano keyboard touches
export function usePianoTouchGestures(
  keyboardRef: React.RefObject<HTMLElement>,
  onNoteStart: (pitch: number, velocity: number, touchId: number) => void,
  onNoteEnd: (pitch: number, touchId: number) => void,
  config?: Partial<TouchGestureConfig>
) {
  const pianoTouchHandler = useCallback((event: PianoTouchEvent) => {
    event.notes.forEach(note => {
      if (event.type === 'piano-note-start' || event.type === 'piano-chord-start') {
        onNoteStart(note.pitch, note.velocity, note.touchId);
      } else {
        onNoteEnd(note.pitch, note.touchId);
      }
    });
  }, [onNoteStart, onNoteEnd]);

  return useTouchGestures(
    keyboardRef,
    { onPianoTouch: pianoTouchHandler },
    {
      multiTouchEnabled: true,
      pressureSensitive: true,
      preventDefault: true,
      ...config
    }
  );
}

export default TouchGestureManager;