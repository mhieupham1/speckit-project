// Accessibility Utilities - ARIA labels and roles for piano interface
// Date: 2025-09-14
// Phase: Phase 3.7

// Piano key note names for accessibility
export const NOTE_NAMES = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'
];

// ARIA roles for different interface elements
export const ARIA_ROLES = {
  PIANO_KEYBOARD: 'application',
  PIANO_KEY: 'button',
  AUDIO_CONTROLS: 'group',
  METRONOME: 'group',
  LESSON_INTERFACE: 'main',
  SETTINGS_PANEL: 'dialog',
  NAVIGATION: 'navigation',
  MAIN_CONTENT: 'main',
  COMPLEMENTARY: 'complementary',
  STATUS: 'status',
  ALERT: 'alert',
  LOG: 'log',
  SLIDER: 'slider',
  BUTTON: 'button',
  TAB: 'tab',
  TABPANEL: 'tabpanel',
  TABLIST: 'tablist'
} as const;

// ARIA properties for enhanced accessibility
export interface AriaAttributes {
  role?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'aria-expanded'?: boolean;
  'aria-pressed'?: boolean;
  'aria-selected'?: boolean;
  'aria-checked'?: boolean;
  'aria-disabled'?: boolean;
  'aria-hidden'?: boolean;
  'aria-live'?: 'off' | 'polite' | 'assertive';
  'aria-atomic'?: boolean;
  'aria-relevant'?: string;
  'aria-busy'?: boolean;
  'aria-current'?: boolean | 'page' | 'step' | 'location' | 'date' | 'time';
  'aria-valuemin'?: number;
  'aria-valuemax'?: number;
  'aria-valuenow'?: number;
  'aria-valuetext'?: string;
  'aria-orientation'?: 'horizontal' | 'vertical';
  'aria-controls'?: string;
  'aria-owns'?: string;
  'aria-activedescendant'?: string;
  'aria-setsize'?: number;
  'aria-posinset'?: number;
  tabIndex?: number;
}

// Convert MIDI note number to note name with octave
export function getMIDINoteName(midiNumber: number): string {
  if (midiNumber < 0 || midiNumber > 127) {
    return 'Unknown';
  }

  const noteIndex = midiNumber % 12;
  const octave = Math.floor(midiNumber / 12) - 1;
  return `${NOTE_NAMES[noteIndex]}${octave}`;
}

// Get comprehensive aria-label for piano keys
export function getPianoKeyAriaLabel(
  midiNumber: number,
  isPressed: boolean = false,
  keyMapping?: string
): string {
  const noteName = getMIDINoteName(midiNumber);
  const keyType = NOTE_NAMES[midiNumber % 12].includes('#') ? 'sharp' : 'natural';

  let label = `${noteName}, ${keyType} key`;

  if (keyMapping) {
    label += `, keyboard shortcut ${keyMapping}`;
  }

  if (isPressed) {
    label += ', currently pressed';
  }

  return label;
}

// Get aria attributes for piano key
export function getPianoKeyAriaAttributes(
  midiNumber: number,
  isPressed: boolean = false,
  keyMapping?: string
): AriaAttributes {
  return {
    role: ARIA_ROLES.PIANO_KEY,
    'aria-label': getPianoKeyAriaLabel(midiNumber, isPressed, keyMapping),
    'aria-pressed': isPressed,
    tabIndex: 0
  };
}

// Get aria attributes for the entire piano keyboard
export function getPianoKeyboardAriaAttributes(): AriaAttributes {
  return {
    role: ARIA_ROLES.PIANO_KEYBOARD,
    'aria-label': 'Piano keyboard with 88 keys from A0 to C8',
    'aria-description': 'Use mouse, touch, or keyboard shortcuts to play notes. Arrow keys to navigate between keys.',
    tabIndex: 0
  };
}

