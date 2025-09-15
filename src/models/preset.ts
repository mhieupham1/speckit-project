import { z } from 'zod';

export const KeyMappingSchema = z.object({
  keyCode: z.string(),
  pianoKey: z.number().min(21).max(108), // MIDI note range A0-C8
  isCustom: z.boolean()
});

export const PresetSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  volume: z.number().min(0).max(1),
  metronomeEnabled: z.boolean(),
  metronomeTempo: z.number().min(60).max(200),
  keyMappings: z.array(KeyMappingSchema),
  favoriteFeatures: z.array(z.string()),
  createdAt: z.date(),
  lastUsed: z.date()
});

export type KeyMapping = z.infer<typeof KeyMappingSchema>;
export type Preset = z.infer<typeof PresetSchema>;

export class PresetModel {
  private data: Preset;

  constructor(data: Preset) {
    this.data = PresetSchema.parse(data);
  }

  get id(): string {
    return this.data.id;
  }

  get name(): string {
    return this.data.name;
  }

  get volume(): number {
    return this.data.volume;
  }

  get metronomeEnabled(): boolean {
    return this.data.metronomeEnabled;
  }

  get metronomeTempo(): number {
    return this.data.metronomeTempo;
  }

  get keyMappings(): KeyMapping[] {
    return this.data.keyMappings;
  }

  get favoriteFeatures(): string[] {
    return this.data.favoriteFeatures;
  }

  get createdAt(): Date {
    return this.data.createdAt;
  }

  get lastUsed(): Date {
    return this.data.lastUsed;
  }

  setName(name: string): void {
    this.data.name = PresetSchema.shape.name.parse(name);
  }

  setVolume(volume: number): void {
    this.data.volume = PresetSchema.shape.volume.parse(volume);
  }

  setMetronomeEnabled(enabled: boolean): void {
    this.data.metronomeEnabled = enabled;
  }

  setMetronomeTempo(tempo: number): void {
    this.data.metronomeTempo = PresetSchema.shape.metronomeTempo.parse(tempo);
  }

  setKeyMappings(mappings: KeyMapping[]): void {
    this.data.keyMappings = z.array(KeyMappingSchema).parse(mappings);
  }

  addKeyMapping(mapping: KeyMapping): void {
    const validatedMapping = KeyMappingSchema.parse(mapping);
    // Remove existing mapping for this key code if it exists
    this.data.keyMappings = this.data.keyMappings.filter(m => m.keyCode !== mapping.keyCode);
    this.data.keyMappings.push(validatedMapping);
  }

  removeKeyMapping(keyCode: string): void {
    this.data.keyMappings = this.data.keyMappings.filter(m => m.keyCode !== keyCode);
  }

  addFavoriteFeature(feature: string): void {
    if (!this.data.favoriteFeatures.includes(feature)) {
      this.data.favoriteFeatures.push(feature);
    }
  }

  removeFavoriteFeature(feature: string): void {
    this.data.favoriteFeatures = this.data.favoriteFeatures.filter(f => f !== feature);
  }

  updateLastUsed(): void {
    this.data.lastUsed = new Date();
  }

  getKeyMappingForCode(keyCode: string): KeyMapping | undefined {
    return this.data.keyMappings.find(m => m.keyCode === keyCode);
  }

  getPianoKeyForCode(keyCode: string): number | undefined {
    const mapping = this.getKeyMappingForCode(keyCode);
    return mapping?.pianoKey;
  }

  toJSON(): Preset {
    return { ...this.data };
  }

  static create(params: {
    name: string;
    volume?: number;
    metronomeEnabled?: boolean;
    metronomeTempo?: number;
    keyMappings?: KeyMapping[];
    favoriteFeatures?: string[];
  }): PresetModel {
    const preset: Preset = {
      id: globalThis.crypto?.randomUUID() || `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      name: params.name,
      volume: params.volume ?? 0.7,
      metronomeEnabled: params.metronomeEnabled ?? false,
      metronomeTempo: params.metronomeTempo ?? 120,
      keyMappings: params.keyMappings ?? [],
      favoriteFeatures: params.favoriteFeatures ?? [],
      createdAt: new Date(),
      lastUsed: new Date()
    };

    return new PresetModel(preset);
  }

  static fromJSON(data: Preset): PresetModel {
    return new PresetModel({
      ...data,
      createdAt: new Date(data.createdAt),
      lastUsed: new Date(data.lastUsed)
    });
  }

  static createDefault(): PresetModel {
    const defaultKeyMappings: KeyMapping[] = [
      // White keys (C4-B4)
      { keyCode: 'KeyA', pianoKey: 60, isCustom: false }, // C4
      { keyCode: 'KeyS', pianoKey: 62, isCustom: false }, // D4
      { keyCode: 'KeyD', pianoKey: 64, isCustom: false }, // E4
      { keyCode: 'KeyF', pianoKey: 65, isCustom: false }, // F4
      { keyCode: 'KeyG', pianoKey: 67, isCustom: false }, // G4
      { keyCode: 'KeyH', pianoKey: 69, isCustom: false }, // A4
      { keyCode: 'KeyJ', pianoKey: 71, isCustom: false }, // B4
      // Black keys
      { keyCode: 'KeyW', pianoKey: 61, isCustom: false }, // C#4
      { keyCode: 'KeyE', pianoKey: 63, isCustom: false }, // D#4
      { keyCode: 'KeyT', pianoKey: 66, isCustom: false }, // F#4
      { keyCode: 'KeyY', pianoKey: 68, isCustom: false }, // G#4
      { keyCode: 'KeyU', pianoKey: 70, isCustom: false }, // A#4
    ];

    return PresetModel.create({
      name: 'Default',
      volume: 0.7,
      metronomeEnabled: false,
      metronomeTempo: 120,
      keyMappings: defaultKeyMappings,
      favoriteFeatures: ['piano', 'recording']
    });
  }
}

export function createKeyMapping(params: {
  keyCode: string;
  pianoKey: number;
  isCustom?: boolean;
}): KeyMapping {
  return KeyMappingSchema.parse({
    keyCode: params.keyCode,
    pianoKey: params.pianoKey,
    isCustom: params.isCustom ?? true
  });
}