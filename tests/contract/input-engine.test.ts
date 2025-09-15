import { describe, it, expect, beforeEach, vi } from 'vitest';
import type {
  InputEngine,
  MIDIEngine,
  TouchEngine,
  KeyMapping,
  MIDIDevice,
  InputEvent,
  MIDIInputEvent,
  TouchInputEvent
} from '../../specs/001-build-a-browser/contracts/input';

describe('InputEngine Contract', () => {
  let inputEngine: InputEngine;

  beforeEach(() => {
    // This will fail until we implement InputEngine
    inputEngine = {} as InputEngine;
  });

  describe('Initialization', () => {
    it('should initialize input engine', async () => {
      await expect(inputEngine.initialize()).resolves.toBeUndefined();
    });

    it('should destroy input engine', async () => {
      await expect(inputEngine.destroy()).resolves.toBeUndefined();
    });
  });

  describe('Event Handling', () => {
    it('should add event listener', () => {
      const handler = vi.fn();
      expect(() => {
        inputEngine.addEventListener('note-on', handler);
      }).not.toThrow();
    });

    it('should remove event listener', () => {
      const handler = vi.fn();
      expect(() => {
        inputEngine.removeEventListener('note-on', handler);
      }).not.toThrow();
    });
  });

  describe('Key Mapping Configuration', () => {
    const mockKeyMappings: KeyMapping[] = [
      { keyCode: 'KeyA', pianoKey: 60, isCustom: true, displayName: 'A' },
      { keyCode: 'KeyS', pianoKey: 62, isCustom: true, displayName: 'S' }
    ];

    it('should set key mappings', async () => {
      await expect(inputEngine.setKeyMapping(mockKeyMappings)).resolves.toBeUndefined();
    });

    it('should get key mappings', () => {
      const mappings = inputEngine.getKeyMapping();
      expect(Array.isArray(mappings)).toBe(true);
    });

    it('should reset key mappings to defaults', async () => {
      await expect(inputEngine.resetKeyMapping()).resolves.toBeUndefined();
    });

    it('should validate key mappings structure', async () => {
      const invalidMappings = [
        { keyCode: '', pianoKey: 60, isCustom: false, displayName: 'A' }
      ];
      // @ts-expect-error Testing invalid input
      await expect(inputEngine.setKeyMapping(invalidMappings)).rejects.toThrow();
    });
  });
});

describe('MIDIEngine Contract', () => {
  let midiEngine: MIDIEngine;

  beforeEach(() => {
    // This will fail until we implement MIDIEngine
    midiEngine = {} as MIDIEngine;
  });

  describe('MIDI Device Management', () => {
    it('should initialize MIDI engine', async () => {
      await expect(midiEngine.initialize()).resolves.toBeUndefined();
    });

    it('should get available MIDI devices', async () => {
      const devices = await midiEngine.getAvailableDevices();
      expect(Array.isArray(devices)).toBe(true);
    });

    it('should connect to MIDI device', async () => {
      await expect(midiEngine.connectDevice('test-device-id')).resolves.toBeUndefined();
    });

    it('should disconnect from MIDI device', async () => {
      await expect(midiEngine.disconnectDevice('test-device-id')).resolves.toBeUndefined();
    });

    it('should handle invalid device ids', async () => {
      await expect(midiEngine.connectDevice('')).rejects.toThrow();
      await expect(midiEngine.disconnectDevice('')).rejects.toThrow();
    });
  });

  describe('MIDI Event Handling', () => {
    it('should add MIDI event listener', () => {
      const handler = vi.fn();
      expect(() => {
        midiEngine.addEventListener(handler);
      }).not.toThrow();
    });

    it('should remove MIDI event listener', () => {
      const handler = vi.fn();
      expect(() => {
        midiEngine.removeEventListener(handler);
      }).not.toThrow();
    });
  });

  describe('Device Information Validation', () => {
    it('should return properly structured device information', async () => {
      const devices = await midiEngine.getAvailableDevices();
      devices.forEach(device => {
        expect(device).toHaveProperty('id');
        expect(device).toHaveProperty('name');
        expect(device).toHaveProperty('manufacturer');
        expect(device).toHaveProperty('type');
        expect(device).toHaveProperty('state');
        expect(['input', 'output'].includes(device.type)).toBe(true);
        expect(['connected', 'disconnected'].includes(device.state)).toBe(true);
      });
    });
  });
});