// Get aria attributes for audio controls
export function getAudioControlAriaAttributes(
  controlType: 'record' | 'play' | 'stop' | 'pause' | 'volume',
  isActive: boolean = false,
  value?: number
): AriaAttributes {
  const baseAttributes: AriaAttributes = {
    role: ARIA_ROLES.BUTTON,
    tabIndex: 0
  };

  switch (controlType) {
    case 'record':
      return {
        ...baseAttributes,
        'aria-label': isActive ? 'Stop recording' : 'Start recording',
        'aria-pressed': isActive
      };
    case 'play':
      return {
        ...baseAttributes,
        'aria-label': isActive ? 'Pause playback' : 'Start playback',
        'aria-pressed': isActive
      };
    case 'stop':
      return {
        ...baseAttributes,
        'aria-label': 'Stop playback'
      };
    case 'pause':
      return {
        ...baseAttributes,
        'aria-label': isActive ? 'Resume' : 'Pause',
        'aria-pressed': isActive
      };
    case 'volume':
      return {
        role: ARIA_ROLES.SLIDER,
        'aria-label': 'Volume control',
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': value ? Math.round(value * 100) : 0,
        'aria-valuetext': `${value ? Math.round(value * 100) : 0} percent`,
        'aria-orientation': 'horizontal',
        tabIndex: 0
      };
    default:
      return baseAttributes;
  }
}

// Get aria attributes for metronome controls
export function getMetronomeAriaAttributes(
  controlType: 'start-stop' | 'tempo' | 'volume' | 'sound-type',
  isRunning: boolean = false,
  value?: number | string
): AriaAttributes {
  switch (controlType) {
    case 'start-stop':
      return {
        role: ARIA_ROLES.BUTTON,
        'aria-label': isRunning ? 'Stop metronome' : 'Start metronome',
        'aria-pressed': isRunning,
        tabIndex: 0
      };
    case 'tempo':
      return {
        role: ARIA_ROLES.SLIDER,
        'aria-label': 'Metronome tempo in beats per minute',
        'aria-valuemin': 30,
        'aria-valuemax': 300,
        'aria-valuenow': value as number,
        'aria-valuetext': `${value} beats per minute`,
        'aria-orientation': 'horizontal',
        tabIndex: 0
      };
    case 'volume':
      return {
        role: ARIA_ROLES.SLIDER,
        'aria-label': 'Metronome volume',
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': value ? Math.round((value as number) * 100) : 0,
        'aria-valuetext': `${value ? Math.round((value as number) * 100) : 0} percent`,
        'aria-orientation': 'horizontal',
        tabIndex: 0
      };
    case 'sound-type':
      return {
        role: 'combobox',
        'aria-label': 'Metronome sound type',
        'aria-expanded': false,
        tabIndex: 0
      };
    default:
      return { tabIndex: 0 };
  }
}

// Get aria attributes for lesson interface
export function getLessonAriaAttributes(
  componentType: 'lesson-card' | 'lesson-progress' | 'exercise' | 'answer-option',
  props?: {
    lessonTitle?: string;
    difficulty?: number;
    isSelected?: boolean;
    isCompleted?: boolean;
    progress?: number;
    exerciseType?: string;
    isCorrect?: boolean;
  }
): AriaAttributes {
  const { lessonTitle, difficulty, isSelected, isCompleted, progress, exerciseType, isCorrect } = props || {};

  switch (componentType) {
    case 'lesson-card':
      return {
        role: ARIA_ROLES.BUTTON,
        'aria-label': `${lessonTitle}, difficulty level ${difficulty}${isCompleted ? ', completed' : ''}${isSelected ? ', selected' : ''}`,
        'aria-pressed': isSelected,
        tabIndex: 0
      };
    case 'lesson-progress':
      return {
        role: 'progressbar',
        'aria-label': 'Lesson progress',
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': progress || 0,
        'aria-valuetext': `${progress || 0} percent complete`
      };
    case 'exercise':
      return {
        role: ARIA_ROLES.MAIN,
        'aria-label': `${exerciseType} exercise`,
        'aria-live': 'polite'
      };
    case 'answer-option':
      return {
        role: ARIA_ROLES.BUTTON,
        'aria-label': `Answer option${isCorrect !== undefined ? (isCorrect ? ', correct' : ', incorrect') : ''}`,
        tabIndex: 0
      };
    default:
      return { tabIndex: 0 };
  }
}

