import { z } from 'zod';

export const NoteEventSchema = z.object({
  id: z.string(),
  pitch: z.number().min(21).max(108), // MIDI note range A0-C8
  velocity: z.number().min(0).max(127),
  startTime: z.number().min(0),
  duration: z.number().min(0),
  source: z.enum(['keyboard', 'mouse', 'midi', 'touch'])
});

export const RecordingSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(200),
  duration: z.number().min(0),
  createdAt: z.date(),
  audioBlob: z.instanceof(Blob),
  noteEvents: z.array(NoteEventSchema),
  tempo: z.number().min(60).max(200),
  isLooping: z.boolean()
});

export type NoteEvent = z.infer<typeof NoteEventSchema>;
export type Recording = z.infer<typeof RecordingSchema>;

export class RecordingModel {
  private data: Recording;

  constructor(data: Recording) {
    this.data = RecordingSchema.parse(data);
  }

  get id(): string {
    return this.data.id;
  }

  get name(): string {
    return this.data.name;
  }

  get duration(): number {
    return this.data.duration;
  }

  get createdAt(): Date {
    return this.data.createdAt;
  }

  get audioBlob(): Blob {
    return this.data.audioBlob;
  }

  get noteEvents(): NoteEvent[] {
    return this.data.noteEvents;
  }

  get tempo(): number {
    return this.data.tempo;
  }

  get isLooping(): boolean {
    return this.data.isLooping;
  }

  setName(name: string): void {
    this.data.name = RecordingSchema.shape.name.parse(name);
  }

  setLooping(isLooping: boolean): void {
    this.data.isLooping = isLooping;
  }

  setTempo(tempo: number): void {
    this.data.tempo = RecordingSchema.shape.tempo.parse(tempo);
  }

  addNoteEvent(noteEvent: NoteEvent): void {
    const validatedEvent = NoteEventSchema.parse(noteEvent);
    this.data.noteEvents.push(validatedEvent);
  }

  removeNoteEvent(eventId: string): void {
    this.data.noteEvents = this.data.noteEvents.filter(event => event.id !== eventId);
  }

  getDurationInSeconds(): number {
    return Math.round(this.data.duration / 1000);
  }

  getFormattedDuration(): string {
    const totalSeconds = this.getDurationInSeconds();
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  toJSON(): Recording {
    return { ...this.data };
  }

  static create(params: {
    name: string;
    audioBlob: Blob;
    noteEvents: NoteEvent[];
    tempo?: number;
    isLooping?: boolean;
  }): RecordingModel {
    const recording: Recording = {
      id: globalThis.crypto?.randomUUID() || `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      name: params.name,
      duration: 0, // Will be calculated from noteEvents
      createdAt: new Date(),
      audioBlob: params.audioBlob,
      noteEvents: params.noteEvents,
      tempo: params.tempo || 120,
      isLooping: params.isLooping || false
    };

    // Calculate duration from note events
    if (params.noteEvents.length > 0) {
      const lastEvent = params.noteEvents.reduce((last, current) =>
        (current.startTime + current.duration) > (last.startTime + last.duration) ? current : last
      );
      recording.duration = lastEvent.startTime + lastEvent.duration;
    }

    return new RecordingModel(recording);
  }

  static fromJSON(data: Recording): RecordingModel {
    return new RecordingModel({
      ...data,
      createdAt: new Date(data.createdAt)
    });
  }
}

export function createNoteEvent(params: {
  pitch: number;
  velocity: number;
  startTime: number;
  duration: number;
  source: NoteEvent['source'];
}): NoteEvent {
  return NoteEventSchema.parse({
    id: globalThis.crypto?.randomUUID() || `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
    ...params
  });
}