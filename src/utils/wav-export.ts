/**
 * WAV export functionality with proper encoding
 * Supports multiple bit depths, sample rates, and channel configurations
 */

export interface WAVExportOptions {
  bitDepth: 16 | 24 | 32;
  sampleRate: number;
  numberOfChannels: 1 | 2;
  format: 'PCM' | 'IEEE_FLOAT';
  normalize: boolean;
  fadeIn?: number; // in seconds
  fadeOut?: number; // in seconds
  trim?: { start: number; end: number }; // in seconds
}

export interface WAVMetadata {
  title?: string;
  artist?: string;
  album?: string;
  year?: number;
  comment?: string;
  genre?: string;
  duration: number;
}

export interface ExportProgress {
  stage: 'preparing' | 'encoding' | 'finalizing';
  progress: number; // 0-1
  estimatedTime?: number;
}

/**
 * High-quality WAV encoder with professional audio features
 */
export class WAVEncoder {
  private readonly options: WAVExportOptions;
  private progressCallback?: (progress: ExportProgress) => void;

  constructor(options: Partial<WAVExportOptions> = {}) {
    this.options = {
      bitDepth: 16,
      sampleRate: 44100,
      numberOfChannels: 2,
      format: 'PCM',
      normalize: false,
      ...options
    };
  }

  /**
   * Export AudioBuffer to WAV file with professional quality
   */
  async exportToWAV(
    audioBuffer: AudioBuffer,
    metadata?: WAVMetadata,
    onProgress?: (progress: ExportProgress) => void
  ): Promise<Blob> {
    this.progressCallback = onProgress;

    try {
      // Stage 1: Prepare audio data
      this.reportProgress('preparing', 0);
      const processedBuffer = await this.preprocessAudio(audioBuffer);

      // Stage 2: Encode to WAV format
      this.reportProgress('encoding', 0);
      const wavData = await this.encodeToWAV(processedBuffer, metadata);

      // Stage 3: Finalize
      this.reportProgress('finalizing', 0.9);
      const blob = new Blob([wavData], { type: 'audio/wav' });

      this.reportProgress('finalizing', 1);
      return blob;
    } catch (error) {
      throw new Error(`WAV export failed: ${error}`);
    }
  }

  /**
   * Export multiple AudioBuffers as multi-track WAV
   */
  async exportMultiTrack(
    tracks: Array<{ buffer: AudioBuffer; name: string; gain?: number }>,
    metadata?: WAVMetadata,
    onProgress?: (progress: ExportProgress) => void
  ): Promise<Blob> {
    this.progressCallback = onProgress;

    // Mix tracks together
    this.reportProgress('preparing', 0);
    const mixedBuffer = this.mixTracks(tracks);

    return this.exportToWAV(mixedBuffer, metadata, onProgress);
  }

  /**
   * Create downloadable WAV file
   */
  static createDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = filename;
    link.style.display = 'none';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  // Private methods

  private async preprocessAudio(audioBuffer: AudioBuffer): Promise<AudioBuffer> {
    let processedBuffer = audioBuffer;

    // Apply trimming if specified
    if (this.options.trim) {
      processedBuffer = this.trimAudio(processedBuffer, this.options.trim);
      this.reportProgress('preparing', 0.2);
    }

    // Resample if needed
    if (processedBuffer.sampleRate !== this.options.sampleRate) {
      processedBuffer = await this.resampleAudio(processedBuffer, this.options.sampleRate);
      this.reportProgress('preparing', 0.4);
    }

    // Convert to target channel count
    if (processedBuffer.numberOfChannels !== this.options.numberOfChannels) {
      processedBuffer = this.convertChannels(processedBuffer, this.options.numberOfChannels);
      this.reportProgress('preparing', 0.6);
    }

    // Apply fades
    if (this.options.fadeIn || this.options.fadeOut) {
      processedBuffer = this.applyFades(processedBuffer);
      this.reportProgress('preparing', 0.8);
    }

    // Normalize if requested
    if (this.options.normalize) {
      processedBuffer = this.normalizeAudio(processedBuffer);
    }

    this.reportProgress('preparing', 1);
    return processedBuffer;
  }

