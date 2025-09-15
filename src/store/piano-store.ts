import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { Recording, NoteEvent } from '../../specs/001-build-a-browser/contracts/audio-engine';
import type {
  Lesson,
  LessonSession,
  UserProgress,
  IntervalExercise,
  ChordExercise
} from '../../specs/001-build-a-browser/contracts/lessons';
import type { KeyMapping } from '../../specs/001-build-a-browser/contracts/input';

// Audio State
interface AudioState {
  volume: number;
  isInitialized: boolean;
  latency: number;
  playingNotes: Set<number>;
  currentRecording: Recording | null;
  isRecording: boolean;
  isPlaying: boolean;
  isPaused: boolean;
  isLooping: boolean;
}

// Metronome State
interface MetronomeState {
  isRunning: boolean;
  tempo: number;
  volume: number;
  soundType: 'click' | 'beep' | 'wood';
  currentBeat: number;
}

// Lesson State
interface LessonState {
  lessons: Lesson[];
  currentSession: LessonSession | null;
  currentLesson: Lesson | null;
  activeExercise: IntervalExercise | ChordExercise | null;
  userProgress: UserProgress | null;
  selectedLessonId: string | null;
}

// Settings State
interface SettingsState {
  theme: 'dark' | 'light' | 'auto';
  keyboardSize: 'small' | 'medium' | 'large';
  showNoteNames: boolean;
  showKeyboardShortcuts: boolean;
  reducedMotion: boolean;
  screenReaderAnnouncements: boolean;
  highContrastMode: boolean;
  largeTextMode: boolean;
  keyboardNavigation: boolean;
  focusTrapping: boolean;
  keyMappings: KeyMapping[];
}

// UI State
interface UIState {
  activePanel: 'piano' | 'controls' | 'lessons' | 'settings';
  sidebarOpen: boolean;
  currentView: 'demo' | 'components';
  isKeyboardVisible: boolean;
}

// Combined Store State
interface PianoStore {
  audio: AudioState;
  metronome: MetronomeState;
  lessons: LessonState;
  settings: SettingsState;
  ui: UIState;

  // Audio Actions
  setVolume: (volume: number) => void;
  setAudioInitialized: (initialized: boolean) => void;
  setLatency: (latency: number) => void;
  startNote: (pitch: number) => void;
  endNote: (pitch: number) => void;
  stopAllNotes: () => void;
  startRecording: () => void;
  stopRecording: (recording: Recording) => void;
  pauseRecording: () => void;
  resumeRecording: () => void;
  startPlayback: () => void;
  stopPlayback: () => void;
  pausePlayback: () => void;
  setLooping: (looping: boolean) => void;
  setCurrentRecording: (recording: Recording | null) => void;

  // Metronome Actions
  startMetronome: (tempo: number) => void;
  stopMetronome: () => void;
  setTempo: (tempo: number) => void;
  setMetronomeVolume: (volume: number) => void;
  setMetronomeSoundType: (soundType: 'click' | 'beep' | 'wood') => void;
  setCurrentBeat: (beat: number) => void;

  // Lesson Actions
  setLessons: (lessons: Lesson[]) => void;
  selectLesson: (lessonId: string) => void;
  startLesson: (lessonId: string) => void;
  endLesson: () => void;
  setCurrentSession: (session: LessonSession | null) => void;
  setActiveExercise: (exercise: IntervalExercise | ChordExercise | null) => void;
  setUserProgress: (progress: UserProgress | null) => void;

  // Settings Actions
  updateAudioSettings: (settings: Partial<Pick<SettingsState, 'keyMappings'>>) => void;
  updateDisplaySettings: (settings: Partial<Pick<SettingsState, 'theme' | 'keyboardSize' | 'showNoteNames' | 'showKeyboardShortcuts' | 'reducedMotion'>>) => void;
  updateAccessibilitySettings: (settings: Partial<Pick<SettingsState, 'screenReaderAnnouncements' | 'highContrastMode' | 'largeTextMode' | 'keyboardNavigation' | 'focusTrapping'>>) => void;
  setKeyMappings: (mappings: KeyMapping[]) => void;
  resetSettings: () => void;

