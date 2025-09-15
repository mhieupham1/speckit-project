# Research: Browser-Based Piano Learning Tool

**Date**: 2025-09-14
**Feature**: Browser-Based Piano Learning Tool
**Phase**: Phase 0 Research

## Audio Engine Architecture

### Decision: Web Audio API with Selective Tone.js Components
**Rationale**: Web Audio API provides superior latency performance achieving <20ms response times, well within the <100ms requirement. Direct AudioContext implementation offers precise timing control essential for musical applications.

**Alternatives Considered**:
- Pure Tone.js (rejected due to default 0.1s lookahead scheduling latency)
- Hybrid approach using Tone.js utilities with Web Audio timing (viable option)

**Implementation Notes**:
- Use `AudioContext.currentTime` for precise timing
- Set `latencyHint: "interactive"` on AudioContext
- Custom AudioBuffer management for piano samples
- Consider Tone.js only for effects processing, not core playback

## Progressive Web App Implementation

### Decision: Workbox Runtime Caching Strategy
**Rationale**: Runtime caching prevents overwhelming users with large initial downloads while ensuring proper audio streaming support. Workbox handles range requests correctly for audio playback.

**Alternatives Considered**:
- Aggressive precaching (rejected due to mobile data concerns)
- Cache API only (lacks sophisticated caching strategies)

**Implementation Notes**:
- `CacheFirst` strategy with `RangeRequestsPlugin` for audio files
- Use `crossorigin="anonymous"` on audio elements
- Handle partial content requests for streaming
- Cache versioning for audio sample updates

## Framework Selection

### Decision: Preact for Performance-Critical Audio Application
**Rationale**: 90% smaller bundle size (3KB vs 45KB) enables faster initial load. 43% better rendering performance with direct event handling reduces audio latency. Mobile-optimized architecture aligns with PWA goals.

**Alternatives Considered**:
- React (rejected due to bundle size and performance overhead)
- Vanilla JavaScript (considered but rejected for development complexity)

**Implementation Notes**:
- Use `preact/compat` for React ecosystem compatibility
- Direct event listeners for optimal piano key responsiveness
- Component memoization for audio-heavy interfaces
- Bundle splitting for non-critical features

## Audio Recording & Export

### Decision: ExtendableMediaRecorder with WAV Codec Polyfill
**Rationale**: Native MediaRecorder API lacks consistent WAV support across browsers. Third-party solutions provide reliable WAV export functionality with PCM codec fallbacks.

**Alternatives Considered**:
- Native MediaRecorder with WebM/MP4 conversion (requires server processing)
- Web Audio API PCM extraction (complex implementation)

**Implementation Notes**:
- `audio-recorder-polyfill` for Safari compatibility
- PCM codec fallback: `mimeType: 'audio/webm;codecs=pcm'`
- Format fallbacks for unsupported browsers
- Safari-specific error handling with retry logic

## Data Storage Strategy

### Decision: Structured IndexedDB with Separate Object Stores
**Rationale**: IndexedDB supports gigabytes of storage vs localStorage's 5MB limit. Atomic transactions ensure data consistency for offline-first applications.

**Alternatives Considered**:
- localStorage (insufficient capacity for audio data)
- Cache API only (lacks structured data capabilities)

**Implementation Notes**:
- Separate object stores for audio blobs and preset data
- Proper indexing for user presets
- Versioning strategy for preset data structures
- Handle Safari's 7-day ITP cleanup with data refresh

## MIDI Integration

### Decision: WebMIDI with Comprehensive Keyboard Fallbacks
**Rationale**: Progressive enhancement approach maximizes compatibility while providing enhanced experience for supported browsers (Chrome/Edge). QWERTY keyboard fallbacks ensure universal accessibility.

**Alternatives Considered**:
- MIDI-only implementation (limited browser support)
- Jazz-Plugin polyfill (adds installation complexity)

**Implementation Notes**:
- Detect WebMIDI support: `if (navigator.requestMIDIAccess)`
- QWERTY-to-piano key mapping as primary interface
- WebMIDI.js library for simplified MIDI handling
- Graceful permission request handling

## Accessibility Implementation

### Decision: ARIA-Compliant Piano Interface with Screen Reader Support
**Rationale**: ARIA roles and properties essential for assistive technology. Musical interfaces require special consideration for non-visual users following W3C standards.

**Alternatives Considered**:
- Basic semantic HTML only (insufficient for complex musical interfaces)
- Custom accessibility implementation (non-standard approach)

**Implementation Notes**:
- `role="button"` for piano keys with proper ARIA labels
- Consistent keyboard navigation (Tab, Arrow keys)
- Audio feedback for screen reader users
- `aria-pressed` for sustained notes or key states

## Mobile Touch Optimization

### Decision: Touch-Optimized Interface with 10-Point Multi-Touch Support
**Rationale**: Modern touchscreens support up to 10 simultaneous touches. Mobile accounts for significant traffic with growing conversion rates for web applications.

**Alternatives Considered**:
- Mouse event simulation (higher latency)
- Pointer events (less granular control)

**Implementation Notes**:
- Touch Events API for multi-touch piano playing
- 44px minimum touch target sizes
- Touch pressure for velocity-sensitive playing
- Vertical mobile layouts optimization
- Prevent default touch behaviors during play

## Audio Sample Management

### Decision: Dynamic Buffer Management with Intelligent Preloading
**Rationale**: AudioBuffer approach optimal for short piano samples. Dynamic loading prevents excessive memory usage while intelligent preloading ensures smooth performance.

**Alternatives Considered**:
- Aggressive preloading (excessive memory usage)
- On-demand loading only (potential playback gaps)

**Implementation Notes**:
- AudioBuffer for piano samples, MediaElement for long tracks
- Buffer reuse to avoid repeated network requests
- 30-second threshold for buffer reloading
- Exponential backoff for failed loads
- Preload commonly used keys (C, G, F major scales)

## Service Worker Patterns

### Decision: Runtime Caching with Range Request Support
**Rationale**: Runtime caching provides better user experience than aggressive precaching. Range request handling essential for proper audio streaming with robust Workbox implementation.

**Alternatives Considered**:
- Precaching all audio files (poor mobile experience)
- Manual cache management (complex and error-prone)

**Implementation Notes**:
- `CacheFirst` + `RangeRequestsPlugin` configuration
- `workbox-recipes` `warmStrategyCache` for critical samples
- Cache versioning with `injectManifest`
- Offline detection and graceful degradation
- Cache storage limit monitoring and cleanup

## Performance Architecture Summary

**Latency Target Achievement**: Web Audio API direct implementation achieves <20ms latency
**Onboarding Speed**: Preact's 3KB bundle + runtime caching enables sub-second initial load
**Offline Capability**: Service worker patterns + IndexedDB provide full offline functionality
**No Server Dependency**: Client-side implementations using only browser APIs
**Mobile Responsive**: Touch-optimized interface with proper mobile considerations

This architecture prioritizes performance and offline-first design while maintaining broad browser compatibility and comprehensive accessibility standards.