  private async encodeToWAV(audioBuffer: AudioBuffer, metadata?: WAVMetadata): Promise<ArrayBuffer> {
    const { sampleRate, numberOfChannels } = audioBuffer;
    const length = audioBuffer.length;
    const bytesPerSample = this.getBytesPerSample();
    const blockAlign = numberOfChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = length * blockAlign;

    // Calculate header size (44 bytes for standard WAV + metadata)
    let headerSize = 44;
    const metadataChunk = metadata ? this.createMetadataChunk(metadata) : null;
    if (metadataChunk) {
      headerSize += metadataChunk.byteLength;
    }

    // Create WAV file buffer
    const buffer = new ArrayBuffer(headerSize + dataSize);
    const view = new DataView(buffer);
    let offset = 0;

    // RIFF header
    this.writeString(view, offset, 'RIFF'); offset += 4;
    view.setUint32(offset, buffer.byteLength - 8, true); offset += 4;
    this.writeString(view, offset, 'WAVE'); offset += 4;

    // fmt chunk
    this.writeString(view, offset, 'fmt '); offset += 4;
    view.setUint32(offset, 16, true); offset += 4; // chunk size
    view.setUint16(offset, this.getFormatCode(), true); offset += 2; // audio format
    view.setUint16(offset, numberOfChannels, true); offset += 2;
    view.setUint32(offset, sampleRate, true); offset += 4;
    view.setUint32(offset, byteRate, true); offset += 4;
    view.setUint16(offset, blockAlign, true); offset += 2;
    view.setUint16(offset, this.options.bitDepth, true); offset += 2;

    // Add metadata chunk if present
    if (metadataChunk) {
      new Uint8Array(buffer, offset, metadataChunk.byteLength)
        .set(new Uint8Array(metadataChunk));
      offset += metadataChunk.byteLength;
    }

    // data chunk header
    this.writeString(view, offset, 'data'); offset += 4;
    view.setUint32(offset, dataSize, true); offset += 4;

    // Write audio data
    await this.writeAudioData(audioBuffer, view, offset);

    return buffer;
  }

