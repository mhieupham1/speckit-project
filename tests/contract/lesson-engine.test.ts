import { describe, it, expect, beforeEach } from 'vitest';
import type {
  LessonEngine,
  EarTrainingEngine,
  Lesson,
  LessonSession,
  LessonAttempt,
  LessonResult,
  LessonProgress,
  IntervalExercise,
  ChordExercise
} from '../../specs/001-build-a-browser/contracts/lessons';

describe('LessonEngine Contract', () => {
  let lessonEngine: LessonEngine;

  beforeEach(() => {
    // This will fail until we implement LessonEngine
    lessonEngine = {} as LessonEngine;
  });

  describe('Lesson Management', () => {
    it('should retrieve all available lessons', async () => {
      const lessons = await lessonEngine.getAllLessons();
      expect(Array.isArray(lessons)).toBe(true);
    });

    it('should retrieve a specific lesson by id', async () => {
      const lesson = await lessonEngine.getLesson('c-major-scale');
      if (lesson) {
        expect(lesson).toHaveProperty('id');
        expect(lesson).toHaveProperty('title');
        expect(lesson).toHaveProperty('type');
        expect(lesson).toHaveProperty('difficulty');
      } else {
        expect(lesson).toBeNull();
      }
    });

    it('should filter lessons by type', async () => {
      const scaleeLessons = await lessonEngine.getLessonsByType('scale');
      expect(Array.isArray(scaleeLessons)).toBe(true);
      scaleeLessons.forEach(lesson => {
        expect(lesson.type).toBe('scale');
      });
    });

    it('should filter lessons by difficulty', async () => {
      const beginnerLessons = await lessonEngine.getLessonsByDifficulty(1);
      expect(Array.isArray(beginnerLessons)).toBe(true);
      beginnerLessons.forEach(lesson => {
        expect(lesson.difficulty).toBe(1);
      });
    });
  });

  describe('Lesson Execution', () => {
    it('should start a lesson and return session', async () => {
      const session = await lessonEngine.startLesson('c-major-scale');
      expect(session).toHaveProperty('id');
      expect(session).toHaveProperty('lessonId', 'c-major-scale');
      expect(session).toHaveProperty('startTime');
      expect(session).toHaveProperty('isActive', true);
      expect(session).toHaveProperty('currentStep');
      expect(Array.isArray(session.userPerformance)).toBe(true);
    });

    it('should submit lesson attempt and return result', async () => {
      const mockAttempt: LessonAttempt = {
        sessionId: 'test-session-1',
        userInput: [],
        completedAt: new Date(),
        accuracy: 85,
        tempo: 120,
        errors: []
      };

      const result = await lessonEngine.submitLessonAttempt('test-session-1', mockAttempt);
      expect(result).toHaveProperty('sessionId');
      expect(result).toHaveProperty('passed');
      expect(result).toHaveProperty('score');
      expect(result).toHaveProperty('accuracy');
      expect(result).toHaveProperty('completionTime');
      expect(Array.isArray(result.feedback)).toBe(true);
      expect(Array.isArray(result.improvements)).toBe(true);
      expect(Array.isArray(result.nextRecommendations)).toBe(true);
    });

    it('should end lesson and return final result', async () => {
      const result = await lessonEngine.endLesson('test-session-1');
      expect(result).toHaveProperty('sessionId');
      expect(result).toHaveProperty('passed');
      expect(result).toHaveProperty('score');
    });
  });

  describe('Progress Tracking', () => {
    it('should get lesson progress by id', async () => {
      const progress = await lessonEngine.getLessonProgress('c-major-scale');
      if (progress) {
        expect(progress).toHaveProperty('lessonId');
        expect(progress).toHaveProperty('isCompleted');
        expect(progress).toHaveProperty('bestScore');
        expect(progress).toHaveProperty('attempts');
        expect(progress).toHaveProperty('totalPracticeTime');
      } else {
        expect(progress).toBeNull();
      }
    });

    it('should get overall user progress', async () => {
      const userProgress = await lessonEngine.getUserProgress();
      expect(userProgress).toHaveProperty('totalLessonsCompleted');
      expect(userProgress).toHaveProperty('totalPracticeTime');
      expect(userProgress).toHaveProperty('averageScore');
      expect(Array.isArray(userProgress.strongAreas)).toBe(true);
      expect(Array.isArray(userProgress.improvementAreas)).toBe(true);
      expect(userProgress).toHaveProperty('streak');
      expect(userProgress).toHaveProperty('level');
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid lesson ids', async () => {
      await expect(lessonEngine.getLesson('invalid-lesson-id')).resolves.toBeNull();
      await expect(lessonEngine.startLesson('invalid-lesson-id')).rejects.toThrow();
    });

    it('should handle invalid session operations', async () => {
      const mockAttempt: LessonAttempt = {
        sessionId: 'invalid-session',
        userInput: [],
        completedAt: new Date(),
        accuracy: 85,
        tempo: 120,
        errors: []
      };

      await expect(lessonEngine.submitLessonAttempt('invalid-session', mockAttempt)).rejects.toThrow();
      await expect(lessonEngine.endLesson('invalid-session')).rejects.toThrow();
    });
  });
});

