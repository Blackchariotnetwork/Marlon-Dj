import React from 'react';
import { Award, Flame, Trophy } from 'lucide-react';
import { RANK_LADDER } from '../data/challenges';
import { UserProfile } from '../types/dj';

interface LeaderboardViewProps {
  leaders: UserProfile[];
  currentUserId: string | null;
  currentProfile: UserProfile | null;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  leaders,
  currentUserId,
  currentProfile,
}) => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Global DJ Leaderboard
          </h1>
          <p className="text-sm text-slate-400">
            Earn XP by completing Academy lessons, clearing Daily Challenges, and publishing live remixes.
          </p>
        </div>
        {currentProfile && (
          <div className="text-xs font-mono tabular-nums text-sky-300 bg-[#131822] border border-slate-800 px-3.5 py-2 rounded-lg">
            Your Standing: Level {currentProfile.level} · {currentProfile.rankTitle} · {currentProfile.xp} XP
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 items-start">
        {/* Leaderboard Table */}
        <div className="bg-[#12161E] border border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-semibold tracking-wider text-slate-400 uppercase bg-[#0E1118]">
                  <th className="py-3 px-4 w-16">Rank</th>
                  <th className="py-3 px-4">Selector</th>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4 text-right">Level</th>
                  <th className="py-3 px-4 text-right">Mixes</th>
                  <th className="py-3 px-4 text-right">Streak</th>
                  <th className="py-3 px-4 text-right">XP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {leaders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500 text-sm">
                      Sign in and complete a lesson or daily challenge to claim the #1 spot on the leaderboard.
                    </td>
                  </tr>
                ) : (
                  leaders.map((entry, idx) => {
                    const isSelf = entry.uid === currentUserId;
                    return (
                      <tr
                        key={entry.uid}
                        className={isSelf ? 'bg-sky-500/10' : 'hover:bg-[#171C26] transition-colors'}
                      >
                        <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-slate-300">
                          {idx === 0 ? (
                            <span className="text-amber-400 inline-flex items-center gap-1">
                              <Trophy className="w-4 h-4" />1
                            </span>
                          ) : (
                            `#${idx + 1}`
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-white">
                          {entry.displayName}
                          {isSelf && <span className="text-xs text-sky-400 ml-2">(You)</span>}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-300">{entry.rankTitle}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-200">
                          Lv.{entry.level}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-400">
                          {entry.remixCount}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-amber-300">
                          <span className="inline-flex items-center gap-1">
                            <Flame className="w-3.5 h-3.5" />
                            {entry.streakCount}d
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-sky-400">
                          {entry.xp.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Progression Rank Ladder */}
        <aside className="bg-[#12161E] border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Award className="w-4 h-4 text-sky-400" />
            DJ Rank Progression
          </div>
          <div className="space-y-3">
            {RANK_LADDER.map((tier) => {
              const unlocked = (currentProfile?.level || 1) >= tier.minLevel;
              return (
                <div
                  key={tier.title}
                  className="flex items-center justify-between text-xs pb-2 border-b border-slate-800/70 last:border-none last:pb-0"
                >
                  <span className={unlocked ? 'text-white font-medium' : 'text-slate-500'}>
                    {tier.title}
                  </span>
                  <span className="font-mono tabular-nums text-slate-400">
                    Lv.{tier.minLevel}+
                  </span>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};
