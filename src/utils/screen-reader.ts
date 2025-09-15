// Screen Reader Announcements for Musical Feedback
// Date: 2025-09-14
// Phase: Phase 3.7

import { getMIDINoteName } from './accessibility';

// Screen reader announcement configuration
export interface ScreenReaderConfig {
  enabled: boolean;
  politeAnnouncements: boolean;
  verboseMode: boolean;
  musicalFeedback: boolean;
  statusUpdates: boolean;
  lessonFeedback: boolean;
  autoReduce: boolean; // Reduce frequency if too many announcements
  maxAnnouncementsPerSecond: number;
}

// Announcement priority levels
export type AnnouncementPriority = 'low' | 'medium' | 'high' | 'urgent';

// Announcement types for better organization
export type AnnouncementType =
  | 'note-play'
  | 'note-stop'
  | 'chord-play'
  | 'recording-start'
  | 'recording-stop'
  | 'playback-start'
  | 'playback-stop'
  | 'metronome-start'
  | 'metronome-stop'
  | 'lesson-start'
  | 'lesson-complete'
  | 'exercise-feedback'
  | 'navigation'
  | 'status'
  | 'error'
  | 'success';

// Announcement message interface
interface AnnouncementMessage {
  id: string;
  type: AnnouncementType;
  message: string;
  priority: AnnouncementPriority;
  timestamp: number;
  live: 'off' | 'polite' | 'assertive';
  atomic: boolean;
}

// Screen Reader Announcement Manager
export class ScreenReaderManager {
  private config: ScreenReaderConfig;
  private liveRegions: Map<AnnouncementPriority, HTMLElement>;
  private messageQueue: AnnouncementMessage[] = [];
  private recentAnnouncements: Map<string, number> = new Map();
  private isProcessingQueue: boolean = false;
  private announcementCount: number = 0;
  private lastResetTime: number = Date.now();

  constructor(config: Partial<ScreenReaderConfig> = {}) {
    this.config = {
      enabled: true,
      politeAnnouncements: true,
      verboseMode: false,
      musicalFeedback: true,
      statusUpdates: true,
      lessonFeedback: true,
      autoReduce: true,
      maxAnnouncementsPerSecond: 3,
      ...config
    };

    this.liveRegions = new Map();
    this.setupLiveRegions();
  }

  private setupLiveRegions(): void {
    if (typeof window === 'undefined') return;

    // Create live regions for different priority levels
    const priorities: AnnouncementPriority[] = ['low', 'medium', 'high', 'urgent'];

    priorities.forEach(priority => {
      const liveRegion = document.createElement('div');
      liveRegion.id = `sr-live-region-${priority}`;
      liveRegion.className = 'sr-only';

      // Set ARIA attributes based on priority
      if (priority === 'urgent') {
        liveRegion.setAttribute('aria-live', 'assertive');
        liveRegion.setAttribute('aria-atomic', 'true');
      } else {
        liveRegion.setAttribute('aria-live', 'polite');
        liveRegion.setAttribute('aria-atomic', 'false');
      }

      // Hide visually but keep accessible to screen readers
      liveRegion.style.cssText = `
        position: absolute !important;
        left: -10000px !important;
        width: 1px !important;
        height: 1px !important;
        overflow: hidden !important;
        clip: rect(1px, 1px, 1px, 1px) !important;
        white-space: nowrap !important;
      `;

      document.body.appendChild(liveRegion);
      this.liveRegions.set(priority, liveRegion);
    });
  }

  // Main announcement method
  public announce(
    message: string,
    type: AnnouncementType = 'status',
    priority: AnnouncementPriority = 'medium',
    options: {
      immediate?: boolean;
      deduplicateKey?: string;
      atomic?: boolean;
    } = {}
  ): void {
    if (!this.config.enabled) return;

    // Check if we should reduce announcements
    if (this.config.autoReduce && this.shouldReduceAnnouncements()) {
      if (priority !== 'urgent') return;
    }

    // Create announcement message
    const announcement: AnnouncementMessage = {
      id: this.generateMessageId(),
      type,
      message: this.processMessage(message, type),
      priority,
      timestamp: Date.now(),
      live: priority === 'urgent' ? 'assertive' : 'polite',
      atomic: options.atomic ?? (priority === 'urgent')
    };

    // Handle deduplication
    if (options.deduplicateKey) {
      const recentTime = this.recentAnnouncements.get(options.deduplicateKey);
      if (recentTime && (Date.now() - recentTime) < 1000) {
        return; // Skip duplicate announcement within 1 second
      }
      this.recentAnnouncements.set(options.deduplicateKey, Date.now());
    }

    if (options.immediate) {
      this.deliverAnnouncement(announcement);
    } else {
      this.queueAnnouncement(announcement);
    }
  }

