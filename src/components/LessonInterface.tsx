import { useCallback, useState, useEffect } from 'preact/hooks';
import type {
  Lesson,
  LessonSession,
  LessonProgress,
  UserProgress,
  LessonType,
  LessonResult,
  IntervalExercise,
  ChordExercise
} from '../../specs/001-build-a-browser/contracts/lessons';

interface LessonInterfaceProps {
  lessons?: Lesson[];
  currentSession?: LessonSession | null;
  userProgress?: UserProgress | null;
  currentLesson?: Lesson | null;
  activeExercise?: IntervalExercise | ChordExercise | null;
  onSelectLesson?: (lessonId: string) => void;
  onStartLesson?: (lessonId: string) => void;
  onEndLesson?: () => void;
  onSubmitAnswer?: (answer: string) => void;
  onPlayExercise?: () => void;
  onFilterByType?: (type: LessonType | null) => void;
  onFilterByDifficulty?: (difficulty: number | null) => void;
  className?: string;
}

const LESSON_TYPE_ICONS = {
  'scale': '🎵',
  'chord': '🎹',
  'ear-training': '👂',
  'technique': '✋',
} as const;

const DIFFICULTY_LABELS = {
  1: 'Beginner',
  2: 'Easy',
  3: 'Intermediate',
  4: 'Advanced',
  5: 'Expert',
} as const;