// Get aria attributes for settings panel
export function getSettingsAriaAttributes(
  componentType: 'panel' | 'tab' | 'tabpanel' | 'toggle' | 'slider' | 'select',
  props?: {
    label?: string;
    isSelected?: boolean;
    isExpanded?: boolean;
    value?: number | string | boolean;
    min?: number;
    max?: number;
    options?: string[];
  }
): AriaAttributes {
  const { label, isSelected, isExpanded, value, min, max } = props || {};

  switch (componentType) {
    case 'panel':
      return {
        role: ARIA_ROLES.SETTINGS_PANEL,
        'aria-label': 'Application settings',
        'aria-modal': 'true',
        tabIndex: -1
      };
    case 'tab':
      return {
        role: ARIA_ROLES.TAB,
        'aria-label': label,
        'aria-selected': isSelected,
        tabIndex: isSelected ? 0 : -1
      };
    case 'tabpanel':
      return {
        role: ARIA_ROLES.TABPANEL,
        'aria-label': `${label} settings`,
        tabIndex: 0
      };
    case 'toggle':
      return {
        role: 'switch',
        'aria-label': label,
        'aria-checked': value as boolean,
        tabIndex: 0
      };
    case 'slider':
      return {
        role: ARIA_ROLES.SLIDER,
        'aria-label': label,
        'aria-valuemin': min || 0,
        'aria-valuemax': max || 100,
        'aria-valuenow': value as number,
        'aria-orientation': 'horizontal',
        tabIndex: 0
      };
    case 'select':
      return {
        role: 'combobox',
        'aria-label': label,
        'aria-expanded': isExpanded,
        tabIndex: 0
      };
    default:
      return { tabIndex: 0 };
  }
}

// Get aria attributes for navigation elements
export function getNavigationAriaAttributes(
  componentType: 'nav' | 'menu' | 'menuitem' | 'sidebar' | 'tab-bar',
  props?: {
    label?: string;
    isSelected?: boolean;
    isExpanded?: boolean;
    hasPopup?: boolean;
  }
): AriaAttributes {
  const { label, isSelected, isExpanded, hasPopup } = props || {};

  switch (componentType) {
    case 'nav':
      return {
        role: ARIA_ROLES.NAVIGATION,
        'aria-label': label || 'Main navigation'
      };
    case 'menu':
      return {
        role: 'menu',
        'aria-label': label || 'Navigation menu',
        'aria-expanded': isExpanded
      };
    case 'menuitem':
      return {
        role: 'menuitem',
        'aria-label': label,
        'aria-selected': isSelected,
        'aria-haspopup': hasPopup,
        tabIndex: 0
      };
    case 'sidebar':
      return {
        role: ARIA_ROLES.COMPLEMENTARY,
        'aria-label': label || 'Sidebar navigation',
        'aria-expanded': isExpanded
      };
    case 'tab-bar':
      return {
        role: ARIA_ROLES.TABLIST,
        'aria-label': label || 'Tab navigation'
      };
    default:
      return { tabIndex: 0 };
  }
}

// Get aria attributes for status and feedback elements
export function getStatusAriaAttributes(
  componentType: 'status' | 'alert' | 'log' | 'live-region',
  props?: {
    message?: string;
    priority?: 'polite' | 'assertive';
    isImportant?: boolean;
  }
): AriaAttributes {
  const { message, priority = 'polite', isImportant } = props || {};

  switch (componentType) {
    case 'status':
      return {
        role: ARIA_ROLES.STATUS,
        'aria-label': message || 'Status information',
        'aria-live': priority
      };
    case 'alert':
      return {
        role: ARIA_ROLES.ALERT,
        'aria-label': message || 'Important alert',
        'aria-live': 'assertive',
        'aria-atomic': true
      };
    case 'log':
      return {
        role: ARIA_ROLES.LOG,
        'aria-label': message || 'Activity log',
        'aria-live': 'polite',
        'aria-relevant': 'additions'
      };
    case 'live-region':
      return {
        'aria-live': priority,
        'aria-atomic': isImportant,
        'aria-relevant': 'additions text'
      };
    default:
      return {};
  }
}

