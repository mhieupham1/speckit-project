# Quickstart Guide: Browser-Based Piano Learning Tool

**Date**: 2025-09-14
**Feature**: Browser-Based Piano Learning Tool
**Phase**: Phase 1 Design

## Development Setup

### Prerequisites
- Node.js 18+
- Modern browser with Web Audio API support
- Git for version control

### Quick Start Commands
```bash
# Clone and setup
git clone <repository-url>
cd piano-learning-tool
npm install

# Development
npm run dev          # Start development server
npm run build        # Build for production
npm run preview      # Preview production build

# Testing
npm run test         # Run unit tests with Vitest
npm run test:e2e     # Run E2E tests with Playwright
npm run test:watch   # Run tests in watch mode

# Quality
npm run lint         # ESLint code checking
npm run format       # Prettier code formatting
npm run type-check   # TypeScript type checking
```

### Technology Stack
- **Frontend**: Preact + TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS
- **State Management**: Zustand
- **Audio**: Web Audio API (+ selective Tone.js)
- **Storage**: IndexedDB
- **PWA**: Workbox
- **Testing**: Vitest + Playwright

## User Journey Validation

### 1. First Launch (1-minute onboarding goal)
```
✅ User opens app in browser
✅ Piano keyboard renders immediately
✅ Audio context initialized on first interaction
✅ Default settings loaded (volume, key mappings)
✅ No login or setup required
✅ Clear visual indicators for interactive elements
```

**Expected Outcome**: User can play their first note within 60 seconds

### 2. Basic Piano Playing
```
✅ Click/tap piano key → audio plays within 100ms
✅ Computer keyboard A-J keys → white piano keys
✅ Computer keyboard W-E-T-Y-U → black piano keys
✅ Multiple keys can be pressed simultaneously
✅ Visual feedback shows pressed keys
✅ Volume control adjusts audio output
```

**Expected Outcome**: Responsive, low-latency piano playing experience

### 3. Recording & Playback
```
✅ Click "Record" button → recording indicator appears
✅ Play notes while recording → notes captured
✅ Click "Stop" → recording saved automatically
✅ Click "Play" → recording plays with visual key highlighting
✅ Toggle loop mode → recording repeats continuously
✅ Click "Export" → WAV file downloads
```

**Expected Outcome**: Seamless recording and playback workflow

### 4. Lessons & Learning
```
✅ Browse available lessons (scales, chords, ear training)
✅ Select "C Major Scale" lesson
✅ Follow highlighted key sequence
✅ Complete lesson with accuracy feedback
✅ Progress saved automatically
✅ Recommendations for next lessons
```

**Expected Outcome**: Guided learning experience with clear progression

### 5. Offline Functionality
```
✅ Disconnect from internet
✅ App continues to function normally
✅ Can still play piano, record, and access lessons
✅ Data persists between sessions
✅ Service worker handles resource caching
```

**Expected Outcome**: Full offline PWA experience

### 6. Mobile Experience
```
✅ Responsive layout on mobile devices
✅ Touch input works for piano keys
✅ Multi-touch support for chords
✅ Proper touch target sizes (minimum 44px)
✅ No unintended scrolling during play
✅ Audio works on mobile browsers
```

**Expected Outcome**: Native-like mobile experience

### 7. Accessibility Features
```
✅ Screen reader announces key presses
✅ Keyboard navigation works throughout app
✅ ARIA labels on all interactive elements
✅ High contrast mode available
✅ Reduced motion respects user preferences
✅ Focus indicators clearly visible
```

**Expected Outcome**: Accessible to users with disabilities

## Performance Validation

### Audio Latency Testing
```bash
# Manual testing steps:
1. Open browser developer tools
2. Navigate to Performance tab
3. Start recording
4. Play piano keys rapidly
5. Measure time from input to audio output
6. Target: <100ms on desktop, <150ms on mobile
```

### Bundle Size Monitoring
```bash
# Check bundle sizes
npm run build
npm run analyze    # Bundle analyzer

# Targets:
# - Initial JS bundle: <200KB gzipped
# - CSS bundle: <50KB gzipped
# - Audio samples: Lazy loaded
```

### PWA Performance
```bash
# Lighthouse audit
npm install -g lighthouse
lighthouse http://localhost:3000 --view

# Targets:
# - Performance: >90
# - Accessibility: >95
# - Best Practices: >90
# - SEO: >90
# - PWA: 100
```

## Integration Testing Scenarios

### Core Audio Engine Integration
```typescript
// Test that audio engine meets latency requirements
describe('Audio Engine Latency', () => {
  test('should play note within 100ms', async () => {
    const startTime = performance.now();
    await audioEngine.playNote(60, 100);
    const endTime = performance.now();
    expect(endTime - startTime).toBeLessThan(100);
  });
});
```

### Storage Integration
```typescript
// Test that recordings persist correctly
describe('Recording Persistence', () => {
  test('should save and retrieve recording', async () => {
    const recording = await recordingEngine.stopRecording();
    await storageEngine.saveRecording(recording);
    const retrieved = await storageEngine.getRecording(recording.id);
    expect(retrieved).toEqual(recording);
  });
});
```

### PWA Integration
```typescript
// Test offline functionality
describe('Offline Functionality', () => {
  test('should work without network', async () => {
    // Simulate offline
    await page.setOfflineMode(true);
    // Verify app still functions
    await page.click('[data-testid="piano-key-c4"]');
    // Should still hear audio and see visual feedback
  });
});
```

## Common Issues & Solutions

### Audio Context Issues
```
Issue: "AudioContext was not allowed to start"
Solution: Initialize audio context after user gesture
Code: await audioContext.resume()
```

### Mobile Audio Problems
```
Issue: Audio doesn't play on iOS Safari
Solution: Use Web Audio API, not HTML5 audio
Code: Use AudioBuffer instead of <audio> elements
```

### Service Worker Caching
```
Issue: Updates not appearing
Solution: Implement proper cache versioning
Code: Use Workbox injectManifest for control
```

### IndexedDB Quota Issues
```
Issue: Storage quota exceeded
Solution: Implement cleanup strategies
Code: Monitor usage and delete old recordings
```

## Development Workflow

### Feature Development
1. Create feature branch from main
2. Write tests first (TDD approach)
3. Implement feature to pass tests
4. Run full test suite
5. Check performance impact
6. Create pull request

### Testing Strategy
1. **Unit Tests**: Individual components and functions
2. **Integration Tests**: Component interactions
3. **E2E Tests**: Complete user workflows
4. **Performance Tests**: Audio latency and bundle size
5. **Accessibility Tests**: Screen reader and keyboard navigation

### Deployment Checklist
- [ ] All tests passing
- [ ] Bundle size within limits
- [ ] Lighthouse score meets targets
- [ ] Accessibility audit passed
- [ ] Cross-browser testing completed
- [ ] PWA manifest valid
- [ ] Service worker functioning

This quickstart guide ensures developers can quickly validate the core functionality while maintaining the performance and accessibility requirements specified in the feature requirements.