export function LessonInterface({
  lessons = [],
  currentSession = null,
  userProgress = null,
  currentLesson = null,
  activeExercise = null,
  onSelectLesson,
  onStartLesson,
  onEndLesson,
  onSubmitAnswer,
  onPlayExercise,
  onFilterByType,
  onFilterByDifficulty,
  className = ''
}: LessonInterfaceProps) {
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<LessonType | null>(null);
  const [difficultyFilter, setDifficultyFilter] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'library' | 'progress' | 'active'>('library');

  // Auto-switch to active view when lesson starts
  useEffect(() => {
    if (currentSession && currentSession.isActive) {
      setViewMode('active');
    } else if (!currentSession) {
      setViewMode('library');
    }
  }, [currentSession]);

  const handleLessonSelect = useCallback((lessonId: string) => {
    setSelectedLessonId(lessonId);
    onSelectLesson?.(lessonId);
  }, [onSelectLesson]);

  const handleLessonStart = useCallback((lessonId: string) => {
    onStartLesson?.(lessonId);
  }, [onStartLesson]);

  const handleTypeFilter = useCallback((type: LessonType | null) => {
    setTypeFilter(type);
    onFilterByType?.(type);
  }, [onFilterByType]);

  const handleDifficultyFilter = useCallback((difficulty: number | null) => {
    setDifficultyFilter(difficulty);
    onFilterByDifficulty?.(difficulty);
  }, [onFilterByDifficulty]);

  const handleAnswerSubmit = useCallback(() => {
    if (selectedAnswer) {
      onSubmitAnswer?.(selectedAnswer);
      setSelectedAnswer('');
    }
  }, [selectedAnswer, onSubmitAnswer]);

  const handleAnswerSelect = useCallback((answer: string) => {
    setSelectedAnswer(answer);
  }, []);

  const filteredLessons = lessons.filter(lesson => {
    if (typeFilter && lesson.type !== typeFilter) return false;
    if (difficultyFilter && lesson.difficulty !== difficultyFilter) return false;
    return true;
  });

  const getDifficultyColor = (difficulty: number): string => {
    switch (difficulty) {
      case 1: return 'text-green-400';
      case 2: return 'text-yellow-400';
      case 3: return 'text-orange-400';
      case 4: return 'text-red-400';
      case 5: return 'text-purple-400';
      default: return 'text-gray-400';
    }
  };

  const renderLessonLibrary = () => (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap gap-4">
        <div className="flex flex-wrap gap-2">
          <span className="text-sm text-white/70">Type:</span>
          <button
            onClick={() => handleTypeFilter(null)}
            className={`
              px-3 py-1 rounded text-sm transition-all
              ${typeFilter === null
                ? 'bg-blue-500 text-white'
                : 'bg-white/20 hover:bg-white/30 text-white'
              }
            `}
          >
            All
          </button>
          {(['scale', 'chord', 'ear-training', 'technique'] as const).map(type => (
            <button
              key={type}
              onClick={() => handleTypeFilter(type)}
              className={`
                px-3 py-1 rounded text-sm transition-all
                ${typeFilter === type
                  ? 'bg-blue-500 text-white'
                  : 'bg-white/20 hover:bg-white/30 text-white'
                }
              `}
            >
              {LESSON_TYPE_ICONS[type]} {type}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="text-sm text-white/70">Difficulty:</span>
          <button
            onClick={() => handleDifficultyFilter(null)}
            className={`
              px-3 py-1 rounded text-sm transition-all
              ${difficultyFilter === null
                ? 'bg-blue-500 text-white'
                : 'bg-white/20 hover:bg-white/30 text-white'
              }
            `}
          >
            All
          </button>
          {[1, 2, 3, 4, 5].map(difficulty => (
            <button
              key={difficulty}
              onClick={() => handleDifficultyFilter(difficulty)}
              className={`
                px-3 py-1 rounded text-sm transition-all
                ${difficultyFilter === difficulty
                  ? 'bg-blue-500 text-white'
                  : 'bg-white/20 hover:bg-white/30 text-white'
                }
              `}
            >
              {difficulty}⭐
            </button>
          ))}
        </div>
      </div>

      {/* Lesson Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredLessons.map(lesson => (
          <div
            key={lesson.id}
            className={`
              bg-white/10 rounded-lg p-4 cursor-pointer transition-all border-2
              ${selectedLessonId === lesson.id
                ? 'border-blue-400 bg-blue-500/20'
                : 'border-transparent hover:bg-white/20'
              }
            `}
            onClick={() => handleLessonSelect(lesson.id)}
          >
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center space-x-2">
                <span className="text-xl">{LESSON_TYPE_ICONS[lesson.type]}</span>
                <div className="text-sm text-white/70 capitalize">{lesson.type}</div>
              </div>
              <div className={`text-sm font-medium ${getDifficultyColor(lesson.difficulty)}`}>
                {DIFFICULTY_LABELS[lesson.difficulty as keyof typeof DIFFICULTY_LABELS]}
              </div>
            </div>

            <h4 className="text-white font-medium mb-2">{lesson.title}</h4>
            <p className="text-white/70 text-sm mb-3 line-clamp-2">{lesson.description}</p>

            <div className="flex items-center justify-between text-xs text-white/60">
              <span>~{lesson.estimatedDuration} min</span>
              <span>{lesson.noteSequence.length} notes</span>
            </div>

            {selectedLessonId === lesson.id && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleLessonStart(lesson.id);
                }}
                className="
                  w-full mt-3 px-4 py-2 bg-green-500 hover:bg-green-600
                  text-white rounded-lg font-medium transition-colors
                  focus:outline-none focus:ring-2 focus:ring-green-400
                "
              >
                Start Lesson
              </button>
            )}
          </div>
        ))}
      </div>

      {filteredLessons.length === 0 && (
        <div className="text-center py-8 text-white/70">
          No lessons match the selected filters.
        </div>
      )}
    </div>
  );

  const renderUserProgress = () => (
    <div className="space-y-6">
      {userProgress ? (
        <>
          {/* Overall Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white/10 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-white">{userProgress.totalLessonsCompleted}</div>
              <div className="text-sm text-white/70">Lessons Completed</div>
            </div>
            <div className="bg-white/10 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-white">{Math.floor(userProgress.totalPracticeTime / 60)}</div>
              <div className="text-sm text-white/70">Minutes Practiced</div>
            </div>
            <div className="bg-white/10 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-white">{Math.round(userProgress.averageScore)}%</div>
              <div className="text-sm text-white/70">Average Score</div>
            </div>
            <div className="bg-white/10 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-white">{userProgress.streak}</div>
              <div className="text-sm text-white/70">Day Streak</div>
            </div>
          </div>

          {/* Level Progress */}
          <div className="bg-white/10 rounded-lg p-4">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-white font-medium">Level {userProgress.level}</h4>
              <div className="text-sm text-white/70">
                {userProgress.totalLessonsCompleted * 10} XP
              </div>
            </div>
            <div className="w-full bg-white/20 rounded-full h-2">
              <div
                className="bg-blue-500 h-2 rounded-full transition-all"
                style={{ width: `${(userProgress.totalLessonsCompleted % 10) * 10}%` }}
              />
            </div>
          </div>

          {/* Strong Areas */}
          {userProgress.strongAreas.length > 0 && (
            <div className="bg-white/10 rounded-lg p-4">
              <h4 className="text-white font-medium mb-3">Strong Areas</h4>
              <div className="flex flex-wrap gap-2">
                {userProgress.strongAreas.map(area => (
                  <span
                    key={area}
                    className="px-3 py-1 bg-green-500/20 text-green-200 rounded-full text-sm"
                  >
                    {LESSON_TYPE_ICONS[area]} {area}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Improvement Areas */}
          {userProgress.improvementAreas.length > 0 && (
            <div className="bg-white/10 rounded-lg p-4">
              <h4 className="text-white font-medium mb-3">Areas for Improvement</h4>
              <div className="flex flex-wrap gap-2">
                {userProgress.improvementAreas.map(area => (
                  <span
                    key={area}
                    className="px-3 py-1 bg-orange-500/20 text-orange-200 rounded-full text-sm"
                  >
                    {LESSON_TYPE_ICONS[area]} {area}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="text-center py-8 text-white/70">
          Complete a lesson to see your progress!
        </div>
      )}
    </div>
  );

  const renderActiveLesson = () => {
    if (!currentSession || !currentLesson) {
      return (
        <div className="text-center py-8 text-white/70">
          No active lesson. Start a lesson from the library.
        </div>
      );
    }

    return (
      <div className="space-y-6">
        {/* Lesson Header */}
        <div className="bg-white/10 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <span className="text-2xl">{LESSON_TYPE_ICONS[currentLesson.type]}</span>
              <div>
                <h3 className="text-xl font-semibold text-white">{currentLesson.title}</h3>
                <p className="text-white/70">{currentLesson.description}</p>
              </div>
            </div>
            <button
              onClick={onEndLesson}
              className="
                px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg
                transition-colors focus:outline-none focus:ring-2 focus:ring-red-400
              "
            >
              End Lesson
            </button>
          </div>

          {/* Progress Bar */}
          <div className="mb-4">
            <div className="flex justify-between text-sm text-white/70 mb-1">
              <span>Step {currentSession.currentStep + 1} of {currentLesson.instructions.length}</span>
              <span>{Math.round((currentSession.currentStep / currentLesson.instructions.length) * 100)}%</span>
            </div>
            <div className="w-full bg-white/20 rounded-full h-2">
              <div
                className="bg-blue-500 h-2 rounded-full transition-all"
                style={{ width: `${(currentSession.currentStep / currentLesson.instructions.length) * 100}%` }}
              />
            </div>
          </div>

          {/* Current Instruction */}
          {currentLesson.instructions[currentSession.currentStep] && (
            <div className="bg-blue-500/20 rounded-lg p-4">
              <p className="text-white">
                {currentLesson.instructions[currentSession.currentStep]}
              </p>
            </div>
          )}
        </div>

        {/* Exercise Interface */}
        {activeExercise && (
          <div className="bg-white/10 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-semibold text-white">
                {activeExercise.type === 'interval' ? '🎵 Interval Exercise' : '🎹 Chord Exercise'}
              </h4>
              <div className="text-sm text-white/70">
                Plays: {activeExercise.playCount}/{activeExercise.maxPlays}
              </div>
            </div>

            <div className="flex justify-center mb-6">
              <button
                onClick={onPlayExercise}
                disabled={activeExercise.playCount >= activeExercise.maxPlays}
                className="
                  px-6 py-3 bg-green-500 hover:bg-green-600 disabled:bg-gray-500
                  text-white rounded-lg font-medium transition-colors
                  focus:outline-none focus:ring-2 focus:ring-green-400
                  disabled:cursor-not-allowed
                "
              >
                <span className="mr-2">🔊</span>
                Play {activeExercise.type === 'interval' ? 'Interval' : 'Chord'}
              </button>
            </div>

            {/* Answer Options */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              {activeExercise.options.map(option => (
                <button
                  key={option}
                  onClick={() => handleAnswerSelect(option)}
                  className={`
                    px-4 py-3 rounded-lg font-medium transition-all
                    ${selectedAnswer === option
                      ? 'bg-blue-500 text-white'
                      : 'bg-white/20 hover:bg-white/30 text-white'
                    }
                    focus:outline-none focus:ring-2 focus:ring-blue-400
                  `}
                >
                  {option}
                </button>
              ))}
            </div>

            <button
              onClick={handleAnswerSubmit}
              disabled={!selectedAnswer}
              className="
                w-full px-4 py-3 bg-purple-500 hover:bg-purple-600 disabled:bg-gray-500
                text-white rounded-lg font-medium transition-colors
                focus:outline-none focus:ring-2 focus:ring-purple-400
                disabled:cursor-not-allowed
              "
            >
              Submit Answer
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`bg-white/10 backdrop-blur-md rounded-xl p-6 ${className}`}>
      {/* Tab Navigation */}
      <div className="flex space-x-4 mb-6 border-b border-white/20">
        {[
          { key: 'library', label: '📚 Lesson Library', count: lessons.length },
          { key: 'progress', label: '📊 Progress', count: null },
          { key: 'active', label: '🎯 Active Lesson', count: currentSession ? 1 : 0 }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setViewMode(tab.key as any)}
            className={`
              pb-3 px-1 text-sm font-medium transition-colors border-b-2
              ${viewMode === tab.key
                ? 'border-blue-400 text-white'
                : 'border-transparent text-white/70 hover:text-white'
              }
            `}
          >
            {tab.label}
            {tab.count !== null && (
              <span className="ml-2 px-2 py-1 bg-white/20 rounded-full text-xs">
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {viewMode === 'library' && renderLessonLibrary()}
      {viewMode === 'progress' && renderUserProgress()}
      {viewMode === 'active' && renderActiveLesson()}
    </div>
  );
}