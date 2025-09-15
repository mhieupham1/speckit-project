import { useCallback, useState, useEffect, useRef } from 'preact/hooks';

interface MetronomeControlsProps {
  isRunning?: boolean;
  tempo?: number; // BPM
  volume?: number; // 0-1
  soundType?: 'click' | 'beep' | 'wood';
  onStart?: (tempo: number) => void;
  onStop?: () => void;
  onTempoChange?: (tempo: number) => void;
  onVolumeChange?: (volume: number) => void;
  onSoundTypeChange?: (soundType: 'click' | 'beep' | 'wood') => void;
  className?: string;
}

const TEMPO_PRESETS = [
  { name: 'Largo', bpm: 40 },
  { name: 'Adagio', bpm: 66 },
  { name: 'Andante', bpm: 76 },
  { name: 'Moderato', bpm: 108 },
  { name: 'Allegro', bpm: 144 },
  { name: 'Presto', bpm: 180 },
];

export function MetronomeControls({
  isRunning = false,
  tempo = 120,
  volume = 0.5,
  soundType = 'click',
  onStart,
  onStop,
  onTempoChange,
  onVolumeChange,
  onSoundTypeChange,
  className = ''
}: MetronomeControlsProps) {
  const [tapTimes, setTapTimes] = useState<number[]>([]);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [isVisualizing, setIsVisualizing] = useState(true);
  const tapTimeoutRef = useRef<number>();

  // Beat visualization
  useEffect(() => {
    let interval: number | undefined;

    if (isRunning && isVisualizing) {
      const beatInterval = 60000 / tempo; // milliseconds per beat
      interval = window.setInterval(() => {
        setCurrentBeat(prev => (prev + 1) % 4); // 4/4 time signature
      }, beatInterval);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isRunning, tempo, isVisualizing]);

  // Reset beat when stopped
  useEffect(() => {
    if (!isRunning) {
      setCurrentBeat(0);
    }
  }, [isRunning]);

  const handleTempoChange = useCallback((e: Event) => {
    const value = parseInt((e.target as HTMLInputElement).value);
    onTempoChange?.(value);
  }, [onTempoChange]);

  const handleVolumeChange = useCallback((e: Event) => {
    const value = parseFloat((e.target as HTMLInputElement).value);
    onVolumeChange?.(value);
  }, [onVolumeChange]);

  const handleSoundTypeChange = useCallback((e: Event) => {
    const value = (e.target as HTMLSelectElement).value as 'click' | 'beep' | 'wood';
    onSoundTypeChange?.(value);
  }, [onSoundTypeChange]);

  const handleTapTempo = useCallback(() => {
    const now = Date.now();

    setTapTimes(prev => {
      const newTimes = [...prev, now];

      // Keep only recent taps (within 3 seconds)
      const recentTimes = newTimes.filter(time => now - time < 3000);

      // Calculate average interval if we have enough taps
      if (recentTimes.length >= 2) {
        const intervals = [];
        for (let i = 1; i < recentTimes.length; i++) {
          intervals.push(recentTimes[i] - recentTimes[i - 1]);
        }

        const avgInterval = intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
        const bpm = Math.round(60000 / avgInterval);

        // Apply reasonable bounds
        const clampedBpm = Math.max(30, Math.min(300, bpm));
        onTempoChange?.(clampedBpm);
      }

      return recentTimes;
    });

    // Clear tap times after no taps for 3 seconds
    if (tapTimeoutRef.current) {
      clearTimeout(tapTimeoutRef.current);
    }
    tapTimeoutRef.current = window.setTimeout(() => {
      setTapTimes([]);
    }, 3000);
  }, [onTempoChange]);

  const handlePresetTempo = useCallback((bpm: number) => {
    onTempoChange?.(bpm);
  }, [onTempoChange]);

  const handleStartStop = useCallback(() => {
    if (isRunning) {
      onStop?.();
    } else {
      onStart?.(tempo);
    }
  }, [isRunning, tempo, onStart, onStop]);

  const adjustTempo = useCallback((delta: number) => {
    const newTempo = Math.max(30, Math.min(300, tempo + delta));
    onTempoChange?.(newTempo);
  }, [tempo, onTempoChange]);

  const getTempoDescription = useCallback((bpm: number): string => {
    if (bpm <= 50) return 'Largo';
    if (bpm <= 72) return 'Adagio';
    if (bpm <= 84) return 'Andante';
    if (bpm <= 120) return 'Moderato';
    if (bpm <= 168) return 'Allegro';
    return 'Presto';
  }, []);

  return (
    <div className={`bg-white/10 backdrop-blur-md rounded-xl p-6 ${className}`}>
      <div className="flex flex-col space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">Metronome</h3>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-white/70">BPM:</span>
            <span className="text-xl font-bold text-white">{tempo}</span>
          </div>
        </div>

        {/* Beat Visualization */}
        {isVisualizing && (
          <div className="flex justify-center">
            <div className="flex space-x-2">
              {[0, 1, 2, 3].map(beat => (
                <div
                  key={beat}
                  className={`
                    w-4 h-4 rounded-full transition-all duration-100
                    ${currentBeat === beat && isRunning
                      ? 'bg-blue-400 scale-125'
                      : 'bg-white/30'
                    }
                  `}
                  aria-hidden="true"
                />
              ))}
            </div>
          </div>
        )}

        {/* Main Controls */}
        <div className="flex items-center justify-center space-x-4">
          <button
            onClick={handleStartStop}
            className={`
              px-6 py-3 rounded-lg font-medium transition-all text-lg
              ${isRunning
                ? 'bg-red-500 hover:bg-red-600 text-white'
                : 'bg-green-500 hover:bg-green-600 text-white'
              }
              focus:outline-none focus:ring-2 focus:ring-blue-400
            `}
            aria-label={isRunning ? 'Stop metronome' : 'Start metronome'}
          >
            <span className="mr-2">{isRunning ? '⏸️' : '▶️'}</span>
            {isRunning ? 'Stop' : 'Start'}
          </button>

          <button
            onClick={handleTapTempo}
            className="
              px-4 py-3 rounded-lg font-medium transition-all
              bg-blue-500 hover:bg-blue-600 text-white
              focus:outline-none focus:ring-2 focus:ring-blue-400
            "
            aria-label="Tap to set tempo"
          >
            <span className="mr-2">👆</span>
            Tap
          </button>
        </div>

        {/* Tempo Controls */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label htmlFor="tempo-slider" className="text-sm font-medium text-white">
              Tempo
            </label>
            <span className="text-sm text-white/70">
              {getTempoDescription(tempo)}
            </span>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => adjustTempo(-10)}
              className="
                px-3 py-1 rounded bg-white/20 hover:bg-white/30 text-white
                focus:outline-none focus:ring-2 focus:ring-blue-400
              "
              aria-label="Decrease tempo by 10"
            >
              -10
            </button>

            <button
              onClick={() => adjustTempo(-1)}
              className="
                px-2 py-1 rounded bg-white/20 hover:bg-white/30 text-white text-sm
                focus:outline-none focus:ring-2 focus:ring-blue-400
              "
              aria-label="Decrease tempo by 1"
            >
              -1
            </button>

            <input
              id="tempo-slider"
              type="range"
              min="30"
              max="300"
              step="1"
              value={tempo}
              onChange={handleTempoChange}
              className="
                flex-1 h-2 bg-white/20 rounded-lg appearance-none cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none
                [&::-webkit-slider-thumb]:h-4
                [&::-webkit-slider-thumb]:w-4
                [&::-webkit-slider-thumb]:rounded-full
                [&::-webkit-slider-thumb]:bg-blue-500
                [&::-webkit-slider-thumb]:cursor-pointer
                [&::-moz-range-thumb]:h-4
                [&::-moz-range-thumb]:w-4
                [&::-moz-range-thumb]:rounded-full
                [&::-moz-range-thumb]:bg-blue-500
                [&::-moz-range-thumb]:border-none
                [&::-moz-range-thumb]:cursor-pointer
              "
              aria-label="Tempo slider"
            />

            <button
              onClick={() => adjustTempo(1)}
              className="
                px-2 py-1 rounded bg-white/20 hover:bg-white/30 text-white text-sm
                focus:outline-none focus:ring-2 focus:ring-blue-400
              "
              aria-label="Increase tempo by 1"
            >
              +1
            </button>

            <button
              onClick={() => adjustTempo(10)}
              className="
                px-3 py-1 rounded bg-white/20 hover:bg-white/30 text-white
                focus:outline-none focus:ring-2 focus:ring-blue-400
              "
              aria-label="Increase tempo by 10"
            >
              +10
            </button>
          </div>
        </div>

        {/* Tempo Presets */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-white">Quick Presets</label>
          <div className="grid grid-cols-3 gap-2">
            {TEMPO_PRESETS.map(preset => (
              <button
                key={preset.name}
                onClick={() => handlePresetTempo(preset.bpm)}
                className={`
                  px-3 py-2 rounded text-sm font-medium transition-all
                  ${tempo === preset.bpm
                    ? 'bg-blue-500 text-white'
                    : 'bg-white/20 hover:bg-white/30 text-white'
                  }
                  focus:outline-none focus:ring-2 focus:ring-blue-400
                `}
                aria-label={`Set tempo to ${preset.bpm} BPM (${preset.name})`}
              >
                <div className="text-xs">{preset.name}</div>
                <div className="text-xs opacity-75">{preset.bpm}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Settings */}
        <div className="border-t border-white/20 pt-4 space-y-4">
          {/* Volume Control */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="metronome-volume" className="text-sm font-medium text-white">
                Volume
              </label>
              <span className="text-sm text-white/70">
                {Math.round(volume * 100)}%
              </span>
            </div>

            <div className="flex items-center space-x-3">
              <span className="text-white/70 text-sm">🔇</span>
              <input
                id="metronome-volume"
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                onChange={handleVolumeChange}
                className="
                  flex-1 h-2 bg-white/20 rounded-lg appearance-none cursor-pointer
                  [&::-webkit-slider-thumb]:appearance-none
                  [&::-webkit-slider-thumb]:h-4
                  [&::-webkit-slider-thumb]:w-4
                  [&::-webkit-slider-thumb]:rounded-full
                  [&::-webkit-slider-thumb]:bg-green-500
                  [&::-webkit-slider-thumb]:cursor-pointer
                  [&::-moz-range-thumb]:h-4
                  [&::-moz-range-thumb]:w-4
                  [&::-moz-range-thumb]:rounded-full
                  [&::-moz-range-thumb]:bg-green-500
                  [&::-moz-range-thumb]:border-none
                  [&::-moz-range-thumb]:cursor-pointer
                "
                aria-label="Metronome volume"
              />
              <span className="text-white/70 text-sm">🔊</span>
            </div>
          </div>

          {/* Sound Type */}
          <div>
            <label htmlFor="sound-type" className="text-sm font-medium text-white mb-2 block">
              Sound Type
            </label>
            <select
              id="sound-type"
              value={soundType}
              onChange={handleSoundTypeChange}
              className="
                w-full px-3 py-2 rounded-lg bg-white/20 text-white
                border border-white/30 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400
                [&>option]:bg-gray-800 [&>option]:text-white
              "
            >
              <option value="click">Click</option>
              <option value="beep">Beep</option>
              <option value="wood">Wood Block</option>
            </select>
          </div>

          {/* Visualization Toggle */}
          <div className="flex items-center justify-between">
            <label htmlFor="visualization-toggle" className="text-sm font-medium text-white">
              Beat Visualization
            </label>
            <button
              id="visualization-toggle"
              onClick={() => setIsVisualizing(!isVisualizing)}
              className={`
                relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                ${isVisualizing ? 'bg-blue-500' : 'bg-white/20'}
                focus:outline-none focus:ring-2 focus:ring-blue-400
              `}
              aria-pressed={isVisualizing}
              aria-label={`${isVisualizing ? 'Disable' : 'Enable'} beat visualization`}
            >
              <span
                className={`
                  inline-block h-4 w-4 transform rounded-full bg-white transition
                  ${isVisualizing ? 'translate-x-6' : 'translate-x-1'}
                `}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}