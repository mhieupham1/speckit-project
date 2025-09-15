import { useCallback, useState, useEffect } from 'preact/hooks';
import type { Recording } from '../../specs/001-build-a-browser/contracts/audio-engine';

interface AudioControlsProps {
  isRecording?: boolean;
  isPlaying?: boolean;
  isPaused?: boolean;
  isLooping?: boolean;
  volume?: number; // 0-1
  currentRecording?: Recording | null;
  onStartRecording?: () => void;
  onStopRecording?: () => void;
  onPauseRecording?: () => void;
  onResumeRecording?: () => void;
  onPlayRecording?: () => void;
  onStopPlayback?: () => void;
  onPausePlayback?: () => void;
  onToggleLooping?: () => void;
  onVolumeChange?: (volume: number) => void;
  onExportWAV?: () => void;
  className?: string;
}

export function AudioControls({
  isRecording = false,
  isPlaying = false,
  isPaused = false,
  isLooping = false,
  volume = 0.7,
  currentRecording = null,
  onStartRecording,
  onStopRecording,
  onPauseRecording,
  onResumeRecording,
  onPlayRecording,
  onStopPlayback,
  onPausePlayback,
  onToggleLooping,
  onVolumeChange,
  onExportWAV,
  className = ''
}: AudioControlsProps) {
  const [recordingTime, setRecordingTime] = useState(0);
  const [playbackTime, setPlaybackTime] = useState(0);

  // Recording timer
  useEffect(() => {
    let interval: number | undefined;

    if (isRecording && !isPaused) {
      interval = window.setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isRecording, isPaused]);

  // Reset recording time when recording stops
  useEffect(() => {
    if (!isRecording) {
      setRecordingTime(0);
    }
  }, [isRecording]);

  // Playback timer (simplified - would need actual playback position in real implementation)
  useEffect(() => {
    let interval: number | undefined;

    if (isPlaying && !isPaused && currentRecording) {
      interval = window.setInterval(() => {
        setPlaybackTime(prev => {
          const nextTime = prev + 1;
          const duration = Math.floor(currentRecording.duration / 1000);
          return nextTime >= duration ? (isLooping ? 0 : duration) : nextTime;
        });
      }, 1000);
    }

    return () => {
      if (interval) {
        clearInterval(interval);
      }
    };
  }, [isPlaying, isPaused, currentRecording, isLooping]);

  // Reset playback time when playback stops
  useEffect(() => {
    if (!isPlaying) {
      setPlaybackTime(0);
    }
  }, [isPlaying]);

  const formatTime = useCallback((seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  const handleVolumeChange = useCallback((e: Event) => {
    const value = parseFloat((e.target as HTMLInputElement).value);
    onVolumeChange?.(value);
  }, [onVolumeChange]);

  const handleRecordingAction = useCallback(() => {
    if (!isRecording) {
      onStartRecording?.();
    } else if (isPaused) {
      onResumeRecording?.();
    } else {
      onPauseRecording?.();
    }
  }, [isRecording, isPaused, onStartRecording, onPauseRecording, onResumeRecording]);

  const handlePlaybackAction = useCallback(() => {
    if (!isPlaying) {
      onPlayRecording?.();
    } else if (isPaused) {
      onPlayRecording?.(); // Resume playback
    } else {
      onPausePlayback?.();
    }
  }, [isPlaying, isPaused, onPlayRecording, onPausePlayback]);

  const getRecordingButtonIcon = (): string => {
    if (!isRecording) return '🔴'; // Record
    if (isPaused) return '▶️'; // Resume
    return '⏸️'; // Pause
  };

  const getPlaybackButtonIcon = (): string => {
    if (!isPlaying) return '▶️'; // Play
    if (isPaused) return '▶️'; // Resume
    return '⏸️'; // Pause
  };

  const hasRecording = currentRecording !== null;

  return (
    <div className={`bg-white/10 backdrop-blur-md rounded-xl p-6 ${className}`}>
      <div className="flex flex-col space-y-4">

        {/* Recording Controls */}
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">Recording</h3>
          <div className="text-sm text-white/70">
            {formatTime(recordingTime)}
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <button
            onClick={handleRecordingAction}
            className={`
              px-4 py-2 rounded-lg font-medium transition-all
              ${isRecording
                ? 'bg-red-500 hover:bg-red-600 text-white'
                : 'bg-blue-500 hover:bg-blue-600 text-white'
              }
              focus:outline-none focus:ring-2 focus:ring-blue-400
              disabled:opacity-50 disabled:cursor-not-allowed
            `}
            aria-label={
              !isRecording
                ? 'Start recording'
                : isPaused
                ? 'Resume recording'
                : 'Pause recording'
            }
          >
            <span className="mr-2">{getRecordingButtonIcon()}</span>
            {!isRecording ? 'Record' : isPaused ? 'Resume' : 'Pause'}
          </button>

          <button
            onClick={onStopRecording}
            disabled={!isRecording}
            className="
              px-4 py-2 rounded-lg font-medium transition-all
              bg-gray-500 hover:bg-gray-600 text-white
              focus:outline-none focus:ring-2 focus:ring-gray-400
              disabled:opacity-50 disabled:cursor-not-allowed
            "
            aria-label="Stop recording"
          >
            <span className="mr-2">⏹️</span>
            Stop
          </button>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center justify-between border-t border-white/20 pt-4">
          <h3 className="text-lg font-semibold text-white">Playback</h3>
          <div className="text-sm text-white/70">
            {hasRecording && currentRecording
              ? `${formatTime(playbackTime)} / ${formatTime(Math.floor(currentRecording.duration / 1000))}`
              : '--:-- / --:--'
            }
          </div>
        </div>

        <div className="flex items-center space-x-4">
          <button
            onClick={handlePlaybackAction}
            disabled={!hasRecording}
            className="
              px-4 py-2 rounded-lg font-medium transition-all
              bg-green-500 hover:bg-green-600 text-white
              focus:outline-none focus:ring-2 focus:ring-green-400
              disabled:opacity-50 disabled:cursor-not-allowed
            "
            aria-label={
              !isPlaying
                ? 'Play recording'
                : isPaused
                ? 'Resume playback'
                : 'Pause playback'
            }
          >
            <span className="mr-2">{getPlaybackButtonIcon()}</span>
            {!isPlaying ? 'Play' : isPaused ? 'Resume' : 'Pause'}
          </button>

          <button
            onClick={onStopPlayback}
            disabled={!isPlaying}
            className="
              px-4 py-2 rounded-lg font-medium transition-all
              bg-gray-500 hover:bg-gray-600 text-white
              focus:outline-none focus:ring-2 focus:ring-gray-400
              disabled:opacity-50 disabled:cursor-not-allowed
            "
            aria-label="Stop playback"
          >
            <span className="mr-2">⏹️</span>
            Stop
          </button>

          <button
            onClick={onToggleLooping}
            disabled={!hasRecording}
            className={`
              px-4 py-2 rounded-lg font-medium transition-all
              ${isLooping
                ? 'bg-purple-500 hover:bg-purple-600'
                : 'bg-gray-500 hover:bg-gray-600'
              } text-white
              focus:outline-none focus:ring-2 focus:ring-purple-400
              disabled:opacity-50 disabled:cursor-not-allowed
            `}
            aria-label={`${isLooping ? 'Disable' : 'Enable'} looping`}
            aria-pressed={isLooping}
          >
            <span className="mr-2">🔁</span>
            Loop
          </button>
        </div>

        {/* Volume Control */}
        <div className="border-t border-white/20 pt-4">
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="volume-slider" className="text-sm font-medium text-white">
              Volume
            </label>
            <span className="text-sm text-white/70">
              {Math.round(volume * 100)}%
            </span>
          </div>

          <div className="flex items-center space-x-3">
            <span className="text-white/70">🔇</span>
            <input
              id="volume-slider"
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
                [&::-webkit-slider-thumb]:bg-blue-500
                [&::-webkit-slider-thumb]:cursor-pointer
                [&::-moz-range-thumb]:h-4
                [&::-moz-range-thumb]:w-4
                [&::-moz-range-thumb]:rounded-full
                [&::-moz-range-thumb]:bg-blue-500
                [&::-moz-range-thumb]:border-none
                [&::-moz-range-thumb]:cursor-pointer
              "
              aria-label="Volume control"
            />
            <span className="text-white/70">🔊</span>
          </div>
        </div>

        {/* Export Control */}
        {hasRecording && (
          <div className="border-t border-white/20 pt-4">
            <button
              onClick={onExportWAV}
              className="
                w-full px-4 py-2 rounded-lg font-medium transition-all
                bg-indigo-500 hover:bg-indigo-600 text-white
                focus:outline-none focus:ring-2 focus:ring-indigo-400
              "
              aria-label="Export recording as WAV file"
            >
              <span className="mr-2">💾</span>
              Export as WAV
            </button>
          </div>
        )}
      </div>
    </div>
  );
}