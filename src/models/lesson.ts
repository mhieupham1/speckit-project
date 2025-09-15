import { z } from 'zod';
import { NoteEventSchema } from './recording.js';

export const CompletionCriteriaSchema = z.object({
  minAccuracy: z.number().min(0).max(100),
  maxErrors: z.number().min(0),
  tempoRequirement: z.number().min(60).max(200).nullable(),
  timeLimit: z.number().min(1).nullable()
});

export const LessonErrorSchema = z.object({
  type: z.enum(['wrong-note', 'timing', 'missing-note', 'extra-note']),
  expectedNote: z.number().min(21).max(108).optional(),
  actualNote: z.number().min(21).max(108).optional(),
  timestamp: z.number().min(0),
  severity: z.enum(['minor', 'major'])
});

export const LessonSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(1000),
  type: z.enum(['scale', 'chord', 'ear-training', 'technique']),
  difficulty: z.number().min(1).max(5),
  noteSequence: z.array(NoteEventSchema),
  instructions: z.array(z.string()),
  completionCriteria: CompletionCriteriaSchema,
  estimatedDuration: z.number().min(1).max(60),
  prerequisites: z.array(z.string())
});

export const LessonProgressSchema = z.object({
  lessonId: z.string(),
  isCompleted: z.boolean(),
  bestScore: z.number().min(0).max(100),
  completedAt: z.date().nullable(),
  attempts: z.number().min(0),
  totalPracticeTime: z.number().min(0),
  averageAccuracy: z.number().min(0).max(100)
});

export const LessonSessionSchema = z.object({
  id: z.string(),
  lessonId: z.string(),
  startTime: z.date(),
  isActive: z.boolean(),
  currentStep: z.number().min(0),
  userPerformance: z.array(NoteEventSchema)
});

export const LessonAttemptSchema = z.object({
  sessionId: z.string(),
  userInput: z.array(NoteEventSchema),
  completedAt: z.date(),
  accuracy: z.number().min(0).max(100),
  tempo: z.number().min(60).max(200),
  errors: z.array(LessonErrorSchema)
});

export const LessonResultSchema = z.object({
  sessionId: z.string(),
  passed: z.boolean(),
  score: z.number().min(0).max(100),
  accuracy: z.number().min(0).max(100),
  completionTime: z.number().min(0),
  feedback: z.array(z.string()),
  improvements: z.array(z.string()),
  nextRecommendations: z.array(z.string())
});

export type CompletionCriteria = z.infer<typeof CompletionCriteriaSchema>;
export type LessonError = z.infer<typeof LessonErrorSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
export type LessonProgress = z.infer<typeof LessonProgressSchema>;
export type LessonSession = z.infer<typeof LessonSessionSchema>;
export type LessonAttempt = z.infer<typeof LessonAttemptSchema>;
export type LessonResult = z.infer<typeof LessonResultSchema>;
export type LessonType = Lesson['type'];

export class LessonModel {
  private data: Lesson;

  constructor(data: Lesson) {
    this.data = LessonSchema.parse(data);
  }

  get id(): string {
    return this.data.id;
  }

  get title(): string {
    return this.data.title;
  }

  get description(): string {
    return this.data.description;
  }

  get type(): LessonType {
    return this.data.type;
  }

  get difficulty(): number {
    return this.data.difficulty;
  }

  get noteSequence(): import('./recording.js').NoteEvent[] {
    return this.data.noteSequence;
  }

  get instructions(): string[] {
    return this.data.instructions;
  }

  get completionCriteria(): CompletionCriteria {
    return this.data.completionCriteria;
  }

  get estimatedDuration(): number {
    return this.data.estimatedDuration;
  }

  get prerequisites(): string[] {
    return this.data.prerequisites;
  }

  setTitle(title: string): void {
    this.data.title = LessonSchema.shape.title.parse(title);
  }

  setDescription(description: string): void {
    this.data.description = LessonSchema.shape.description.parse(description);
  }

  setDifficulty(difficulty: number): void {
    this.data.difficulty = LessonSchema.shape.difficulty.parse(difficulty);
  }

  updateCompletionCriteria(criteria: Partial<CompletionCriteria>): void {
    this.data.completionCriteria = CompletionCriteriaSchema.parse({
      ...this.data.completionCriteria,
      ...criteria
    });
  }

  addInstruction(instruction: string): void {
    this.data.instructions.push(instruction);
  }

