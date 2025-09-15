import { useCallback, useEffect, useState } from 'preact/hooks';
import { MobileLayout } from './components/MobileLayout';
import { PianoKeyboard } from './components/PianoKeyboard';
import { AudioControls } from './components/AudioControls';
import { MetronomeControls } from './components/MetronomeControls';
import { LessonInterface } from './components/LessonInterface';
import { Settings } from './components/Settings';
import { initializeAudioWithGesture } from './utils/audio-context';
import { initializeServices, areServicesReady } from './services/index';
import {
  useUIState,
  useAudioState,
  useMetronomeState,
  useLessonState,
  useSettingsState,
  useAudioActions,
  useMetronomeActions,
  useLessonActions,
  useSettingsActions,
  useUIActions,
  usePianoStore
} from './store/piano-store';

export function App() {
  // Local state for initialization
  const [servicesInitialized, setServicesInitialized] = useState(false);
  const [initializationError, setInitializationError] = useState<string | null>(null);

  // State from Zustand store
  const { currentView } = useUIState();
  const { playingNotes, volume, isRecording, isPlaying, isPaused, isLooping, currentRecording, isInitialized: audioInitialized } = useAudioState();
  const { isRunning: metronomeRunning, tempo, volume: metronomeVolume, soundType } = useMetronomeState();
  const { lessons, currentSession, currentLesson, activeExercise, userProgress } = useLessonState();
  const { keyMappings } = useSettingsState();

  // Actions from Zustand store
  const audioActions = useAudioActions();
  const metronomeActions = useMetronomeActions();
  const lessonActions = useLessonActions();
  const settingsActions = useSettingsActions();
  const uiActions = useUIActions();

  // Handle audio initialization
  const handleAudioInitialized = useCallback((context: AudioContext) => {
    // AudioContext initialized
    audioActions.setAudioInitialized(true);
  }, [audioActions]);

  const handleAudioError = useCallback((error: Error) => {
    // Audio initialization failed
    setInitializationError(`Audio initialization failed: ${error.message}`);
  }, []);

  // Initialize audio on mount if needed
  useEffect(() => {
    if (!audioInitialized) {
      initializeAudioWithGesture({
        onInitialized: handleAudioInitialized,
        onError: handleAudioError,
        autoInitialize: true
      });
    }
  }, [audioInitialized, handleAudioInitialized, handleAudioError]);

  // Initialize services and demo lessons on mount
  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log('🚀 Initializing Piano Learning App...');

        // Initialize services
        if (!areServicesReady()) {
          console.log('📦 Initializing services...');
          await initializeServices({
            audio: {
              sampleRate: 44100,
              bufferSize: 256,
              latencyTarget: 100,
            },
            features: {
              enableLessons: true,
              enableEarTraining: true,
            }
          });
          console.log('✅ Services initialized');
        }

        // Initialize demo lessons
        const demoLessons = [
          {
            id: 'demo-scale',
            title: 'C Major Scale',
            description: 'Learn the basic C major scale',
            type: 'scale' as const,
            difficulty: 1,
            noteSequence: [],
            instructions: ['Place your fingers on C-D-E-F-G-A-B-C', 'Play each note slowly and clearly'],
            completionCriteria: { minAccuracy: 80, maxErrors: 2, tempoRequirement: null, timeLimit: null },
            estimatedDuration: 5,
            prerequisites: []
          },
          {
            id: 'demo-chord',
            title: 'C Major Chord',
            description: 'Learn to play a C major triad',
            type: 'chord' as const,
            difficulty: 2,
            noteSequence: [],
            instructions: ['Press C-E-G simultaneously', 'Hold for 2 seconds, then release'],
            completionCriteria: { minAccuracy: 90, maxErrors: 1, tempoRequirement: null, timeLimit: null },
            estimatedDuration: 3,
            prerequisites: []
          },
          {
            id: 'demo-ear-training',
            title: 'Interval Recognition',
            description: 'Learn to identify musical intervals by ear',
            type: 'ear-training' as const,
            difficulty: 3,
            noteSequence: [],
            instructions: ['Listen to the interval', 'Select the correct answer from the options'],
            completionCriteria: { minAccuracy: 75, maxErrors: 3, tempoRequirement: null, timeLimit: 60 },
            estimatedDuration: 8,
            prerequisites: ['demo-scale']
          }
        ];

        lessonActions.setLessons(demoLessons);
        setServicesInitialized(true);
        console.log('✅ App initialization complete');
      } catch (error) {
        console.error('❌ App initialization failed:', error);
        setInitializationError(error instanceof Error ? error.message : 'Unknown error');
      }
    };

    initializeApp();
  }, [lessonActions]);

  // Demo handlers that use the store
  const handleNoteStart = useCallback((pitch: number, velocity: number) => {
    console.log(`Note ON: ${pitch} (velocity: ${velocity})`);
    audioActions.startNote(pitch);
  }, [audioActions]);

  const handleNoteEnd = useCallback((pitch: number) => {
    console.log(`Note OFF: ${pitch}`);
    audioActions.endNote(pitch);
  }, [audioActions]);


  // Show initialization error if any
  if (initializationError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-400 via-pink-500 to-purple-500 flex items-center justify-center">
        <div className="bg-white/10 backdrop-blur-md rounded-xl p-8 max-w-md mx-4 text-center">
          <h2 className="text-2xl font-bold text-white mb-4">❌ Initialization Failed</h2>
          <p className="text-white/80 mb-6">{initializationError}</p>
          <button
            onClick={() => {
              setInitializationError(null);
              setServicesInitialized(false);
              window.location.reload();
            }}
            className="px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-medium transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Show loading screen while initializing
  if (!servicesInitialized) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-400 via-pink-500 to-red-500 flex items-center justify-center">
        <div className="bg-white/10 backdrop-blur-md rounded-xl p-8 max-w-md mx-4 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-white/30 border-t-white mx-auto mb-4"></div>
          <h2 className="text-xl font-bold text-white mb-2">🎹 Loading Piano Learning Tool</h2>
          <p className="text-white/70">Initializing services...</p>
        </div>
      </div>
    );
  }

  // Main content based on current view
  const mainContent = currentView === 'demo' ? (
    <MobileLayout>
      <div className='container mx-auto px-4 py-8'>
        <header className='text-center mb-8'>
          <h1 className='text-4xl font-bold text-white mb-4'>
            Piano Learning Tool
          </h1>
          <p className='text-lg text-white/90 mb-4'>
            Phase 3.5 - Main Application Complete! 🎉
          </p>
          <button
            onClick={() => uiActions.setCurrentView('components')}
            className="px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg font-medium transition-colors"
          >
            View All Components
          </button>
        </header>

        <main className='space-y-8'>
          {/* Piano Keyboard Demo */}
          <div className='bg-white/10 backdrop-blur-md rounded-xl p-6'>
            <h2 className='text-2xl font-semibold text-white mb-4 text-center'>
              🎹 Interactive Piano Keyboard
            </h2>
            <p className='text-white/80 text-center mb-6'>
              Click keys, use keyboard (A-J), or touch on mobile!
            </p>
            <PianoKeyboard
              onNoteStart={handleNoteStart}
              onNoteEnd={handleNoteEnd}
              startNote={60} // C4
              endNote={84}   // C6 (2 octaves)
            />
            {playingNotes.size > 0 && (
              <p className='text-center text-white/70 mt-4'>
                Playing notes: {Array.from(playingNotes).join(', ')}
              </p>
            )}
          </div>

          {/* Status Info */}
          <div className='bg-white/10 backdrop-blur-md rounded-xl p-4 text-center'>
            <p className='text-white/80 text-sm'>
              🎵 Audio: {audioInitialized ? '✅ Ready' : '⏳ Initializing'} |
              🏪 Services: {servicesInitialized ? '✅ Ready' : '⏳ Loading'}
            </p>
          </div>
        </main>
      </div>
    </MobileLayout>
  ) : (
    <MobileLayout>
      <div className='container mx-auto px-4 py-8 max-w-6xl'>
        <header className='text-center mb-8'>
          <h1 className='text-3xl font-bold text-white mb-4'>
            Phase 3.5 - Main Application
          </h1>
          <button
            onClick={() => uiActions.setCurrentView('demo')}
            className="px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg font-medium transition-colors"
          >
            ← Back to Demo
          </button>
        </header>

        <main className='grid grid-cols-1 xl:grid-cols-2 gap-8'>

          {/* Piano Keyboard */}
          <div className='xl:col-span-2'>
            <h2 className='text-xl font-semibold text-white mb-4'>T034 - Piano Keyboard Component</h2>
            <div className='bg-white/10 backdrop-blur-md rounded-xl p-6'>
              <PianoKeyboard
                onNoteStart={handleNoteStart}
                onNoteEnd={handleNoteEnd}
                startNote={48} // C3
                endNote={84}   // C6
              />
            </div>
          </div>

          {/* Audio Controls */}
          <div>
            <h2 className='text-xl font-semibold text-white mb-4'>T035 - Audio Controls Component</h2>
            <AudioControls
              isRecording={isRecording}
              isPlaying={isPlaying}
              isPaused={isPaused}
              isLooping={isLooping}
              volume={volume}
              currentRecording={currentRecording}
              onStartRecording={audioActions.startRecording}
              onStopRecording={() => {
                // In a real implementation, we'd get the recording from the engine
                const demoRecording = {
                  id: `recording_${Date.now()}`,
                  name: `Recording ${new Date().toLocaleTimeString()}`,
                  duration: 30000, // 30 seconds demo
                  createdAt: new Date(),
                  audioBlob: new Blob(),
                  noteEvents: [],
                  tempo: 120,
                  isLooping: false
                };
                audioActions.stopRecording(demoRecording);
              }}
              onPauseRecording={audioActions.pauseRecording}
              onResumeRecording={audioActions.resumeRecording}
              onPlayRecording={audioActions.startPlayback}
              onStopPlayback={audioActions.stopPlayback}
              onPausePlayback={audioActions.pausePlayback}
              onToggleLooping={() => audioActions.setLooping(!isLooping)}
              onVolumeChange={audioActions.setVolume}
              onExportWAV={() => console.log('Export WAV')}
            />
          </div>

          {/* Metronome Controls */}
          <div>
            <h2 className='text-xl font-semibold text-white mb-4'>T036 - Metronome Controls Component</h2>
            <MetronomeControls
              isRunning={metronomeRunning}
              tempo={tempo}
              volume={metronomeVolume}
              soundType={soundType}
              onStart={(tempo) => metronomeActions.startMetronome(tempo)}
              onStop={metronomeActions.stopMetronome}
              onTempoChange={metronomeActions.setTempo}
              onVolumeChange={metronomeActions.setMetronomeVolume}
              onSoundTypeChange={metronomeActions.setMetronomeSoundType}
            />
          </div>

          {/* Lesson Interface */}
          <div>
            <h2 className='text-xl font-semibold text-white mb-4'>T037 - Lesson Interface Component</h2>
            <LessonInterface
              lessons={lessons}
              currentSession={currentSession}
              currentLesson={currentLesson}
              activeExercise={activeExercise}
              userProgress={userProgress}
              onSelectLesson={lessonActions.selectLesson}
              onStartLesson={lessonActions.startLesson}
              onEndLesson={lessonActions.endLesson}
              onSubmitAnswer={(answer) => console.log('Submit answer:', answer)}
              onPlayExercise={() => console.log('Play exercise')}
              onFilterByType={() => console.log('Filter by type')}
              onFilterByDifficulty={() => console.log('Filter by difficulty')}
            />
          </div>

          {/* Settings Panel */}
          <div>
            <h2 className='text-xl font-semibold text-white mb-4'>T038 - Settings Component</h2>
            <Settings
              keyMappings={keyMappings}
              onKeyMappingChange={settingsActions.setKeyMappings}
              onResetSettings={settingsActions.resetSettings}
              onExportSettings={() => console.log('Export settings')}
              onImportSettings={(file) => console.log('Import settings:', file)}
              onAudioSettingsChange={(settings) => console.log('Audio settings:', settings)}
              onDisplaySettingsChange={settingsActions.updateDisplaySettings}
              onAccessibilitySettingsChange={settingsActions.updateAccessibilitySettings}
            />
          </div>

        </main>

        {/* Mobile Layout Info */}
        <footer className='mt-12 text-center text-white/70'>
          <p>T040-T043: Zustand Store, Service DI, Audio Context</p>
          <p className='text-sm mt-2'>Phase 3.5 - Main Application Architecture Complete!</p>
        </footer>
      </div>
    </MobileLayout>
  );

  // Return the main app
  return mainContent;
}