// Utility to apply aria attributes to DOM elements
export function applyAriaAttributes(element: HTMLElement, attributes: AriaAttributes): void {
  Object.entries(attributes).forEach(([key, value]) => {
    if (value !== undefined) {
      if (key === 'tabIndex') {
        element.tabIndex = value as number;
      } else {
        element.setAttribute(key, String(value));
      }
    }
  });
}

// Create an accessible description for complex UI states
export function createAccessibleDescription(components: {
  playingNotes?: number[];
  isRecording?: boolean;
  isPlaying?: boolean;
  metronomeRunning?: boolean;
  currentLesson?: string;
}): string {
  const { playingNotes = [], isRecording, isPlaying, metronomeRunning, currentLesson } = components;

  const descriptions = [];

  if (playingNotes.length > 0) {
    const noteNames = playingNotes.map(note => getMIDINoteName(note)).join(', ');
    descriptions.push(`Playing notes: ${noteNames}`);
  }

  if (isRecording) {
    descriptions.push('Recording in progress');
  }

  if (isPlaying) {
    descriptions.push('Audio playback active');
  }

  if (metronomeRunning) {
    descriptions.push('Metronome running');
  }

  if (currentLesson) {
    descriptions.push(`Current lesson: ${currentLesson}`);
  }

  return descriptions.length > 0
    ? descriptions.join('. ') + '.'
    : 'Piano learning tool ready';
}

// Accessibility preferences and utilities
export interface AccessibilityPreferences {
  reduceMotion: boolean;
  highContrast: boolean;
  largeText: boolean;
  screenReaderOptimized: boolean;
  keyboardNavigation: boolean;
  soundFeedback: boolean;
  verboseDescriptions: boolean;
}

export const DEFAULT_A11Y_PREFERENCES: AccessibilityPreferences = {
  reduceMotion: false,
  highContrast: false,
  largeText: false,
  screenReaderOptimized: false,
  keyboardNavigation: true,
  soundFeedback: true,
  verboseDescriptions: false
};

// Check system accessibility preferences
export function getSystemAccessibilityPreferences(): Partial<AccessibilityPreferences> {
  if (typeof window === 'undefined') return {};

  const preferences: Partial<AccessibilityPreferences> = {};

  // Check for reduced motion preference
  if (window.matchMedia) {
    preferences.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    preferences.highContrast = window.matchMedia('(prefers-contrast: high)').matches;
  }

  return preferences;
}

// Accessibility testing utilities
export function validateAccessibility(element: HTMLElement): {
  warnings: string[];
  errors: string[];
  suggestions: string[];
} {
  const warnings: string[] = [];
  const errors: string[] = [];
  const suggestions: string[] = [];

  // Check for missing alt text on interactive elements
  if (element.tagName === 'BUTTON' && !element.getAttribute('aria-label') && !element.textContent?.trim()) {
    errors.push('Button missing accessible label');
  }

  // Check for proper heading structure
  if (element.tagName.match(/H[1-6]/)) {
    const level = parseInt(element.tagName.charAt(1));
    if (level > 1) {
      // Would need parent context to validate heading hierarchy
      suggestions.push('Verify heading hierarchy is sequential');
    }
  }

  // Check for keyboard accessibility
  if (element.getAttribute('role') === 'button' && !element.hasAttribute('tabindex')) {
    warnings.push('Interactive element may not be keyboard accessible');
  }

  // Check for color-only information
  if (element.style.color && !element.getAttribute('aria-label')) {
    suggestions.push('Consider adding text or aria-label for color-coded information');
  }

  return { warnings, errors, suggestions };
}

export default {
  NOTE_NAMES,
  ARIA_ROLES,
  getMIDINoteName,
  getPianoKeyAriaLabel,
  getPianoKeyAriaAttributes,
  getPianoKeyboardAriaAttributes,
  getAudioControlAriaAttributes,
  getMetronomeAriaAttributes,
  getLessonAriaAttributes,
  getSettingsAriaAttributes,
  getNavigationAriaAttributes,
  getStatusAriaAttributes,
  applyAriaAttributes,
  createAccessibleDescription,
  getSystemAccessibilityPreferences,
  validateAccessibility
};