  // Specialized announcement methods
  public announceNoteStart(pitch: number, velocity: number = 127): void {
    if (!this.config.musicalFeedback) return;

    const noteName = getMIDINoteName(pitch);
    const velocityDesc = velocity > 100 ? 'loud' : velocity > 64 ? 'medium' : 'soft';

    let message: string;
    if (this.config.verboseMode) {
      message = `Playing ${noteName}, ${velocityDesc} velocity`;
    } else {
      message = noteName;
    }

    this.announce(message, 'note-play', 'low', {
      deduplicateKey: `note-${pitch}`
    });
  }

  public announceNoteStop(pitch: number): void {
    if (!this.config.musicalFeedback || !this.config.verboseMode) return;

    const noteName = getMIDINoteName(pitch);
    this.announce(`Stopped ${noteName}`, 'note-stop', 'low', {
      deduplicateKey: `note-stop-${pitch}`
    });
  }

  public announceChord(pitches: number[]): void {
    if (!this.config.musicalFeedback) return;

    const noteNames = pitches.map(pitch => getMIDINoteName(pitch));
    let message: string;

    if (this.config.verboseMode) {
      message = `Playing chord: ${noteNames.join(', ')}`;
    } else {
      message = `${noteNames.length} note chord`;
    }

    this.announce(message, 'chord-play', 'medium');
  }

  public announceRecordingStart(): void {
    if (!this.config.statusUpdates) return;
    this.announce('Recording started', 'recording-start', 'medium', { immediate: true });
  }

  public announceRecordingStop(duration?: number): void {
    if (!this.config.statusUpdates) return;

    let message = 'Recording stopped';
    if (duration && this.config.verboseMode) {
      const seconds = Math.round(duration / 1000);
      message += `, ${seconds} seconds recorded`;
    }

    this.announce(message, 'recording-stop', 'medium', { immediate: true });
  }

  public announcePlaybackStart(recordingName?: string): void {
    if (!this.config.statusUpdates) return;

    let message = 'Playback started';
    if (recordingName && this.config.verboseMode) {
      message = `Playing ${recordingName}`;
    }

    this.announce(message, 'playback-start', 'medium');
  }

  public announcePlaybackStop(): void {
    if (!this.config.statusUpdates) return;
    this.announce('Playback stopped', 'playback-stop', 'medium');
  }

  public announceMetronomeStart(tempo: number): void {
    if (!this.config.statusUpdates) return;

    let message: string;
    if (this.config.verboseMode) {
      message = `Metronome started at ${tempo} beats per minute`;
    } else {
      message = 'Metronome started';
    }

    this.announce(message, 'metronome-start', 'medium');
  }

  public announceMetronomeStop(): void {
    if (!this.config.statusUpdates) return;
    this.announce('Metronome stopped', 'metronome-stop', 'medium');
  }

  public announceLessonStart(lessonTitle: string, difficulty?: number): void {
    if (!this.config.lessonFeedback) return;

    let message = `Starting lesson: ${lessonTitle}`;
    if (difficulty && this.config.verboseMode) {
      message += `, difficulty level ${difficulty}`;
    }

    this.announce(message, 'lesson-start', 'high', { immediate: true });
  }

  public announceLessonComplete(lessonTitle: string, score?: number): void {
    if (!this.config.lessonFeedback) return;

    let message = `Lesson complete: ${lessonTitle}`;
    if (score !== undefined) {
      message += `, score: ${score}%`;
    }

    this.announce(message, 'lesson-complete', 'high', { immediate: true, atomic: true });
  }

