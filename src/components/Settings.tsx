import { useCallback, useState } from 'preact/hooks';
import type { KeyMapping } from '../../specs/001-build-a-browser/contracts/input';

interface AudioSettings {
  volume: number; // 0-1
  latency: number; // milliseconds
  sampleRate: number; // Hz
  bufferSize: number;
}

interface DisplaySettings {
  theme: 'dark' | 'light' | 'auto';
  keyboardSize: 'small' | 'medium' | 'large';
  showNoteNames: boolean;
  showKeyboardShortcuts: boolean;
  reducedMotion: boolean;
}

interface AccessibilitySettings {
  screenReaderAnnouncements: boolean;
  highContrastMode: boolean;
  largeTextMode: boolean;
  keyboardNavigation: boolean;
  focusTrapping: boolean;
}

interface SettingsProps {
  audioSettings?: AudioSettings;
  displaySettings?: DisplaySettings;
  accessibilitySettings?: AccessibilitySettings;
  keyMappings?: KeyMapping[];
  onAudioSettingsChange?: (settings: Partial<AudioSettings>) => void;
  onDisplaySettingsChange?: (settings: Partial<DisplaySettings>) => void;
  onAccessibilitySettingsChange?: (settings: Partial<AccessibilitySettings>) => void;
  onKeyMappingChange?: (mappings: KeyMapping[]) => void;
  onResetSettings?: () => void;
  onExportSettings?: () => void;
  onImportSettings?: (file: File) => void;
  className?: string;
}

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  volume: 0.7,
  latency: 50,
  sampleRate: 44100,
  bufferSize: 256,
};

const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  theme: 'dark',
  keyboardSize: 'medium',
  showNoteNames: true,
  showKeyboardShortcuts: true,
  reducedMotion: false,
};

const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  screenReaderAnnouncements: true,
  highContrastMode: false,
  largeTextMode: false,
  keyboardNavigation: true,
  focusTrapping: true,
};