  private async writeAudioData(audioBuffer: AudioBuffer, view: DataView, offset: number): Promise<void> {
    const { numberOfChannels, length } = audioBuffer;
    const channels = [];

    // Get channel data
    for (let ch = 0; ch < numberOfChannels; ch++) {
      channels.push(audioBuffer.getChannelData(ch));
    }

    // Write samples
    const chunkSize = Math.ceil(length / 100); // Process in chunks for progress reporting

    for (let i = 0; i < length; i += chunkSize) {
      const end = Math.min(i + chunkSize, length);

      for (let sample = i; sample < end; sample++) {
        for (let ch = 0; ch < numberOfChannels; ch++) {
          const floatSample = channels[ch][sample];
          this.writeSample(view, offset, floatSample);
          offset += this.getBytesPerSample();
        }
      }

      // Report encoding progress
      this.reportProgress('encoding', i / length);

      // Allow other operations to run
      if (i % (chunkSize * 10) === 0) {
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }

    this.reportProgress('encoding', 1);
  }

  private writeSample(view: DataView, offset: number, sample: number): void {
    // Clamp sample to prevent distortion
    sample = Math.max(-1, Math.min(1, sample));

    switch (this.options.bitDepth) {
      case 16:
        const int16Sample = Math.round(sample * 0x7FFF);
        view.setInt16(offset, int16Sample, true);
        break;

      case 24:
        const int24Sample = Math.round(sample * 0x7FFFFF);
        view.setUint8(offset, int24Sample & 0xFF);
        view.setUint8(offset + 1, (int24Sample >> 8) & 0xFF);
        view.setUint8(offset + 2, (int24Sample >> 16) & 0xFF);
        break;

      case 32:
        if (this.options.format === 'IEEE_FLOAT') {
          view.setFloat32(offset, sample, true);
        } else {
          const int32Sample = Math.round(sample * 0x7FFFFFFF);
          view.setInt32(offset, int32Sample, true);
        }
        break;
    }
  }

  private trimAudio(audioBuffer: AudioBuffer, trim: { start: number; end: number }): AudioBuffer {
    const { sampleRate, numberOfChannels } = audioBuffer;
    const startSample = Math.floor(trim.start * sampleRate);
    const endSample = Math.floor(trim.end * sampleRate);
    const newLength = endSample - startSample;

    const audioContext = new AudioContext();
    const newBuffer = audioContext.createBuffer(numberOfChannels, newLength, sampleRate);

    for (let ch = 0; ch < numberOfChannels; ch++) {
      const oldData = audioBuffer.getChannelData(ch);
      const newData = newBuffer.getChannelData(ch);

      for (let i = 0; i < newLength; i++) {
        newData[i] = oldData[startSample + i] || 0;
      }
    }

    return newBuffer;
  }

  private async resampleAudio(audioBuffer: AudioBuffer, targetSampleRate: number): Promise<AudioBuffer> {
    // Use OfflineAudioContext for high-quality resampling
    const offlineContext = new OfflineAudioContext(
      audioBuffer.numberOfChannels,
      Math.ceil(audioBuffer.length * targetSampleRate / audioBuffer.sampleRate),
      targetSampleRate
    );

    const source = offlineContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(offlineContext.destination);
    source.start();

    return offlineContext.startRendering();
  }

  private convertChannels(audioBuffer: AudioBuffer, targetChannels: 1 | 2): AudioBuffer {
    const { sampleRate, length, numberOfChannels } = audioBuffer;

    if (numberOfChannels === targetChannels) {
      return audioBuffer;
    }

    const audioContext = new AudioContext();
    const newBuffer = audioContext.createBuffer(targetChannels, length, sampleRate);

    if (targetChannels === 1 && numberOfChannels === 2) {
      // Stereo to mono: average L+R channels
      const leftData = audioBuffer.getChannelData(0);
      const rightData = audioBuffer.getChannelData(1);
      const monoData = newBuffer.getChannelData(0);

      for (let i = 0; i < length; i++) {
        monoData[i] = (leftData[i] + rightData[i]) * 0.5;
      }
    } else if (targetChannels === 2 && numberOfChannels === 1) {
      // Mono to stereo: duplicate channel
      const monoData = audioBuffer.getChannelData(0);
      const leftData = newBuffer.getChannelData(0);
      const rightData = newBuffer.getChannelData(1);

      for (let i = 0; i < length; i++) {
        leftData[i] = rightData[i] = monoData[i];
      }
    }

    return newBuffer;
  }

  private applyFades(audioBuffer: AudioBuffer): AudioBuffer {
    const { sampleRate, length, numberOfChannels } = audioBuffer;
    const audioContext = new AudioContext();
    const newBuffer = audioContext.createBuffer(numberOfChannels, length, sampleRate);

    const fadeInSamples = this.options.fadeIn ? Math.floor(this.options.fadeIn * sampleRate) : 0;
    const fadeOutSamples = this.options.fadeOut ? Math.floor(this.options.fadeOut * sampleRate) : 0;

    for (let ch = 0; ch < numberOfChannels; ch++) {
      const sourceData = audioBuffer.getChannelData(ch);
      const targetData = newBuffer.getChannelData(ch);

      for (let i = 0; i < length; i++) {
        let gain = 1;

        // Apply fade in
        if (i < fadeInSamples) {
          gain *= i / fadeInSamples;
        }

        // Apply fade out
        if (i >= length - fadeOutSamples) {
          gain *= (length - i) / fadeOutSamples;
        }

        targetData[i] = sourceData[i] * gain;
      }
    }

    return newBuffer;
  }

  private normalizeAudio(audioBuffer: AudioBuffer): AudioBuffer {
    const { numberOfChannels, length } = audioBuffer;
    let maxAmplitude = 0;

    // Find peak amplitude across all channels
    for (let ch = 0; ch < numberOfChannels; ch++) {
      const data = audioBuffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        maxAmplitude = Math.max(maxAmplitude, Math.abs(data[i]));
      }
    }

    if (maxAmplitude === 0) return audioBuffer;

    // Apply normalization
    const audioContext = new AudioContext();
    const newBuffer = audioContext.createBuffer(numberOfChannels, length, audioBuffer.sampleRate);
    const gain = 0.95 / maxAmplitude; // Leave some headroom

    for (let ch = 0; ch < numberOfChannels; ch++) {
      const sourceData = audioBuffer.getChannelData(ch);
      const targetData = newBuffer.getChannelData(ch);

      for (let i = 0; i < length; i++) {
        targetData[i] = sourceData[i] * gain;
      }
    }

    return newBuffer;
  }

  private mixTracks(tracks: Array<{ buffer: AudioBuffer; name: string; gain?: number }>): AudioBuffer {
    if (tracks.length === 0) {
      throw new Error('No tracks provided for mixing');
    }

    // Find the longest track to determine output length
    const maxLength = Math.max(...tracks.map(t => t.buffer.length));
    const sampleRate = tracks[0].buffer.sampleRate;
    const numberOfChannels = this.options.numberOfChannels;

    const audioContext = new AudioContext();
    const mixedBuffer = audioContext.createBuffer(numberOfChannels, maxLength, sampleRate);

    // Mix all tracks
    for (let ch = 0; ch < numberOfChannels; ch++) {
      const mixedData = mixedBuffer.getChannelData(ch);

      for (const track of tracks) {
        const gain = track.gain ?? 1;
        const sourceChannels = track.buffer.numberOfChannels;

        // Choose source channel (use channel 0 for mono sources)
        const sourceChannel = Math.min(ch, sourceChannels - 1);
        const sourceData = track.buffer.getChannelData(sourceChannel);

        for (let i = 0; i < Math.min(track.buffer.length, maxLength); i++) {
          mixedData[i] += sourceData[i] * gain;
        }
      }
    }

    return mixedBuffer;
  }

