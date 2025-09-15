import { useCallback, useEffect, useRef, useState } from 'preact/hooks';

interface PianoKeyboardProps {
  onNoteStart?: (pitch: number, velocity: number) => void;
  onNoteEnd?: (pitch: number) => void;
  className?: string;
  startNote?: number; // MIDI note number (default: 21 - A0)
  endNote?: number; // MIDI note number (default: 108 - C8)
}

interface KeyInfo {
  pitch: number;
  isBlack: boolean;
  octave: number;
  noteName: string;
  isPressed: boolean;
}

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BLACK_KEY_POSITIONS = [1, 3, 6, 8, 10]; // Positions of black keys in octave

export function PianoKeyboard({
  onNoteStart,
  onNoteEnd,
  className = '',
  startNote = 21, // A0
  endNote = 108 // C8
}: PianoKeyboardProps) {
  const [pressedKeys, setPressedKeys] = useState<Set<number>>(new Set());
  const [touchKeys, setTouchKeys] = useState<Map<number, number>>(new Map()); // touchId -> pitch
  const keyboardRef = useRef<HTMLDivElement>(null);

  // Generate all keys from startNote to endNote
  const keys: KeyInfo[] = [];
  for (let pitch = startNote; pitch <= endNote; pitch++) {
    const noteIndex = (pitch - 12) % 12; // C = 0, C# = 1, etc.
    const octave = Math.floor((pitch - 12) / 12);
    const isBlack = BLACK_KEY_POSITIONS.includes(noteIndex);

    keys.push({
      pitch,
      isBlack,
      octave,
      noteName: NOTES[noteIndex],
      isPressed: pressedKeys.has(pitch)
    });
  }

  const handleNoteStart = useCallback((pitch: number, velocity: number = 127) => {
    if (!pressedKeys.has(pitch)) {
      setPressedKeys(prev => new Set(prev).add(pitch));
      onNoteStart?.(pitch, velocity);
    }
  }, [pressedKeys, onNoteStart]);

  const handleNoteEnd = useCallback((pitch: number) => {
    if (pressedKeys.has(pitch)) {
      setPressedKeys(prev => {
        const newSet = new Set(prev);
        newSet.delete(pitch);
        return newSet;
      });
      onNoteEnd?.(pitch);
    }
  }, [pressedKeys, onNoteEnd]);

  // Mouse/touch handlers
  const handlePointerDown = useCallback((e: PointerEvent, pitch: number) => {
    e.preventDefault();
    const velocity = Math.min(127, Math.max(1, Math.floor(e.pressure * 127) || 64));
    handleNoteStart(pitch, velocity);

    // Capture pointer for drag events
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, [handleNoteStart]);

  const handlePointerUp = useCallback((e: PointerEvent, pitch: number) => {
    e.preventDefault();
    handleNoteEnd(pitch);

    // Release pointer capture
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  }, [handleNoteEnd]);

  const handlePointerEnter = useCallback((e: PointerEvent, pitch: number) => {
    // Only trigger if pointer is down (dragging)
    if (e.buttons > 0) {
      const velocity = Math.min(127, Math.max(1, Math.floor(e.pressure * 127) || 64));
      handleNoteStart(pitch, velocity);
    }
  }, [handleNoteStart]);

  const handlePointerLeave = useCallback((e: PointerEvent, pitch: number) => {
    // Only trigger if pointer is down (dragging)
    if (e.buttons > 0) {
      handleNoteEnd(pitch);
    }
  }, [handleNoteEnd]);

  // Touch handlers for multi-touch support
  const handleTouchStart = useCallback((e: TouchEvent, pitch: number) => {
    e.preventDefault();
    const touch = e.changedTouches[0];
    setTouchKeys(prev => new Map(prev).set(touch.identifier, pitch));

    const velocity = Math.min(127, Math.max(1, Math.floor((touch.force || 0.5) * 127)));
    handleNoteStart(pitch, velocity);
  }, [handleNoteStart]);

  const handleTouchEnd = useCallback((e: TouchEvent) => {
    e.preventDefault();
    for (const touch of Array.from(e.changedTouches)) {
      const pitch = touchKeys.get(touch.identifier);
      if (pitch !== undefined) {
        handleNoteEnd(pitch);
        setTouchKeys(prev => {
          const newMap = new Map(prev);
          newMap.delete(touch.identifier);
          return newMap;
        });
      }
    }
  }, [handleNoteEnd, touchKeys]);

  // Keyboard event handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Default key mappings (can be expanded)
      const keyMap: Record<string, number> = {
        'KeyA': 60, // C4
        'KeyW': 61, // C#4
        'KeyS': 62, // D4
        'KeyE': 63, // D#4
        'KeyD': 64, // E4
        'KeyF': 65, // F4
        'KeyT': 66, // F#4
        'KeyG': 67, // G4
        'KeyY': 68, // G#4
        'KeyH': 69, // A4
        'KeyU': 70, // A#4
        'KeyJ': 71, // B4
      };

      const pitch = keyMap[e.code];
      if (pitch && !e.repeat) {
        handleNoteStart(pitch, 100);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const keyMap: Record<string, number> = {
        'KeyA': 60, 'KeyW': 61, 'KeyS': 62, 'KeyE': 63, 'KeyD': 64, 'KeyF': 65,
        'KeyT': 66, 'KeyG': 67, 'KeyY': 68, 'KeyH': 69, 'KeyU': 70, 'KeyJ': 71,
      };

      const pitch = keyMap[e.code];
      if (pitch) {
        handleNoteEnd(pitch);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleNoteStart, handleNoteEnd]);

  // Render white keys
  const whiteKeys = keys.filter(key => !key.isBlack);
  const blackKeys = keys.filter(key => key.isBlack);

  const getKeyLabel = (key: KeyInfo): string => {
    if (key.pitch === 60) return 'C4'; // Middle C
    if (key.pitch % 12 === 0) return `${key.noteName}${key.octave}`; // Show octave on C notes
    return key.noteName;
  };

  const getWhiteKeyPosition = (key: KeyInfo): number => {
    // Calculate position based on white key index
    const whiteKeyIndex = whiteKeys.findIndex(k => k.pitch === key.pitch);
    return whiteKeyIndex * (100 / whiteKeys.length);
  };

  const getBlackKeyPosition = (key: KeyInfo): number => {
    // Position black keys between white keys
    const whiteKeyWidth = 100 / whiteKeys.length;
    const noteInOctave = (key.pitch - 12) % 12;
    const octaveStart = Math.floor((key.pitch - 12) / 12);
    const whiteKeysBeforeOctave = whiteKeys.filter(k => Math.floor((k.pitch - 12) / 12) < octaveStart).length;

    let whiteKeyOffset = 0;
    switch (noteInOctave) {
      case 1: whiteKeyOffset = 0.7; break; // C#
      case 3: whiteKeyOffset = 1.3; break; // D#
      case 6: whiteKeyOffset = 2.3; break; // F#
      case 8: whiteKeyOffset = 2.9; break; // G#
      case 10: whiteKeyOffset = 3.5; break; // A#
    }

    const octaveWhiteKeys = 7; // 7 white keys per octave
    const basePosition = (whiteKeysBeforeOctave + whiteKeyOffset) * whiteKeyWidth;

    return Math.min(95, Math.max(1, basePosition)); // Clamp to valid range
  };

  return (
    <div
      ref={keyboardRef}
      className={`relative select-none touch-none ${className}`}
      style={{ height: '200px' }}
      role="application"
      aria-label="Piano keyboard"
      tabIndex={0}
    >
      {/* White keys */}
      <div className="absolute inset-0 flex">
        {whiteKeys.map((key) => (
          <button
            key={key.pitch}
            className={`
              flex-1 border border-gray-300 bg-white hover:bg-gray-50 transition-colors
              flex items-end justify-center pb-4 text-xs font-medium text-gray-600
              ${key.isPressed ? 'bg-blue-200' : ''}
              focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-inset
            `}
            onPointerDown={(e) => handlePointerDown(e as any, key.pitch)}
            onPointerUp={(e) => handlePointerUp(e as any, key.pitch)}
            onPointerEnter={(e) => handlePointerEnter(e as any, key.pitch)}
            onPointerLeave={(e) => handlePointerLeave(e as any, key.pitch)}
            onTouchStart={(e) => handleTouchStart(e as any, key.pitch)}
            onTouchEnd={handleTouchEnd}
            aria-label={`${key.noteName}${key.octave} (MIDI ${key.pitch})`}
            aria-pressed={key.isPressed}
          >
            {getKeyLabel(key)}
          </button>
        ))}
      </div>

      {/* Black keys */}
      <div className="absolute inset-0 pointer-events-none">
        {blackKeys.map((key) => (
          <button
            key={key.pitch}
            className={`
              absolute pointer-events-auto
              bg-gray-800 hover:bg-gray-700 text-white text-xs
              transition-colors border-b-2 border-gray-900
              ${key.isPressed ? 'bg-blue-600' : ''}
              focus:outline-none focus:ring-2 focus:ring-blue-400
            `}
            style={{
              left: `${getBlackKeyPosition(key)}%`,
              width: `${100 / whiteKeys.length * 0.6}%`,
              height: '65%',
              zIndex: 10
            }}
            onPointerDown={(e) => handlePointerDown(e as any, key.pitch)}
            onPointerUp={(e) => handlePointerUp(e as any, key.pitch)}
            onPointerEnter={(e) => handlePointerEnter(e as any, key.pitch)}
            onPointerLeave={(e) => handlePointerLeave(e as any, key.pitch)}
            onTouchStart={(e) => handleTouchStart(e as any, key.pitch)}
            onTouchEnd={handleTouchEnd}
            aria-label={`${key.noteName}${key.octave} (MIDI ${key.pitch})`}
            aria-pressed={key.isPressed}
          />
        ))}
      </div>
    </div>
  );
}