export function Settings({
  audioSettings = DEFAULT_AUDIO_SETTINGS,
  displaySettings = DEFAULT_DISPLAY_SETTINGS,
  accessibilitySettings = DEFAULT_ACCESSIBILITY_SETTINGS,
  keyMappings = [],
  onAudioSettingsChange,
  onDisplaySettingsChange,
  onAccessibilitySettingsChange,
  onKeyMappingChange,
  onResetSettings,
  onExportSettings,
  onImportSettings,
  className = ''
}: SettingsProps) {
  const [activeTab, setActiveTab] = useState<'audio' | 'display' | 'accessibility' | 'keyboard'>('audio');
  const [editingKeyMapping, setEditingKeyMapping] = useState<KeyMapping | null>(null);

  const handleAudioChange = useCallback(<K extends keyof AudioSettings>(
    key: K,
    value: AudioSettings[K]
  ) => {
    onAudioSettingsChange?.({ [key]: value });
  }, [onAudioSettingsChange]);

  const handleDisplayChange = useCallback(<K extends keyof DisplaySettings>(
    key: K,
    value: DisplaySettings[K]
  ) => {
    onDisplaySettingsChange?.({ [key]: value });
  }, [onDisplaySettingsChange]);

  const handleAccessibilityChange = useCallback(<K extends keyof AccessibilitySettings>(
    key: K,
    value: AccessibilitySettings[K]
  ) => {
    onAccessibilitySettingsChange?.({ [key]: value });
  }, [onAccessibilitySettingsChange]);

  const handleFileImport = useCallback((e: Event) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) {
      onImportSettings?.(file);
    }
  }, [onImportSettings]);

  const handleKeyMappingEdit = useCallback((mapping: KeyMapping) => {
    setEditingKeyMapping(mapping);
  }, []);

  const handleKeyMappingSave = useCallback((updatedMapping: KeyMapping) => {
    const updatedMappings = keyMappings.map(mapping =>
      mapping.keyCode === editingKeyMapping?.keyCode ? updatedMapping : mapping
    );
    onKeyMappingChange?.(updatedMappings);
    setEditingKeyMapping(null);
  }, [keyMappings, editingKeyMapping, onKeyMappingChange]);

  const renderAudioSettings = () => (
    <div className="space-y-6">
      {/* Master Volume */}
      <div>
        <label className="block text-sm font-medium text-white mb-2">
          Master Volume ({Math.round(audioSettings.volume * 100)}%)
        </label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={audioSettings.volume}
          onChange={(e) => handleAudioChange('volume', parseFloat((e.target as HTMLInputElement).value))}
          className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
        />
      </div>

      {/* Audio Latency */}
      <div>
        <label className="block text-sm font-medium text-white mb-2">
          Audio Latency ({audioSettings.latency}ms)
        </label>
        <input
          type="range"
          min="10"
          max="200"
          step="5"
          value={audioSettings.latency}
          onChange={(e) => handleAudioChange('latency', parseInt((e.target as HTMLInputElement).value))}
          className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer slider"
        />
        <p className="text-xs text-white/60 mt-1">
          Lower values reduce delay but may cause audio glitches. Target: &lt;100ms
        </p>
      </div>

      {/* Sample Rate */}
      <div>
        <label className="block text-sm font-medium text-white mb-2">Sample Rate</label>
        <select
          value={audioSettings.sampleRate}
          onChange={(e) => handleAudioChange('sampleRate', parseInt((e.target as HTMLSelectElement).value))}
          className="w-full px-3 py-2 bg-white/20 text-white rounded-lg border border-white/30
                     focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <option value={22050}>22,050 Hz</option>
          <option value={44100}>44,100 Hz (CD Quality)</option>
          <option value={48000}>48,000 Hz (Professional)</option>
        </select>
      </div>

      {/* Buffer Size */}
      <div>
        <label className="block text-sm font-medium text-white mb-2">Buffer Size</label>
        <select
          value={audioSettings.bufferSize}
          onChange={(e) => handleAudioChange('bufferSize', parseInt((e.target as HTMLSelectElement).value))}
          className="w-full px-3 py-2 bg-white/20 text-white rounded-lg border border-white/30
                     focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <option value={128}>128 samples (Low latency)</option>
          <option value={256}>256 samples (Balanced)</option>
          <option value={512}>512 samples (Stable)</option>
          <option value={1024}>1024 samples (High stability)</option>
        </select>
        <p className="text-xs text-white/60 mt-1">
          Smaller buffers = lower latency but higher CPU usage
        </p>
      </div>
    </div>
  );

  const renderDisplaySettings = () => (
    <div className="space-y-6">
      {/* Theme */}
      <div>
        <label className="block text-sm font-medium text-white mb-2">Theme</label>
        <div className="grid grid-cols-3 gap-2">
          {(['dark', 'light', 'auto'] as const).map(theme => (
            <button
              key={theme}
              onClick={() => handleDisplayChange('theme', theme)}
              className={`
                px-4 py-2 rounded-lg font-medium transition-all capitalize
                ${displaySettings.theme === theme
                  ? 'bg-blue-500 text-white'
                  : 'bg-white/20 hover:bg-white/30 text-white'
                }
              `}
            >
              {theme}
            </button>
          ))}
        </div>
      </div>

      {/* Keyboard Size */}
      <div>
        <label className="block text-sm font-medium text-white mb-2">Keyboard Size</label>
        <div className="grid grid-cols-3 gap-2">
          {(['small', 'medium', 'large'] as const).map(size => (
            <button
              key={size}
              onClick={() => handleDisplayChange('keyboardSize', size)}
              className={`
                px-4 py-2 rounded-lg font-medium transition-all capitalize
                ${displaySettings.keyboardSize === size
                  ? 'bg-blue-500 text-white'
                  : 'bg-white/20 hover:bg-white/30 text-white'
                }
              `}
            >
              {size}
            </button>
          ))}
        </div>
      </div>

      {/* Display Options */}
      <div className="space-y-4">
        <h4 className="text-sm font-medium text-white">Display Options</h4>

        {[
          { key: 'showNoteNames', label: 'Show Note Names', description: 'Display note names on piano keys' },
          { key: 'showKeyboardShortcuts', label: 'Show Keyboard Shortcuts', description: 'Display key mappings on piano keys' },
          { key: 'reducedMotion', label: 'Reduced Motion', description: 'Minimize animations and transitions' },
        ].map(({ key, label, description }) => (
          <div key={key} className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-white">{label}</div>
              <div className="text-xs text-white/60">{description}</div>
            </div>
            <button
              onClick={() => handleDisplayChange(key as keyof DisplaySettings, !displaySettings[key as keyof DisplaySettings])}
              className={`
                relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                ${displaySettings[key as keyof DisplaySettings] ? 'bg-blue-500' : 'bg-white/20'}
                focus:outline-none focus:ring-2 focus:ring-blue-400
              `}
              aria-pressed={displaySettings[key as keyof DisplaySettings] as boolean}
            >
              <span
                className={`
                  inline-block h-4 w-4 transform rounded-full bg-white transition
                  ${displaySettings[key as keyof DisplaySettings] ? 'translate-x-6' : 'translate-x-1'}
                `}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  const renderAccessibilitySettings = () => (
    <div className="space-y-6">
      <div className="space-y-4">
        <h4 className="text-sm font-medium text-white">Accessibility Options</h4>

        {[
          { key: 'screenReaderAnnouncements', label: 'Screen Reader Announcements', description: 'Announce notes and interactions for screen readers' },
          { key: 'highContrastMode', label: 'High Contrast Mode', description: 'Increase contrast for better visibility' },
          { key: 'largeTextMode', label: 'Large Text Mode', description: 'Increase text size throughout the app' },
          { key: 'keyboardNavigation', label: 'Enhanced Keyboard Navigation', description: 'Full keyboard navigation support' },
          { key: 'focusTrapping', label: 'Focus Trapping', description: 'Keep focus within modal dialogs' },
        ].map(({ key, label, description }) => (
          <div key={key} className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium text-white">{label}</div>
              <div className="text-xs text-white/60">{description}</div>
            </div>
            <button
              onClick={() => handleAccessibilityChange(key as keyof AccessibilitySettings, !accessibilitySettings[key as keyof AccessibilitySettings])}
              className={`
                relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                ${accessibilitySettings[key as keyof AccessibilitySettings] ? 'bg-green-500' : 'bg-white/20'}
                focus:outline-none focus:ring-2 focus:ring-green-400
              `}
              aria-pressed={accessibilitySettings[key as keyof AccessibilitySettings] as boolean}
            >
              <span
                className={`
                  inline-block h-4 w-4 transform rounded-full bg-white transition
                  ${accessibilitySettings[key as keyof AccessibilitySettings] ? 'translate-x-6' : 'translate-x-1'}
                `}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  const renderKeyboardSettings = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-white">Key Mappings</h4>
        <button
          onClick={() => onKeyMappingChange?.([])}
          className="px-3 py-1 bg-red-500/20 text-red-200 rounded text-sm hover:bg-red-500/30 transition-colors"
        >
          Reset to Default
        </button>
      </div>

      <div className="grid gap-2 max-h-64 overflow-y-auto">
        {keyMappings.map(mapping => (
          <div
            key={mapping.keyCode}
            className="flex items-center justify-between bg-white/10 rounded-lg p-3"
          >
            <div className="flex items-center space-x-3">
              <kbd className="px-2 py-1 bg-white/20 rounded text-xs font-mono">
                {mapping.displayName}
              </kbd>
              <span className="text-white/70">→</span>
              <span className="text-white">Note {mapping.pianoKey}</span>
              {mapping.isCustom && (
                <span className="px-2 py-1 bg-blue-500/20 text-blue-200 rounded text-xs">
                  Custom
                </span>
              )}
            </div>
            <button
              onClick={() => handleKeyMappingEdit(mapping)}
              className="px-2 py-1 bg-blue-500/20 text-blue-200 rounded text-xs hover:bg-blue-500/30 transition-colors"
            >
              Edit
            </button>
          </div>
        ))}
      </div>

      {keyMappings.length === 0 && (
        <div className="text-center py-8 text-white/70">
          No key mappings configured. Use default mappings.
        </div>
      )}
    </div>
  );

  return (
    <div className={`bg-white/10 backdrop-blur-md rounded-xl p-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-semibold text-white">Settings</h3>
        <div className="flex space-x-2">
          <button
            onClick={onExportSettings}
            className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white rounded text-sm transition-colors"
          >
            Export
          </button>
          <label className="px-3 py-1 bg-green-500 hover:bg-green-600 text-white rounded text-sm cursor-pointer transition-colors">
            Import
            <input
              type="file"
              accept=".json"
              onChange={handleFileImport}
              className="hidden"
            />
          </label>
          <button
            onClick={onResetSettings}
            className="px-3 py-1 bg-red-500 hover:bg-red-600 text-white rounded text-sm transition-colors"
          >
            Reset All
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex space-x-1 mb-6 bg-white/10 rounded-lg p-1">
        {[
          { key: 'audio', label: '🎵 Audio', icon: '🎵' },
          { key: 'display', label: '🎨 Display', icon: '🎨' },
          { key: 'accessibility', label: '♿ Accessibility', icon: '♿' },
          { key: 'keyboard', label: '⌨️ Keyboard', icon: '⌨️' },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`
              flex-1 px-4 py-2 rounded-lg font-medium transition-all text-sm
              ${activeTab === tab.key
                ? 'bg-blue-500 text-white'
                : 'text-white/70 hover:text-white hover:bg-white/10'
              }
            `}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="min-h-96">
        {activeTab === 'audio' && renderAudioSettings()}
        {activeTab === 'display' && renderDisplaySettings()}
        {activeTab === 'accessibility' && renderAccessibilitySettings()}
        {activeTab === 'keyboard' && renderKeyboardSettings()}
      </div>

      {/* Edit Key Mapping Modal */}
      {editingKeyMapping && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-xl p-6 max-w-md w-full mx-4">
            <h4 className="text-lg font-semibold text-white mb-4">Edit Key Mapping</h4>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-white mb-1">Key</label>
                <input
                  type="text"
                  value={editingKeyMapping.displayName}
                  readOnly
                  className="w-full px-3 py-2 bg-white/20 text-white rounded-lg border border-white/30"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-white mb-1">Piano Note (MIDI)</label>
                <input
                  type="number"
                  min="21"
                  max="108"
                  value={editingKeyMapping.pianoKey}
                  onChange={(e) => setEditingKeyMapping({
                    ...editingKeyMapping,
                    pianoKey: parseInt((e.target as HTMLInputElement).value)
                  })}
                  className="w-full px-3 py-2 bg-white/20 text-white rounded-lg border border-white/30
                             focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
            </div>

            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => handleKeyMappingSave(editingKeyMapping)}
                className="flex-1 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
              >
                Save
              </button>
              <button
                onClick={() => setEditingKeyMapping(null)}
                className="flex-1 px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}