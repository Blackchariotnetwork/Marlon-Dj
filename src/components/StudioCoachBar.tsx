import React, { useState } from 'react';
import { Award, CheckCircle2, ChevronRight, HelpCircle, Play, Sparkles, X } from 'lucide-react';
import { ConsoleSnapshot, DailyChallenge, LessonModule } from '../types/dj';

interface StudioCoachBarProps {
  activeLesson: LessonModule | null;
  lessonStepIndex: number;
  lessonHoldPct: number;
  lessonCompletedBanner: { title: string; xp: number } | null;
  activeChallenge: DailyChallenge | null;
  challengeStatus: { progressPct: number; liveStatus: string } | null;
  challengeCompletedBanner: { title: string; xp: number } | null;
  replayTitle: string | null;
  replayAuthor: string | null;
  replayProgressSec: number;
  replayDurationSec: number;
  snapshot: ConsoleSnapshot;
  onExitLesson: () => void;
  onSkipStep: () => void;
  onExitChallenge: () => void;
  onStopReplay: (forkToEdit: boolean) => void;
  onDismissBanner: () => void;
}

export const StudioCoachBar: React.FC<StudioCoachBarProps> = ({
  activeLesson,
  lessonStepIndex,
  lessonHoldPct,
  lessonCompletedBanner,
  activeChallenge,
  challengeStatus,
  challengeCompletedBanner,
  replayTitle,
  replayAuthor,
  replayProgressSec,
  replayDurationSec,
  snapshot,
  onExitLesson,
  onSkipStep,
  onExitChallenge,
  onStopReplay,
  onDismissBanner,
}) => {
  const [showHint, setShowHint] = useState(false);

  if (lessonCompletedBanner) {
    return (
      <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
          <div>
            <div className="text-sm font-semibold text-white">
              Lesson Complete: {lessonCompletedBanner.title}
            </div>
            <div className="text-xs text-emerald-300 font-mono tabular-nums">
              +{lessonCompletedBanner.xp} XP awarded to your profile
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismissBanner}
          className="px-3 py-1.5 text-xs font-medium bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Continue Mixing
        </button>
      </div>
    );
  }

  if (challengeCompletedBanner) {
    return (
      <div className="bg-amber-950/40 border border-amber-500/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Award className="w-6 h-6 text-amber-400 shrink-0" />
          <div>
            <div className="text-sm font-semibold text-white">
              Daily Challenge Cleared: {challengeCompletedBanner.title}
            </div>
            <div className="text-xs text-amber-300 font-mono tabular-nums">
              +{challengeCompletedBanner.xp} Bonus XP & Streak Updated
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismissBanner}
          className="px-3 py-1.5 text-xs font-medium bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Done
        </button>
      </div>
    );
  }

  if (replayTitle) {
    const pct = replayDurationSec > 0 ? Math.min(100, (replayProgressSec / replayDurationSec) * 100) : 0;
    return (
      <div className="bg-[#141922] border border-sky-500/40 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Play className="w-5 h-5 text-sky-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              Replaying Remix: {replayTitle}
            </div>
            <div className="text-xs text-slate-400">
              By {replayAuthor || 'Community Selector'} · Watch the faders & EQs animate live
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-32 h-2 bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full bg-sky-400 transition-all duration-100" style={{ width: `${pct}%` }} />
          </div>
          <span className="font-mono tabular-nums text-xs text-slate-300">
            {replayProgressSec.toFixed(1)}s / {replayDurationSec.toFixed(1)}s
          </span>
          <button
            type="button"
            onClick={() => onStopReplay(true)}
            className="px-3 py-1.5 text-xs font-medium bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Take Over Decks
          </button>
          <button
            type="button"
            onClick={() => onStopReplay(false)}
            className="px-2.5 py-1.5 text-xs font-medium bg-[#1D232E] hover:bg-[#262E3C] text-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Stop
          </button>
        </div>
      </div>
    );
  }

  if (activeChallenge && challengeStatus) {
    return (
      <div className="bg-[#151820] border border-amber-500/40 rounded-xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
              Daily Challenge
            </span>
            <span className="text-sm font-semibold text-white">{activeChallenge.title}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums text-xs text-slate-300">
              {challengeStatus.liveStatus}
            </span>
            <button
              type="button"
              onClick={onExitChallenge}
              className="p-1 text-slate-400 hover:text-white rounded"
              aria-label="Exit challenge"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-xs text-slate-300 flex-1">{activeChallenge.description}</p>
          <div className="w-36 shrink-0 flex items-center gap-2">
            <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-100"
                style={{ width: `${challengeStatus.progressPct}%` }}
              />
            </div>
            <span className="font-mono tabular-nums text-xs text-amber-300 w-9 text-right">
              {challengeStatus.progressPct}%
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (activeLesson) {
    const step = activeLesson.steps[lessonStepIndex];
    if (!step) return null;
    const telemetry = step.telemetryLabel(snapshot);

    return (
      <div className="bg-[#141820] border border-sky-500/40 rounded-xl p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="font-semibold text-sky-400">
              Lesson {activeLesson.number}: {activeLesson.title}
            </span>
            <span className="text-slate-600">·</span>
            <span className="font-mono tabular-nums text-slate-300">
              Step {lessonStepIndex + 1} of {activeLesson.steps.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono tabular-nums text-xs text-sky-300 bg-[#0B0E14] px-2.5 py-1 rounded border border-slate-800">
              {telemetry}
            </span>
            <button
              type="button"
              onClick={() => setShowHint((prev) => !prev)}
              className="px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white bg-[#1D222D] border border-slate-700 rounded-md flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              Hint
            </button>
            <button
              type="button"
              onClick={onSkipStep}
              className="px-2.5 py-1 text-xs font-medium text-slate-300 hover:text-white bg-[#1D222D] border border-slate-700 rounded-md flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onExitLesson}
              className="p-1 text-slate-400 hover:text-white rounded"
              aria-label="Exit tutorial"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-white">{step.instruction}</p>
          {step.holdDurationMs && lessonHoldPct > 0 && (
            <div className="flex items-center gap-2 w-40 shrink-0">
              <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-75"
                  style={{ width: `${lessonHoldPct}%` }}
                />
              </div>
              <span className="font-mono tabular-nums text-[11px] text-emerald-300">
                Hold {lessonHoldPct}%
              </span>
            </div>
          )}
        </div>

        {showHint && (
          <p className="text-xs text-sky-200/90 bg-sky-950/40 border border-sky-500/20 rounded-lg px-3 py-2">
            {step.hint}
          </p>
        )}
      </div>
    );
  }

  return null;
};