  public announceExerciseFeedback(isCorrect: boolean, feedback?: string): void {
    if (!this.config.lessonFeedback) return;

    let message = isCorrect ? 'Correct!' : 'Incorrect';
    if (feedback && this.config.verboseMode) {
      message += `. ${feedback}`;
    }

    this.announce(message, 'exercise-feedback', 'high', { immediate: true });
  }

  public announceNavigation(destination: string): void {
    const message = `Navigated to ${destination}`;
    this.announce(message, 'navigation', 'medium');
  }

  public announceError(error: string): void {
    this.announce(`Error: ${error}`, 'error', 'urgent', { immediate: true, atomic: true });
  }

  public announceSuccess(message: string): void {
    this.announce(message, 'success', 'high', { immediate: true });
  }

  public announceVolumeChange(volume: number): void {
    if (!this.config.statusUpdates) return;
    const percentage = Math.round(volume * 100);
    this.announce(`Volume ${percentage}%`, 'status', 'low', {
      deduplicateKey: 'volume'
    });
  }

  public announceTempoChange(tempo: number): void {
    if (!this.config.statusUpdates) return;
    this.announce(`Tempo ${tempo} BPM`, 'status', 'low', {
      deduplicateKey: 'tempo'
    });
  }

  // Queue management
  private queueAnnouncement(announcement: AnnouncementMessage): void {
    // Remove old low-priority messages to prevent queue buildup
    if (announcement.priority === 'low') {
      this.messageQueue = this.messageQueue.filter(msg =>
        msg.priority !== 'low' || (Date.now() - msg.timestamp) < 2000
      );
    }

    this.messageQueue.push(announcement);
    this.processQueue();
  }

  private async processQueue(): Promise<void> {
    if (this.isProcessingQueue) return;
    this.isProcessingQueue = true;

    while (this.messageQueue.length > 0) {
      // Sort by priority and timestamp
      this.messageQueue.sort((a, b) => {
        const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
        const aPriority = priorityOrder[a.priority];
        const bPriority = priorityOrder[b.priority];

        if (aPriority !== bPriority) {
          return bPriority - aPriority;
        }
        return a.timestamp - b.timestamp;
      });

      const announcement = this.messageQueue.shift()!;
      await this.deliverAnnouncement(announcement);

      // Small delay between announcements to prevent overwhelming
      if (this.messageQueue.length > 0) {
        await this.delay(200);
      }
    }

    this.isProcessingQueue = false;
  }

  private async deliverAnnouncement(announcement: AnnouncementMessage): Promise<void> {
    const liveRegion = this.liveRegions.get(announcement.priority);
    if (!liveRegion) return;

    // Update live region attributes if needed
    if (liveRegion.getAttribute('aria-live') !== announcement.live) {
      liveRegion.setAttribute('aria-live', announcement.live);
    }

    if (liveRegion.getAttribute('aria-atomic') !== String(announcement.atomic)) {
      liveRegion.setAttribute('aria-atomic', String(announcement.atomic));
    }

    // Clear and set new content
    liveRegion.textContent = '';

    // Small delay to ensure screen reader notices the change
    await this.delay(50);

    liveRegion.textContent = announcement.message;

    // Track announcement count for auto-reduction
    this.trackAnnouncement();

    // Clear after a delay to prevent accumulation
    setTimeout(() => {
      if (liveRegion.textContent === announcement.message) {
        liveRegion.textContent = '';
      }
    }, 5000);
  }

  private processMessage(message: string, type: AnnouncementType): string {
    // Add context or modify message based on type and configuration
    if (!this.config.verboseMode) {
      // Shorten messages in non-verbose mode
      switch (type) {
        case 'recording-start':
          return 'Recording';
        case 'recording-stop':
          return 'Stopped';
        case 'playback-start':
          return 'Playing';
        case 'playback-stop':
          return 'Stopped';
        default:
          return message;
      }
    }

    return message;
  }

  private shouldReduceAnnouncements(): boolean {
    const now = Date.now();

    // Reset counter every second
    if (now - this.lastResetTime > 1000) {
      this.announcementCount = 0;
      this.lastResetTime = now;
    }

    return this.announcementCount >= this.config.maxAnnouncementsPerSecond;
  }

