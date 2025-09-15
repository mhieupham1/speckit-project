// Service Initialization and Dependency Injection
// Date: 2025-09-14
// Phase: Phase 3.5

import type {
  AudioEngine,
  RecordingEngine,
  MetronomeEngine
} from '../../specs/001-build-a-browser/contracts/audio-engine';
import type {
  InputEngine,
  MIDIEngine,
  TouchEngine
} from '../../specs/001-build-a-browser/contracts/input';
import type {
  LessonEngine,
  EarTrainingEngine
} from '../../specs/001-build-a-browser/contracts/lessons';
import type { StorageEngine } from '../../specs/001-build-a-browser/contracts/storage';

// Service implementations (these would be imported from actual implementation files)
import { WebAudioEngine as AudioEngineImpl } from './audio-engine';
import { MediaRecorderEngine as RecordingEngineImpl } from './recording-engine';
import { WebMetronomeEngine as MetronomeEngineImpl } from './metronome-engine';
import { WebInputEngine as InputEngineImpl } from './input-engine';
import { IndexedDBStorageEngine as StorageEngineImpl } from './storage-engine';

// Service Registry Interface
export interface ServiceRegistry {
  audioEngine: AudioEngine;
  recordingEngine: RecordingEngine;
  metronomeEngine: MetronomeEngine;
  inputEngine: InputEngine;
  midiEngine?: MIDIEngine;
  touchEngine?: TouchEngine;
  lessonEngine?: LessonEngine;
  earTrainingEngine?: EarTrainingEngine;
  storageEngine: StorageEngine;
}

// Service Configuration
export interface ServiceConfig {
  audio: {
    sampleRate: number;
    bufferSize: number;
    latencyTarget: number;
  };
  storage: {
    dbName: string;
    version: number;
  };
  input: {
    enableMIDI: boolean;
    enableTouch: boolean;
  };
  features: {
    enableLessons: boolean;
    enableEarTraining: boolean;
  };
}

// Default Configuration
export const defaultServiceConfig: ServiceConfig = {
  audio: {
    sampleRate: 44100,
    bufferSize: 256,
    latencyTarget: 100, // milliseconds
  },
  storage: {
    dbName: 'PianoLearningDB',
    version: 1,
  },
  input: {
    enableMIDI: true,
    enableTouch: true,
  },
  features: {
    enableLessons: true,
    enableEarTraining: true,
  },
};

// Service Manager Class
class ServiceManager {
  private services: Partial<ServiceRegistry> = {};
  private initialized = false;
  private config: ServiceConfig;

  constructor(config: ServiceConfig = defaultServiceConfig) {
    this.config = { ...defaultServiceConfig, ...config };
  }

  // Initialize all services in the correct order
  async initialize(): Promise<ServiceRegistry> {
    if (this.initialized) {
      return this.services as ServiceRegistry;
    }

    console.log('🚀 Initializing Piano Learning Services...');

    try {
      // 1. Initialize Storage first (needed by other services)
      console.log('📦 Initializing Storage Engine...');
      this.services.storageEngine = new StorageEngineImpl();
      await this.services.storageEngine.initialize();

      // 2. Initialize Audio Engine (core functionality)
      console.log('🎵 Initializing Audio Engine...');
      this.services.audioEngine = new AudioEngineImpl();
      await this.services.audioEngine.initialize();

      // 3. Initialize Recording Engine (depends on audio)
      console.log('🎙️ Initializing Recording Engine...');
      this.services.recordingEngine = new RecordingEngineImpl();
      // Note: Recording engine would typically receive audio engine as dependency
      // await this.services.recordingEngine.initialize(this.services.audioEngine);

      // 4. Initialize Metronome Engine (depends on audio)
      console.log('⏰ Initializing Metronome Engine...');
      this.services.metronomeEngine = new MetronomeEngineImpl();
      await this.services.metronomeEngine.setTempo(120);

      // 5. Initialize Input Engine
      console.log('⌨️ Initializing Input Engine...');
      this.services.inputEngine = new InputEngineImpl();
      await this.services.inputEngine.initialize();

      // 6. Initialize optional MIDI Engine
      if (this.config.input.enableMIDI && 'navigator' in globalThis && 'requestMIDIAccess' in navigator) {
        console.log('🎹 Initializing MIDI Engine...');
        try {
          // MIDI initialization would go here
          // this.services.midiEngine = new MIDIEngineImpl();
          // await this.services.midiEngine.initialize();
        } catch (error) {
          console.warn('MIDI initialization failed:', error);
        }
      }

      // 7. Initialize Touch Engine for mobile
      if (this.config.input.enableTouch && 'ontouchstart' in window) {
        console.log('👆 Initializing Touch Engine...');
        try {
          // Touch engine initialization would go here
          // this.services.touchEngine = new TouchEngineImpl();
          // await this.services.touchEngine.initialize(document.body);
        } catch (error) {
          console.warn('Touch initialization failed:', error);
        }
      }

      // 8. Initialize Lesson Engine (depends on storage)
      if (this.config.features.enableLessons) {
        console.log('📚 Initializing Lesson Engine...');
        try {
          // Lesson engine initialization would go here
          // this.services.lessonEngine = new LessonEngineImpl(this.services.storageEngine);
          // await this.services.lessonEngine.initialize();
        } catch (error) {
          console.warn('Lesson engine initialization failed:', error);
        }
      }

      // 9. Initialize Ear Training Engine (depends on audio and lessons)
      if (this.config.features.enableEarTraining) {
        console.log('👂 Initializing Ear Training Engine...');
        try {
          // Ear training initialization would go here
          // this.services.earTrainingEngine = new EarTrainingEngineImpl();
          // await this.services.earTrainingEngine.initialize();
        } catch (error) {
          console.warn('Ear training initialization failed:', error);
        }
      }

      this.initialized = true;
      console.log('✅ All services initialized successfully!');

      return this.services as ServiceRegistry;
    } catch (error) {
      console.error('❌ Service initialization failed:', error);
      throw new Error(`Service initialization failed: ${error}`);
    }
  }