  // UI Actions
  setActivePanel: (panel: 'piano' | 'controls' | 'lessons' | 'settings') => void;
  setSidebarOpen: (open: boolean) => void;
  setCurrentView: (view: 'demo' | 'components') => void;
  setKeyboardVisible: (visible: boolean) => void;

  // Utility Actions
  reset: () => void;
}

// Default States
const defaultAudioState: AudioState = {
  volume: 0.7,
  isInitialized: false,
  latency: 50,
  playingNotes: new Set(),
  currentRecording: null,
  isRecording: false,
  isPlaying: false,
  isPaused: false,
  isLooping: false,
};

const defaultMetronomeState: MetronomeState = {
  isRunning: false,
  tempo: 120,
  volume: 0.5,
  soundType: 'click',
  currentBeat: 0,
};

const defaultLessonState: LessonState = {
  lessons: [],
  currentSession: null,
  currentLesson: null,
  activeExercise: null,
  userProgress: null,
  selectedLessonId: null,
};

const defaultSettingsState: SettingsState = {
  theme: 'dark',
  keyboardSize: 'medium',
  showNoteNames: true,
  showKeyboardShortcuts: true,
  reducedMotion: false,
  screenReaderAnnouncements: true,
  highContrastMode: false,
  largeTextMode: false,
  keyboardNavigation: true,
  focusTrapping: true,
  keyMappings: [
    { keyCode: 'KeyA', pianoKey: 60, isCustom: false, displayName: 'A' }, // C4
    { keyCode: 'KeyW', pianoKey: 61, isCustom: false, displayName: 'W' }, // C#4
    { keyCode: 'KeyS', pianoKey: 62, isCustom: false, displayName: 'S' }, // D4
    { keyCode: 'KeyE', pianoKey: 63, isCustom: false, displayName: 'E' }, // D#4
    { keyCode: 'KeyD', pianoKey: 64, isCustom: false, displayName: 'D' }, // E4
    { keyCode: 'KeyF', pianoKey: 65, isCustom: false, displayName: 'F' }, // F4
    { keyCode: 'KeyT', pianoKey: 66, isCustom: false, displayName: 'T' }, // F#4
    { keyCode: 'KeyG', pianoKey: 67, isCustom: false, displayName: 'G' }, // G4
    { keyCode: 'KeyY', pianoKey: 68, isCustom: false, displayName: 'Y' }, // G#4
    { keyCode: 'KeyH', pianoKey: 69, isCustom: false, displayName: 'H' }, // A4
    { keyCode: 'KeyU', pianoKey: 70, isCustom: false, displayName: 'U' }, // A#4
    { keyCode: 'KeyJ', pianoKey: 71, isCustom: false, displayName: 'J' }, // B4
  ],
};

const defaultUIState: UIState = {
  activePanel: 'piano',
  sidebarOpen: false,
  currentView: 'demo',
  isKeyboardVisible: false,
};

