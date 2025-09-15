// Lessons Contract - Browser-Based Piano Learning Tool
// Date: 2025-09-14
// Phase: Phase 1 Design

import type { NoteEvent } from './audio-engine';

// Core Lessons Interface
export interface LessonEngine {
  // Lesson Management
  getAllLessons(): Promise<Lesson[]>;
  getLesson(id: string): Promise<Lesson | null>;
  getLessonsByType(type: LessonType): Promise<Lesson[]>;
  getLessonsByDifficulty(difficulty: number): Promise<Lesson[]>;

  // Lesson Execution
  startLesson(lessonId: string): Promise<LessonSession>;
  submitLessonAttempt(sessionId: string, attempt: LessonAttempt): Promise<LessonResult>;
  endLesson(sessionId: string): Promise<LessonResult>;

  // Progress Tracking
  getLessonProgress(lessonId: string): Promise<LessonProgress | null>;
  getUserProgress(): Promise<UserProgress>;
}

export interface EarTrainingEngine {
  // Ear Training Exercises
  generateInterval(): Promise<IntervalExercise>;
  generateChord(): Promise<ChordExercise>;
  checkIntervalAnswer(exerciseId: string, answer: string): Promise<boolean>;
  checkChordAnswer(exerciseId: string, answer: string): Promise<boolean>;

  // Exercise Configuration
  setDifficulty(level: number): Promise<void>;
  setExerciseType(type: ExerciseType): Promise<void>;
}

// Data Types
export interface Lesson {
  id: string;
  title: string;
  description: string;
  type: LessonType;
  difficulty: number; // 1-5
  noteSequence: NoteEvent[];
  instructions: string[];
  completionCriteria: CompletionCriteria;
  estimatedDuration: number; // minutes
  prerequisites: string[]; // lesson IDs
}

export interface LessonSession {
  id: string;
  lessonId: string;
  startTime: Date;
  isActive: boolean;
  currentStep: number;
  userPerformance: NoteEvent[];
}

export interface LessonAttempt {
  sessionId: string;
  userInput: NoteEvent[];
  completedAt: Date;
  accuracy: number; // 0-100
  tempo: number;
  errors: LessonError[];
}

export interface LessonResult {
  sessionId: string;
  passed: boolean;
  score: number; // 0-100
  accuracy: number; // 0-100
  completionTime: number; // seconds
  feedback: string[];
  improvements: string[];
  nextRecommendations: string[]; // lesson IDs
}

export interface LessonProgress {
  lessonId: string;
  isCompleted: boolean;
  bestScore: number;
  completedAt: Date | null;
  attempts: number;
  totalPracticeTime: number; // seconds
  averageAccuracy: number;
}

export interface UserProgress {
  totalLessonsCompleted: number;
  totalPracticeTime: number; // seconds
  averageScore: number;
  strongAreas: LessonType[];
  improvementAreas: LessonType[];
  streak: number; // consecutive days
  level: number; // calculated from progress
}

export interface CompletionCriteria {
  minAccuracy: number; // 0-100
  maxErrors: number;
  tempoRequirement: number | null; // BPM
  timeLimit: number | null; // seconds
}

export interface IntervalExercise {
  id: string;
  type: 'interval';
  firstNote: number; // MIDI note
  secondNote: number; // MIDI note
  correctAnswer: string; // interval name
  options: string[]; // multiple choice options
  playCount: number;
  maxPlays: number;
}

export interface ChordExercise {
  id: string;
  type: 'chord';
  notes: number[]; // MIDI notes
  correctAnswer: string; // chord name
  options: string[]; // multiple choice options
  playCount: number;
  maxPlays: number;
}

export interface LessonError {
  type: 'wrong-note' | 'timing' | 'missing-note' | 'extra-note';
  expectedNote?: number;
  actualNote?: number;
  timestamp: number;
  severity: 'minor' | 'major';
}

// Enums
export type LessonType = 'scale' | 'chord' | 'ear-training' | 'technique';
export type ExerciseType = 'interval' | 'chord' | 'scale-recognition';

// Error Types
export class LessonError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'LessonError';
  }
}

// Events
export type LessonEvent =
  | { type: 'lesson-started'; lesson: Lesson }
  | { type: 'lesson-completed'; result: LessonResult }
  | { type: 'progress-updated'; progress: LessonProgress }
  | { type: 'exercise-answered'; correct: boolean; exercise: IntervalExercise | ChordExercise }
  | { type: 'level-up'; newLevel: number }
  | { type: 'streak-updated'; streak: number };

// Built-in Lesson Data
export interface LessonLibrary {
  scales: {
    'c-major': Lesson;
    'g-major': Lesson;
    'f-major': Lesson;
    'chromatic': Lesson;
  };
  chords: {
    'c-major-triad': Lesson;
    'g-major-triad': Lesson;
    'a-minor-triad': Lesson;
    'f-major-triad': Lesson;
  };
  earTraining: {
    'intervals-basic': Lesson;
    'intervals-advanced': Lesson;
    'chord-recognition': Lesson;
  };
}