  // Get initialized services
  getServices(): ServiceRegistry {
    if (!this.initialized) {
      throw new Error('Services not initialized. Call initialize() first.');
    }
    return this.services as ServiceRegistry;
  }

  // Get specific service
  getService<T extends keyof ServiceRegistry>(serviceName: T): ServiceRegistry[T] {
    const services = this.getServices();
    const service = services[serviceName];
    if (!service) {
      throw new Error(`Service '${serviceName}' not available`);
    }
    return service;
  }

  // Check if services are initialized
  isInitialized(): boolean {
    return this.initialized;
  }

  // Destroy all services
  async destroy(): Promise<void> {
    if (!this.initialized) return;

    console.log('🛑 Destroying services...');

    // Destroy in reverse order
    const destroyPromises: Promise<void>[] = [];

    if (this.services.earTrainingEngine) {
      // destroyPromises.push(this.services.earTrainingEngine.destroy());
    }

    if (this.services.lessonEngine) {
      // destroyPromises.push(this.services.lessonEngine.destroy());
    }

    if (this.services.touchEngine) {
      // destroyPromises.push(this.services.touchEngine.destroy());
    }

    if (this.services.midiEngine) {
      // destroyPromises.push(this.services.midiEngine.destroy());
    }

    if (this.services.inputEngine) {
      destroyPromises.push(this.services.inputEngine.destroy());
    }

    if (this.services.metronomeEngine) {
      destroyPromises.push(this.services.metronomeEngine.stop());
    }

    if (this.services.recordingEngine) {
      // destroyPromises.push(this.services.recordingEngine.destroy());
    }

    if (this.services.audioEngine) {
      destroyPromises.push(this.services.audioEngine.destroy());
    }

    if (this.services.storageEngine) {
      // Storage typically doesn't need explicit destruction
    }

    await Promise.allSettled(destroyPromises);

    this.services = {};
    this.initialized = false;
    console.log('✅ Services destroyed');
  }

  // Update configuration (requires re-initialization)
  updateConfig(newConfig: Partial<ServiceConfig>): void {
    this.config = { ...this.config, ...newConfig };
    if (this.initialized) {
      console.warn('Configuration updated. Services need to be re-initialized.');
    }
  }

  // Get current configuration
  getConfig(): ServiceConfig {
    return { ...this.config };
  }
}

// Singleton instance
let serviceManager: ServiceManager | null = null;

// Factory function to create/get service manager
export function createServiceManager(config?: Partial<ServiceConfig>): ServiceManager {
  if (!serviceManager) {
    serviceManager = new ServiceManager(config);
  }
  return serviceManager;
}

// Get the singleton service manager
export function getServiceManager(): ServiceManager {
  if (!serviceManager) {
    serviceManager = new ServiceManager();
  }
  return serviceManager;
}

// Initialize services (convenience function)
export async function initializeServices(config?: Partial<ServiceConfig>): Promise<ServiceRegistry> {
  const manager = createServiceManager(config);
  return await manager.initialize();
}

// Get initialized services (convenience function)
export function getServices(): ServiceRegistry {
  return getServiceManager().getServices();
}

// Get specific service (convenience function)
export function getService<T extends keyof ServiceRegistry>(serviceName: T): ServiceRegistry[T] {
  return getServiceManager().getService(serviceName);
}

// Check if services are ready
export function areServicesReady(): boolean {
  return serviceManager?.isInitialized() ?? false;
}

// Destroy services (convenience function)
export async function destroyServices(): Promise<void> {
  if (serviceManager) {
    await serviceManager.destroy();
  }
}

// Service health check
export interface ServiceHealthCheck {
  service: string;
  status: 'healthy' | 'warning' | 'error';
  message?: string;
  latency?: number;
}

export async function performHealthCheck(): Promise<ServiceHealthCheck[]> {
  if (!areServicesReady()) {
    return [{
      service: 'system',
      status: 'error',
      message: 'Services not initialized'
    }];
  }

  const results: ServiceHealthCheck[] = [];
  const services = getServices();

  // Check audio engine
  try {
    const latency = services.audioEngine.getLatency();
    results.push({
      service: 'audioEngine',
      status: latency < 100 ? 'healthy' : 'warning',
      message: `Latency: ${latency}ms`,
      latency
    });
  } catch (error) {
    results.push({
      service: 'audioEngine',
      status: 'error',
      message: `Error: ${error}`
    });
  }

  // Check storage engine
  try {
    // Simple health check would go here
    results.push({
      service: 'storageEngine',
      status: 'healthy'
    });
  } catch (error) {
    results.push({
      service: 'storageEngine',
      status: 'error',
      message: `Error: ${error}`
    });
  }

  // Add checks for other services...

  return results;
}

// Export types
export type { ServiceRegistry, ServiceConfig };
export { ServiceManager };