// Create the Zustand store
export const usePianoStore = create<PianoStore>()(
  subscribeWithSelector((set, get) => ({
    // Initial State
    audio: defaultAudioState,
    metronome: defaultMetronomeState,
    lessons: defaultLessonState,
    settings: defaultSettingsState,
    ui: defaultUIState,

    // Audio Actions
    setVolume: (volume) => set((state) => ({
      audio: { ...state.audio, volume }
    })),

    setAudioInitialized: (initialized) => set((state) => ({
      audio: { ...state.audio, isInitialized: initialized }
    })),

    setLatency: (latency) => set((state) => ({
      audio: { ...state.audio, latency }
    })),

    startNote: (pitch) => set((state) => ({
      audio: {
        ...state.audio,
        playingNotes: new Set(state.audio.playingNotes).add(pitch)
      }
    })),

    endNote: (pitch) => set((state) => {
      const newNotes = new Set(state.audio.playingNotes);
      newNotes.delete(pitch);
      return {
        audio: { ...state.audio, playingNotes: newNotes }
      };
    }),

    stopAllNotes: () => set((state) => ({
      audio: { ...state.audio, playingNotes: new Set() }
    })),

    startRecording: () => set((state) => ({
      audio: { ...state.audio, isRecording: true, isPaused: false }
    })),

    stopRecording: (recording) => set((state) => ({
      audio: {
        ...state.audio,
        isRecording: false,
        isPaused: false,
        currentRecording: recording
      }
    })),

    pauseRecording: () => set((state) => ({
      audio: { ...state.audio, isPaused: true }
    })),

    resumeRecording: () => set((state) => ({
      audio: { ...state.audio, isPaused: false }
    })),

    startPlayback: () => set((state) => ({
      audio: { ...state.audio, isPlaying: true, isPaused: false }
    })),

    stopPlayback: () => set((state) => ({
      audio: { ...state.audio, isPlaying: false, isPaused: false }
    })),

    pausePlayback: () => set((state) => ({
      audio: { ...state.audio, isPaused: true }
    })),

    setLooping: (looping) => set((state) => ({
      audio: { ...state.audio, isLooping: looping }
    })),

    setCurrentRecording: (recording) => set((state) => ({
      audio: { ...state.audio, currentRecording: recording }
    })),

    // Metronome Actions
    startMetronome: (tempo) => set((state) => ({
      metronome: { ...state.metronome, isRunning: true, tempo }
    })),

    stopMetronome: () => set((state) => ({
      metronome: { ...state.metronome, isRunning: false, currentBeat: 0 }
    })),

    setTempo: (tempo) => set((state) => ({
      metronome: { ...state.metronome, tempo }
    })),

    setMetronomeVolume: (volume) => set((state) => ({
      metronome: { ...state.metronome, volume }
    })),

    setMetronomeSoundType: (soundType) => set((state) => ({
      metronome: { ...state.metronome, soundType }
    })),

    setCurrentBeat: (beat) => set((state) => ({
      metronome: { ...state.metronome, currentBeat: beat }
    })),

    // Lesson Actions
    setLessons: (lessons) => set((state) => ({
      lessons: { ...state.lessons, lessons }
    })),

    selectLesson: (lessonId) => {
      const lessons = get().lessons.lessons;
      const lesson = lessons.find(l => l.id === lessonId);
      set((state) => ({
        lessons: {
          ...state.lessons,
          selectedLessonId: lessonId,
          currentLesson: lesson || null
        }
      }));
    },

    startLesson: (lessonId) => {
      const lessons = get().lessons.lessons;
      const lesson = lessons.find(l => l.id === lessonId);
      if (lesson) {
        const session: LessonSession = {
          id: `session_${Date.now()}`,
          lessonId,
          startTime: new Date(),
          isActive: true,
          currentStep: 0,
          userPerformance: []
        };
        set((state) => ({
          lessons: {
            ...state.lessons,
            currentSession: session,
            currentLesson: lesson,
            selectedLessonId: lessonId
          }
        }));
      }
    },

    endLesson: () => set((state) => ({
      lessons: {
        ...state.lessons,
        currentSession: null,
        currentLesson: null,
        activeExercise: null
      }
    })),

    setCurrentSession: (session) => set((state) => ({
      lessons: { ...state.lessons, currentSession: session }
    })),

    setActiveExercise: (exercise) => set((state) => ({
      lessons: { ...state.lessons, activeExercise: exercise }
    })),

    setUserProgress: (progress) => set((state) => ({
      lessons: { ...state.lessons, userProgress: progress }
    })),

    // Settings Actions
    updateAudioSettings: (settings) => set((state) => ({
      settings: { ...state.settings, ...settings }
    })),

    updateDisplaySettings: (settings) => set((state) => ({
      settings: { ...state.settings, ...settings }
    })),

    updateAccessibilitySettings: (settings) => set((state) => ({
      settings: { ...state.settings, ...settings }
    })),

    setKeyMappings: (mappings) => set((state) => ({
      settings: { ...state.settings, keyMappings: mappings }
    })),

    resetSettings: () => set((state) => ({
      settings: defaultSettingsState
    })),

    // UI Actions
    setActivePanel: (panel) => set((state) => ({
      ui: { ...state.ui, activePanel: panel }
    })),

    setSidebarOpen: (open) => set((state) => ({
      ui: { ...state.ui, sidebarOpen: open }
    })),

    setCurrentView: (view) => set((state) => ({
      ui: { ...state.ui, currentView: view }
    })),

    setKeyboardVisible: (visible) => set((state) => ({
      ui: { ...state.ui, isKeyboardVisible: visible }
    })),

    // Utility Actions
    reset: () => set(() => ({
      audio: defaultAudioState,
      metronome: defaultMetronomeState,
      lessons: defaultLessonState,
      settings: defaultSettingsState,
      ui: defaultUIState,
    })),
  }))
);