describe('TouchEngine Contract', () => {
  let touchEngine: TouchEngine;
  let mockContainer: HTMLElement;

  beforeEach(() => {
    // This will fail until we implement TouchEngine
    touchEngine = {} as TouchEngine;
    mockContainer = document.createElement('div');
  });

  describe('Touch Configuration', () => {
    it('should initialize with container element', async () => {
      await expect(touchEngine.initialize(mockContainer)).resolves.toBeUndefined();
    });

    it('should enable/disable multi-touch', async () => {
      await expect(touchEngine.setMultiTouchEnabled(true)).resolves.toBeUndefined();
      await expect(touchEngine.setMultiTouchEnabled(false)).resolves.toBeUndefined();
    });

    it('should enable/disable pressure sensitivity', async () => {
      await expect(touchEngine.setPressureSensitive(true)).resolves.toBeUndefined();
      await expect(touchEngine.setPressureSensitive(false)).resolves.toBeUndefined();
    });
  });

  describe('Touch Event Handling', () => {
    it('should add touch event listener', () => {
      const handler = vi.fn();
      expect(() => {
        touchEngine.addEventListener(handler);
      }).not.toThrow();
    });

    it('should remove touch event listener', () => {
      const handler = vi.fn();
      expect(() => {
        touchEngine.removeEventListener(handler);
      }).not.toThrow();
    });
  });

  describe('Error Handling', () => {
    it('should handle null container element', async () => {
      // @ts-expect-error Testing invalid input
      await expect(touchEngine.initialize(null)).rejects.toThrow();
    });
  });
});

describe('Event Type Validation', () => {
  it('should validate InputEvent structure', () => {
    const mockInputEvent: InputEvent = {
      type: 'note-on',
      source: 'keyboard',
      pitch: 60,
      velocity: 127,
      timestamp: Date.now()
    };

    expect(mockInputEvent).toHaveProperty('type');
    expect(mockInputEvent).toHaveProperty('source');
    expect(mockInputEvent).toHaveProperty('pitch');
    expect(mockInputEvent).toHaveProperty('velocity');
    expect(mockInputEvent).toHaveProperty('timestamp');

    expect(['note-on', 'note-off', 'sustain-on', 'sustain-off'].includes(mockInputEvent.type)).toBe(true);
    expect(['keyboard', 'mouse', 'midi', 'touch'].includes(mockInputEvent.source)).toBe(true);
    expect(mockInputEvent.pitch >= 21 && mockInputEvent.pitch <= 108).toBe(true);
    expect(mockInputEvent.velocity >= 0 && mockInputEvent.velocity <= 127).toBe(true);
  });

  it('should validate MIDIInputEvent structure', () => {
    const mockMIDIEvent: MIDIInputEvent = {
      type: 'note-on',
      pitch: 60,
      velocity: 127,
      channel: 0,
      timestamp: Date.now(),
      device: {
        id: 'test-device',
        name: 'Test MIDI Device',
        manufacturer: 'Test Corp',
        type: 'input',
        state: 'connected'
      }
    };

    expect(mockMIDIEvent).toHaveProperty('type');
    expect(mockMIDIEvent).toHaveProperty('pitch');
    expect(mockMIDIEvent).toHaveProperty('velocity');
    expect(mockMIDIEvent).toHaveProperty('channel');
    expect(mockMIDIEvent).toHaveProperty('timestamp');
    expect(mockMIDIEvent).toHaveProperty('device');

    expect(['note-on', 'note-off'].includes(mockMIDIEvent.type)).toBe(true);
    expect(mockMIDIEvent.channel >= 0 && mockMIDIEvent.channel <= 15).toBe(true);
  });

  it('should validate TouchInputEvent structure', () => {
    const mockTouchEvent: TouchInputEvent = {
      type: 'touch-start',
      pitch: 60,
      velocity: 127,
      pressure: 0.5,
      x: 100,
      y: 50,
      touchId: 1,
      timestamp: Date.now()
    };

    expect(mockTouchEvent).toHaveProperty('type');
    expect(mockTouchEvent).toHaveProperty('pitch');
    expect(mockTouchEvent).toHaveProperty('velocity');
    expect(mockTouchEvent).toHaveProperty('pressure');
    expect(mockTouchEvent).toHaveProperty('x');
    expect(mockTouchEvent).toHaveProperty('y');
    expect(mockTouchEvent).toHaveProperty('touchId');
    expect(mockTouchEvent).toHaveProperty('timestamp');

    expect(['touch-start', 'touch-end', 'touch-move'].includes(mockTouchEvent.type)).toBe(true);
    expect(mockTouchEvent.pressure >= 0 && mockTouchEvent.pressure <= 1).toBe(true);
  });
});