describe('EarTrainingEngine Contract', () => {
  let earTrainingEngine: EarTrainingEngine;

  beforeEach(() => {
    // This will fail until we implement EarTrainingEngine
    earTrainingEngine = {} as EarTrainingEngine;
  });

  describe('Exercise Generation', () => {
    it('should generate interval exercises', async () => {
      const exercise = await earTrainingEngine.generateInterval();
      expect(exercise).toHaveProperty('id');
      expect(exercise).toHaveProperty('type', 'interval');
      expect(exercise).toHaveProperty('firstNote');
      expect(exercise).toHaveProperty('secondNote');
      expect(exercise).toHaveProperty('correctAnswer');
      expect(Array.isArray(exercise.options)).toBe(true);
      expect(exercise).toHaveProperty('playCount');
      expect(exercise).toHaveProperty('maxPlays');
    });

    it('should generate chord exercises', async () => {
      const exercise = await earTrainingEngine.generateChord();
      expect(exercise).toHaveProperty('id');
      expect(exercise).toHaveProperty('type', 'chord');
      expect(Array.isArray(exercise.notes)).toBe(true);
      expect(exercise).toHaveProperty('correctAnswer');
      expect(Array.isArray(exercise.options)).toBe(true);
      expect(exercise).toHaveProperty('playCount');
      expect(exercise).toHaveProperty('maxPlays');
    });
  });

  describe('Exercise Evaluation', () => {
    it('should check interval answers', async () => {
      const isCorrect = await earTrainingEngine.checkIntervalAnswer('exercise-1', 'perfect fifth');
      expect(typeof isCorrect).toBe('boolean');
    });

    it('should check chord answers', async () => {
      const isCorrect = await earTrainingEngine.checkChordAnswer('exercise-1', 'C major');
      expect(typeof isCorrect).toBe('boolean');
    });
  });

  describe('Configuration', () => {
    it('should set difficulty level', async () => {
      await expect(earTrainingEngine.setDifficulty(3)).resolves.toBeUndefined();
    });

    it('should set exercise type', async () => {
      await expect(earTrainingEngine.setExerciseType('interval')).resolves.toBeUndefined();
      await expect(earTrainingEngine.setExerciseType('chord')).resolves.toBeUndefined();
    });

    it('should reject invalid difficulty levels', async () => {
      await expect(earTrainingEngine.setDifficulty(0)).rejects.toThrow();
      await expect(earTrainingEngine.setDifficulty(6)).rejects.toThrow();
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid exercise ids', async () => {
      await expect(earTrainingEngine.checkIntervalAnswer('invalid-id', 'answer')).rejects.toThrow();
      await expect(earTrainingEngine.checkChordAnswer('invalid-id', 'answer')).rejects.toThrow();
    });
  });
});