  private createMetadataChunk(metadata: WAVMetadata): ArrayBuffer {
    // Create LIST INFO chunk for metadata
    const info = [
      { id: 'INAM', value: metadata.title || '' },
      { id: 'IART', value: metadata.artist || '' },
      { id: 'IPRD', value: metadata.album || '' },
      { id: 'ICRD', value: metadata.year?.toString() || '' },
      { id: 'ICMT', value: metadata.comment || '' },
      { id: 'IGNR', value: metadata.genre || '' }
    ].filter(item => item.value);

    if (info.length === 0) {
      return new ArrayBuffer(0);
    }

    // Calculate chunk size
    let chunkSize = 4; // 'INFO'
    for (const item of info) {
      chunkSize += 4 + 4 + Math.ceil((item.value.length + 1) / 2) * 2; // ID + size + padded string
    }

    const buffer = new ArrayBuffer(8 + chunkSize); // 'LIST' + size + data
    const view = new DataView(buffer);
    let offset = 0;

    // LIST chunk header
    this.writeString(view, offset, 'LIST'); offset += 4;
    view.setUint32(offset, chunkSize, true); offset += 4;
    this.writeString(view, offset, 'INFO'); offset += 4;

    // Write info items
    for (const item of info) {
      this.writeString(view, offset, item.id); offset += 4;
      const stringLength = item.value.length + 1; // Include null terminator
      const paddedLength = Math.ceil(stringLength / 2) * 2;

      view.setUint32(offset, paddedLength, true); offset += 4;

      for (let i = 0; i < item.value.length; i++) {
        view.setUint8(offset + i, item.value.charCodeAt(i));
      }
      view.setUint8(offset + item.value.length, 0); // null terminator

      offset += paddedLength;
    }

    return buffer;
  }

  private writeString(view: DataView, offset: number, string: string): void {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }

  private getBytesPerSample(): number {
    return this.options.bitDepth / 8;
  }

  private getFormatCode(): number {
    return this.options.format === 'IEEE_FLOAT' ? 3 : 1;
  }

  private reportProgress(stage: ExportProgress['stage'], progress: number): void {
    if (this.progressCallback) {
      this.progressCallback({ stage, progress });
    }
  }
}

/**
 * Utility functions for WAV export
 */
export const WAVUtils = {
  /**
   * Get optimal export settings based on audio content
   */
  getRecommendedSettings(audioBuffer: AudioBuffer): WAVExportOptions {
    return {
      bitDepth: audioBuffer.sampleRate > 48000 ? 24 : 16,
      sampleRate: Math.min(audioBuffer.sampleRate, 48000),
      numberOfChannels: audioBuffer.numberOfChannels as 1 | 2,
      format: 'PCM',
      normalize: true
    };
  },

  /**
   * Estimate file size for given settings
   */
  estimateFileSize(
    durationSeconds: number,
    options: WAVExportOptions
  ): { bytes: number; readable: string } {
    const samples = durationSeconds * options.sampleRate;
    const bytes = samples * options.numberOfChannels * (options.bitDepth / 8) + 44; // +44 for header

    const readable = bytes > 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
      : `${(bytes / 1024).toFixed(1)} KB`;

    return { bytes, readable };
  },

  /**
   * Validate export settings
   */
  validateSettings(options: WAVExportOptions): string[] {
    const errors: string[] = [];

    if (![16, 24, 32].includes(options.bitDepth)) {
      errors.push('Invalid bit depth. Must be 16, 24, or 32.');
    }

    if (options.sampleRate < 8000 || options.sampleRate > 192000) {
      errors.push('Invalid sample rate. Must be between 8kHz and 192kHz.');
    }

    if (![1, 2].includes(options.numberOfChannels)) {
      errors.push('Invalid channel count. Must be 1 (mono) or 2 (stereo).');
    }

    if (options.bitDepth === 32 && options.format !== 'IEEE_FLOAT') {
      errors.push('32-bit audio should use IEEE_FLOAT format for best quality.');
    }

    return errors;
  }
};

// Export commonly used presets
export const WAVPresets = {
  CD_QUALITY: {
    bitDepth: 16 as const,
    sampleRate: 44100,
    numberOfChannels: 2 as const,
    format: 'PCM' as const,
    normalize: true
  },

  HIGH_QUALITY: {
    bitDepth: 24 as const,
    sampleRate: 48000,
    numberOfChannels: 2 as const,
    format: 'PCM' as const,
    normalize: true
  },

  PODCAST: {
    bitDepth: 16 as const,
    sampleRate: 44100,
    numberOfChannels: 1 as const,
    format: 'PCM' as const,
    normalize: true
  },

  STUDIO: {
    bitDepth: 32 as const,
    sampleRate: 96000,
    numberOfChannels: 2 as const,
    format: 'IEEE_FLOAT' as const,
    normalize: false
  }
};