  removeInstruction(index: number): void {
    if (index >= 0 && index < this.data.instructions.length) {
      this.data.instructions.splice(index, 1);
    }
  }

  addPrerequisite(lessonId: string): void {
    if (!this.data.prerequisites.includes(lessonId)) {
      this.data.prerequisites.push(lessonId);
    }
  }

  removePrerequisite(lessonId: string): void {
    this.data.prerequisites = this.data.prerequisites.filter(id => id !== lessonId);
  }

  hasPrerequisites(): boolean {
    return this.data.prerequisites.length > 0;
  }

  meetsPrerequisites(completedLessons: string[]): boolean {
    return this.data.prerequisites.every(prereq => completedLessons.includes(prereq));
  }

  getExpectedNotePitches(): number[] {
    return this.data.noteSequence.map(note => note.pitch);
  }

  getDurationEstimate(): string {
    const minutes = this.data.estimatedDuration;
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
  }

  toJSON(): Lesson {
    return { ...this.data };
  }

  static create(params: {
    title: string;
    description: string;
    type: LessonType;
    difficulty: number;
    noteSequence: import('./recording.js').NoteEvent[];
    instructions: string[];
    completionCriteria: CompletionCriteria;
    estimatedDuration: number;
    prerequisites?: string[];
  }): LessonModel {
    const lesson: Lesson = {
      id: globalThis.crypto?.randomUUID() || `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      title: params.title,
      description: params.description,
      type: params.type,
      difficulty: params.difficulty,
      noteSequence: params.noteSequence,
      instructions: params.instructions,
      completionCriteria: params.completionCriteria,
      estimatedDuration: params.estimatedDuration,
      prerequisites: params.prerequisites || []
    };

    return new LessonModel(lesson);
  }

  static fromJSON(data: Lesson): LessonModel {
    return new LessonModel(data);
  }
}

export class LessonProgressModel {
  private data: LessonProgress;

  constructor(data: LessonProgress) {
    this.data = LessonProgressSchema.parse(data);
  }

  get lessonId(): string {
    return this.data.lessonId;
  }

  get isCompleted(): boolean {
    return this.data.isCompleted;
  }

  get bestScore(): number {
    return this.data.bestScore;
  }

  get completedAt(): Date | null {
    return this.data.completedAt;
  }

  get attempts(): number {
    return this.data.attempts;
  }

  get totalPracticeTime(): number {
    return this.data.totalPracticeTime;
  }

  get averageAccuracy(): number {
    return this.data.averageAccuracy;
  }

  recordAttempt(score: number, accuracy: number, practiceTime: number): void {
    this.data.attempts += 1;
    this.data.totalPracticeTime += practiceTime;

    if (score > this.data.bestScore) {
      this.data.bestScore = score;
    }

    // Update running average of accuracy
    this.data.averageAccuracy = ((this.data.averageAccuracy * (this.data.attempts - 1)) + accuracy) / this.data.attempts;

    // Check if lesson is now completed (passing score threshold)
    if (score >= 70 && !this.data.isCompleted) {
      this.data.isCompleted = true;
      this.data.completedAt = new Date();
    }
  }

  getPracticeTimeFormatted(): string {
    const totalSeconds = this.data.totalPracticeTime;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  }

  toJSON(): LessonProgress {
    return { ...this.data };
  }

  static create(lessonId: string): LessonProgressModel {
    const progress: LessonProgress = {
      lessonId,
      isCompleted: false,
      bestScore: 0,
      completedAt: null,
      attempts: 0,
      totalPracticeTime: 0,
      averageAccuracy: 0
    };

    return new LessonProgressModel(progress);
  }

  static fromJSON(data: LessonProgress): LessonProgressModel {
    return new LessonProgressModel({
      ...data,
      completedAt: data.completedAt ? new Date(data.completedAt) : null
    });
  }
}

export function createCompletionCriteria(params: {
  minAccuracy: number;
  maxErrors: number;
  tempoRequirement?: number;
  timeLimit?: number;
}): CompletionCriteria {
  return CompletionCriteriaSchema.parse({
    minAccuracy: params.minAccuracy,
    maxErrors: params.maxErrors,
    tempoRequirement: params.tempoRequirement || null,
    timeLimit: params.timeLimit || null
  });
}

export function createLessonError(params: {
  type: LessonError['type'];
  expectedNote?: number;
  actualNote?: number;
  timestamp: number;
  severity: LessonError['severity'];
}): LessonError {
  return LessonErrorSchema.parse(params);
}