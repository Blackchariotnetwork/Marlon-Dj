import React, { useState } from 'react';
import { X } from 'lucide-react';
import { DjTrack, RemixKeyframe } from '../types/dj';

interface PublishRemixModalProps {
  isOpen: boolean;
  trackA: DjTrack | null;
  trackB: DjTrack | null;
  bpmA: number;
  bpmB: number;
  durationSec: number;
  keyframes: RemixKeyframe[];
  isSignedIn: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onPublish: (payload: { title: string; genre: string; notes: string }) => Promise<void>;
}

const GENRES = ['Deep House', 'Techno', 'Drum & Bass', 'Afro House', 'Lo-Fi Breaks', 'UK Garage', 'Club Mix'];

export const PublishRemixModal: React.FC<PublishRemixModalProps> = ({
  isOpen,
  trackA,
  trackB,
  bpmA,
  bpmB,
  durationSec,
  keyframes,
  isSignedIn,
  onClose,
  onSignIn,
  onPublish,
}) => {
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState(trackA?.genre || 'Deep House');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onSignIn();
      return;
    }
    if (title.trim().length < 2) {
      setError('Please enter a remix title (at least 2 characters).');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onPublish({ title: title.trim(), genre, notes: notes.trim() });
      setTitle('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish remix.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#141820] border border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-white">Publish Live Remix</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-slate-400 hover:text-white rounded"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="bg-[#0D1016] border border-slate-800 rounded-xl p-3.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between text-slate-300">
            <span>Deck A: {trackA?.title || 'None'}</span>
            <span className="font-mono tabular-nums text-sky-400">{bpmA.toFixed(1)} BPM</span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span>Deck B: {trackB?.title || 'None'}</span>
            <span className="font-mono tabular-nums text-amber-400">{bpmB.toFixed(1)} BPM</span>
          </div>
          <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between text-slate-400 font-mono tabular-nums">
            <span>Duration: {durationSec.toFixed(1)}s</span>
            <span>{keyframes.length} recorded fader/EQ moves</span>
          </div>
        </div>

        {!isSignedIn ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-300">
              Sign in with Google to publish your recorded mix to the Community Feed and earn +150 XP.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-[#1B202B] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg"
              >
                Sign In with Google
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Remix Title</label>
              <input
                type="text"
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Late Night Bass Swap in A Minor"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0E13] border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Genre</label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B0E13] border border-slate-800 rounded-lg text-white focus:outline-none focus:border-sky-500"
              >
                {GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Transition Notes (Optional)
              </label>
              <textarea
                rows={3}
                maxLength={400}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe your EQ swap, filter sweep, or beatmatch technique..."
                className="w-full px-3.5 py-2 text-sm bg-[#0B0E13] border border-slate-800 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500 resize-none"
              />
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-[#1B202B] rounded-lg"
              >
                Discard
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-xs font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 rounded-lg"
              >
                {submitting ? 'Publishing...' : 'Publish Remix (+150 XP)'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
