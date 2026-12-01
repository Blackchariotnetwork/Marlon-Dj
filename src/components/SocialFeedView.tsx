import React, { useEffect, useState } from 'react';
import { Heart, MessageSquare, Play, Send, Sliders } from 'lucide-react';
import {
  addRemixComment,
  checkUserLikedRemix,
  subscribeRemixComments,
  toggleRemixLike,
} from '../services/firestoreService';
import { RemixComment, RemixDocument, UserProfile } from '../types/dj';
import { User } from 'firebase/auth';

interface SocialFeedViewProps {
  remixes: RemixDocument[];
  user: User | null;
  profile: UserProfile | null;
  onPlayRemix: (remix: RemixDocument) => void;
  onRequireSignIn: () => void;
}

const RemixCard: React.FC<{
  remix: RemixDocument;
  user: User | null;
  profile: UserProfile | null;
  onPlayRemix: (remix: RemixDocument) => void;
  onRequireSignIn: () => void;
}> = ({ remix, user, profile, onPlayRemix, onRequireSignIn }) => {
  const [liked, setLiked] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<RemixComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  useEffect(() => {
    let active = true;
    if (user) {
      void checkUserLikedRemix(remix.id, user.uid).then((res) => {
        if (active) setLiked(res);
      });
    } else {
      setLiked(false);
    }
    return () => {
      active = false;
    };
  }, [remix.id, user]);

  useEffect(() => {
    if (!commentsOpen) return;
    const unsub = subscribeRemixComments(remix.id, setComments);
    return () => unsub();
  }, [commentsOpen, remix.id]);

  const handleLike = async () => {
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (likeBusy) return;
    setLikeBusy(true);
    try {
      await toggleRemixLike(remix, user.uid, liked);
      setLiked(!liked);
    } finally {
      setLikeBusy(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireSignIn();
      return;
    }
    if (!commentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    try {
      await addRemixComment(
        remix,
        user,
        profile?.displayName || user.displayName || 'Selector',
        commentText
      );
      setCommentText('');
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <article className="bg-[#13171F] border border-slate-800/90 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="text-xs text-slate-400">
            {remix.authorName} · {remix.genre} · {remix.durationSec.toFixed(0)}s ·{' '}
            <span className="font-mono tabular-nums">{remix.keyframes.length} mix moves</span>
          </div>
          <h2 className="font-display text-lg font-semibold text-white">{remix.title}</h2>
        </div>

        <button
          type="button"
          onClick={() => onPlayRemix(remix)}
          className="px-4 py-2 text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          Play on Decks
        </button>
      </div>

      {/* Track Pair Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#0D1016] border border-slate-800/80 rounded-lg p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sky-400 font-semibold shrink-0">DECK A</span>
          <span className="text-slate-200 truncate">{remix.deckATrackTitle}</span>
          <span className="font-mono tabular-nums text-slate-400 shrink-0">{remix.deckABpm} BPM</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-amber-400 font-semibold shrink-0">DECK B</span>
          <span className="text-slate-200 truncate">{remix.deckBTrackTitle}</span>
          <span className="font-mono tabular-nums text-slate-400 shrink-0">{remix.deckBBpm} BPM</span>
        </div>
      </div>

      {remix.notes && <p className="text-sm text-slate-300 leading-relaxed">{remix.notes}</p>}

      {/* Action Footer */}
      <div className="pt-2 border-t border-slate-800/80 flex items-center gap-5 text-xs">
        <button
          type="button"
          onClick={handleLike}
          disabled={likeBusy}
          className={`flex items-center gap-1.5 font-medium transition-colors ${
            liked ? 'text-rose-400' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Heart className={`w-4 h-4 ${liked ? 'fill-rose-400' : ''}`} />
          <span className="font-mono tabular-nums">{remix.likesCount}</span>
        </button>

        <button
          type="button"
          onClick={() => setCommentsOpen((prev) => !prev)}
          className="flex items-center gap-1.5 text-slate-400 hover:text-slate-200 font-medium transition-colors"
        >
          <MessageSquare className="w-4 h-4" />
          <span className="font-mono tabular-nums">{remix.commentsCount} Comments</span>
        </button>
      </div>

      {commentsOpen && (
        <div className="pt-3 border-t border-slate-800/80 space-y-3">
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {comments.length === 0 ? (
              <div className="text-xs text-slate-500">No feedback yet. Leave the first mix note below.</div>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="text-xs bg-[#0D1016] rounded-lg px-3 py-2 border border-slate-800/70">
                  <span className="font-semibold text-slate-200 mr-2">{c.authorName}:</span>
                  <span className="text-slate-300">{c.text}</span>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleCommentSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              maxLength={300}
              placeholder={user ? 'Share feedback on this transition...' : 'Sign in to comment...'}
              className="flex-1 px-3 py-2 text-xs bg-[#0B0E13] border border-slate-800 rounded-lg text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={submittingComment}
              className="px-3 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-lg flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Post
            </button>
          </form>
        </div>
      )}
    </article>
  );
};

export const SocialFeedView: React.FC<SocialFeedViewProps> = ({
  remixes,
  user,
  profile,
  onPlayRemix,
  onRequireSignIn,
}) => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Community Remix Feed
          </h1>
          <p className="text-sm text-slate-400">
            Listen to live blends recorded by fellow selectors, watch their exact EQ and crossfader choreography replay on your decks, and take over to craft your own remix.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-400">
          {remixes.length} Published Mixes
        </div>
      </div>

      {remixes.length === 0 ? (
        <div className="bg-[#13171F] border border-slate-800 rounded-xl p-12 text-center space-y-3">
          <Sliders className="w-8 h-8 text-slate-500 mx-auto" />
          <h2 className="font-display text-lg font-semibold text-white">No Community Remixes Yet</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Head back to the Studio, press Record Mix while blending two tracks, and publish the very first performance to the feed.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {remixes.map((remix) => (
            <RemixCard
              key={remix.id}
              remix={remix}
              user={user}
              profile={profile}
              onPlayRemix={onPlayRemix}
              onRequireSignIn={onRequireSignIn}
            />
          ))}
        </div>
      )}
    </div>
  );
};