// Selectors for better performance
export const useAudioState = () => usePianoStore((state) => state.audio);
export const useMetronomeState = () => usePianoStore((state) => state.metronome);
export const useLessonState = () => usePianoStore((state) => state.lessons);
export const useSettingsState = () => usePianoStore((state) => state.settings);
export const useUIState = () => usePianoStore((state) => state.ui);

// Compound selectors
export const usePlayingNotes = () => usePianoStore((state) => state.audio.playingNotes);
export const useCurrentRecording = () => usePianoStore((state) => state.audio.currentRecording);
export const useCurrentLesson = () => usePianoStore((state) => state.lessons.currentLesson);
export const useCurrentSession = () => usePianoStore((state) => state.lessons.currentSession);
export const useKeyMappings = () => usePianoStore((state) => state.settings.keyMappings);
export const useActivePanel = () => usePianoStore((state) => state.ui.activePanel);

// Action selectors
export const useAudioActions = () => usePianoStore((state) => ({
  setVolume: state.setVolume,
  setAudioInitialized: state.setAudioInitialized,
  setLatency: state.setLatency,
  startNote: state.startNote,
  endNote: state.endNote,
  stopAllNotes: state.stopAllNotes,
  startRecording: state.startRecording,
  stopRecording: state.stopRecording,
  pauseRecording: state.pauseRecording,
  resumeRecording: state.resumeRecording,
  startPlayback: state.startPlayback,
  stopPlayback: state.stopPlayback,
  pausePlayback: state.pausePlayback,
  setLooping: state.setLooping,
  setCurrentRecording: state.setCurrentRecording,
}));

export const useMetronomeActions = () => usePianoStore((state) => ({
  startMetronome: state.startMetronome,
  stopMetronome: state.stopMetronome,
  setTempo: state.setTempo,
  setMetronomeVolume: state.setMetronomeVolume,
  setMetronomeSoundType: state.setMetronomeSoundType,
  setCurrentBeat: state.setCurrentBeat,
}));

export const useLessonActions = () => usePianoStore((state) => ({
  setLessons: state.setLessons,
  selectLesson: state.selectLesson,
  startLesson: state.startLesson,
  endLesson: state.endLesson,
  setCurrentSession: state.setCurrentSession,
  setActiveExercise: state.setActiveExercise,
  setUserProgress: state.setUserProgress,
}));

export const useSettingsActions = () => usePianoStore((state) => ({
  updateAudioSettings: state.updateAudioSettings,
  updateDisplaySettings: state.updateDisplaySettings,
  updateAccessibilitySettings: state.updateAccessibilitySettings,
  setKeyMappings: state.setKeyMappings,
  resetSettings: state.resetSettings,
}));

export const useUIActions = () => usePianoStore((state) => ({
  setActivePanel: state.setActivePanel,
  setSidebarOpen: state.setSidebarOpen,
  setCurrentView: state.setCurrentView,
  setKeyboardVisible: state.setKeyboardVisible,
}));