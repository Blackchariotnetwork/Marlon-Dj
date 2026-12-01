import React from 'react';
import { CheckCircle2, Flame, Play } from 'lucide-react';
import { ACADEMY_CURRICULUM } from '../data/curriculum';
import { getTodaysChallenge, getTodayKey } from '../data/challenges';
import { DailyChallenge, LessonModule } from '../types/dj';

interface AcademyViewProps {
  completedLessons: string[];
  completedChallenges: string[];
  streakCount: number;
  onStartLesson: (lesson: LessonModule) => void;
  onStartChallenge: (challenge: DailyChallenge) => void;
}

export const AcademyView: React.FC<AcademyViewProps> = ({
  completedLessons,
  completedChallenges,
  streakCount,
  onStartLesson,
  onStartChallenge,
}) => {
  const todaysChallenge = getTodaysChallenge();
  const todayKey = `${getTodayKey()}:${todaysChallenge.id}`;
  const isChallengeDone = completedChallenges.includes(todayKey);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Interactive DJ Academy
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Master beatmatching, phase alignment, EQ sculpting, and transitions directly on the live 2-deck hardware console with real-time audio telemetry.
          </p>
        </div>
        <div className="font-mono tabular-nums text-sm text-slate-300">
          {completedLessons.length} / {ACADEMY_CURRICULUM.length} Lessons Completed
        </div>
      </div>

      {/* Today's Daily Challenge Banner */}
      <section className="bg-[#13171F] border border-slate-800 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2.5 text-xs text-slate-400">
            <Flame className="w-4 h-4 text-amber-400" />
            <span className="font-semibold text-amber-300">Daily Skill Challenge</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">+{todaysChallenge.xpReward} XP</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Current Streak: {streakCount}d</span>
          </div>
          <h2 className="font-display text-xl font-semibold text-white">{todaysChallenge.title}</h2>
          <p className="text-sm text-slate-300 leading-relaxed">{todaysChallenge.description}</p>
          <div className="text-xs font-mono text-slate-400">{todaysChallenge.metricLabel}</div>
        </div>

        <div className="shrink-0">
          {isChallengeDone ? (
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
              Completed Today
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onStartChallenge(todaysChallenge)}
              className="px-5 py-2.5 text-sm font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4" />
              Attempt Challenge
            </button>
          )}
        </div>
      </section>

      {/* 6-Level Curriculum Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {ACADEMY_CURRICULUM.map((lesson) => {
          const isDone = completedLessons.includes(lesson.id);
          return (
            <article
              key={lesson.id}
              className="bg-[#13171F] border border-slate-800/90 rounded-xl p-5 flex flex-col justify-between gap-5 hover:border-slate-700 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    Lesson {lesson.number} · {lesson.difficulty} · {lesson.durationLabel}
                  </span>
                  <span className="font-mono tabular-nums text-sky-400">+{lesson.xpReward} XP</span>
                </div>

                <h3 className="font-display text-lg font-semibold text-white leading-snug">
                  {lesson.title}
                </h3>

                <p className="text-sm text-slate-400 leading-relaxed">{lesson.summary}</p>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {lesson.steps.length} interactive steps
                </span>
                <button
                  type="button"
                  onClick={() => onStartLesson(lesson)}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    isDone
                      ? 'bg-[#1C222D] hover:bg-[#252D3B] text-emerald-300 border border-emerald-500/30'
                      : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                  }`}
                >
                  {isDone ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Replay Lesson
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      Start Lesson
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};