  private trackAnnouncement(): void {
    this.announcementCount++;
  }

  private generateMessageId(): string {
    return `sr-msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Configuration methods
  public enable(): void {
    this.config.enabled = true;
  }

  public disable(): void {
    this.config.enabled = false;
    this.clearAllAnnouncements();
  }

  public setVerboseMode(enabled: boolean): void {
    this.config.verboseMode = enabled;
  }

  public setMusicalFeedback(enabled: boolean): void {
    this.config.musicalFeedback = enabled;
  }

  public setStatusUpdates(enabled: boolean): void {
    this.config.statusUpdates = enabled;
  }

  public setLessonFeedback(enabled: boolean): void {
    this.config.lessonFeedback = enabled;
  }

  public clearAllAnnouncements(): void {
    this.messageQueue = [];
    this.liveRegions.forEach(region => {
      region.textContent = '';
    });
  }

  public getConfig(): ScreenReaderConfig {
    return { ...this.config };
  }

  public updateConfig(newConfig: Partial<ScreenReaderConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  // Cleanup
  public destroy(): void {
    this.clearAllAnnouncements();
    this.liveRegions.forEach(region => {
      if (region.parentNode) {
        region.parentNode.removeChild(region);
      }
    });
    this.liveRegions.clear();
  }
}

// Singleton instance
let screenReaderManager: ScreenReaderManager | null = null;

// Get or create screen reader manager
export function getScreenReaderManager(config?: Partial<ScreenReaderConfig>): ScreenReaderManager {
  if (!screenReaderManager) {
    screenReaderManager = new ScreenReaderManager(config);
  }
  return screenReaderManager;
}

// React hook for screen reader announcements
export function useScreenReader(config?: Partial<ScreenReaderConfig>) {
  const manager = getScreenReaderManager(config);

  return {
    announce: manager.announce.bind(manager),
    announceNoteStart: manager.announceNoteStart.bind(manager),
    announceNoteStop: manager.announceNoteStop.bind(manager),
    announceChord: manager.announceChord.bind(manager),
    announceRecordingStart: manager.announceRecordingStart.bind(manager),
    announceRecordingStop: manager.announceRecordingStop.bind(manager),
    announcePlaybackStart: manager.announcePlaybackStart.bind(manager),
    announcePlaybackStop: manager.announcePlaybackStop.bind(manager),
    announceMetronomeStart: manager.announceMetronomeStart.bind(manager),
    announceMetronomeStop: manager.announceMetronomeStop.bind(manager),
    announceLessonStart: manager.announceLessonStart.bind(manager),
    announceLessonComplete: manager.announceLessonComplete.bind(manager),
    announceExerciseFeedback: manager.announceExerciseFeedback.bind(manager),
    announceNavigation: manager.announceNavigation.bind(manager),
    announceError: manager.announceError.bind(manager),
    announceSuccess: manager.announceSuccess.bind(manager),
    announceVolumeChange: manager.announceVolumeChange.bind(manager),
    announceTempoChange: manager.announceTempoChange.bind(manager),
    enable: manager.enable.bind(manager),
    disable: manager.disable.bind(manager),
    setVerboseMode: manager.setVerboseMode.bind(manager),
    setMusicalFeedback: manager.setMusicalFeedback.bind(manager),
    setStatusUpdates: manager.setStatusUpdates.bind(manager),
    setLessonFeedback: manager.setLessonFeedback.bind(manager),
    clearAllAnnouncements: manager.clearAllAnnouncements.bind(manager)
  };
}

// Convenience functions
export function announceNote(pitch: number, velocity?: number): void {
  getScreenReaderManager().announceNoteStart(pitch, velocity);
}

export function announceChord(pitches: number[]): void {
  getScreenReaderManager().announceChord(pitches);
}

export function announceStatus(message: string, priority: AnnouncementPriority = 'medium'): void {
  getScreenReaderManager().announce(message, 'status', priority);
}

export function announceError(error: string): void {
  getScreenReaderManager().announceError(error);
}

export function announceSuccess(message: string): void {
  getScreenReaderManager().announceSuccess(message);
}

export default ScreenReaderManager;