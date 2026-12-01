import React, { useMemo, useRef, useState } from 'react';
import { Disc3, Search, Trash2, Upload } from 'lucide-react';
import { DeckId, DjTrack } from '../types/dj';

interface CrateViewProps {
  tracks: DjTrack[];
  targetDeck: DeckId | null;
  deckATrackId: string | null;
  deckBTrackId: string | null;
  isUploading: boolean;
  uploadError: string | null;
  onUploadFiles: (files: FileList) => void;
  onDeleteUpload: (trackId: string) => void;
  onLoadToDeck: (deckId: DeckId, track: DjTrack) => void;
}

export const CrateView: React.FC<CrateViewProps> = ({
  tracks,
  targetDeck,
  deckATrackId,
  deckBTrackId,
  isUploading,
  uploadError,
  onUploadFiles,
  onDeleteUpload,
  onLoadToDeck,
}) => {
  const [genreFilter, setGenreFilter] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const genres = useMemo(() => {
    const set = new Set<string>(['All']);
    tracks.forEach((t) => set.add(t.genre));
    return Array.from(set);
  }, [tracks]);

  const filteredTracks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tracks.filter((t) => {
      if (genreFilter !== 'All' && t.genre !== genreFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q) ||
        String(t.bpm).includes(q)
      );
    });
  }, [tracks, genreFilter, searchTerm]);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Music Crate & Copyright-Free Vault
          </h1>
          <p className="text-sm text-slate-400">
            {targetDeck
              ? `Select a track below to load onto Deck ${targetDeck}, or upload your own MP3 / WAV audio.`
              : 'Browse built-in copyright-free club stems or upload your own songs for instant waveform and BPM analysis.'}
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-400">
          {tracks.length} Tracks Available
        </div>
      </div>

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files.length > 0) {
            onUploadFiles(e.dataTransfer.files);
          }
        }}
        className={`rounded-xl border border-dashed p-6 transition-colors flex flex-col sm:flex-row items-center justify-between gap-4 ${
          dragOver
            ? 'border-sky-400 bg-sky-500/10'
            : 'border-slate-700 bg-[#12161E] hover:border-slate-600'
        }`}
      >
        <div className="flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-[#1A202B] border border-slate-700 flex items-center justify-center shrink-0">
            <Upload className="w-5 h-5 text-sky-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              {isUploading ? 'Analyzing Audio & Estimating BPM...' : 'Upload Your Own Tracks'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Drop MP3, WAV, OGG, or FLAC files here. Decoded locally in your browser with automatic BPM & RGB waveform extraction.
            </p>
            {uploadError && <p className="text-xs text-rose-400 mt-1">{uploadError}</p>}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onUploadFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          className="px-4 py-2 text-xs font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {isUploading ? 'Processing...' : 'Choose Audio File'}
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#12161E] border border-slate-800 rounded-lg">
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenreFilter(g)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                genreFilter === g
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search title, artist, BPM..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#12161E] border border-slate-800 rounded-lg text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {/* Track List Table */}
      <div className="bg-[#12161E] border border-slate-800 rounded-xl overflow-hidden">
        <div className="divide-y divide-slate-800/80">
          {filteredTracks.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No tracks match your current filter.
            </div>
          ) : (
            filteredTracks.map((track) => {
              const onA = deckATrackId === track.id;
              const onB = deckBTrackId === track.id;

              return (
                <div
                  key={track.id}
                  className="p-3.5 sm:px-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 hover:bg-[#171C26] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-11 h-11 rounded-lg overflow-hidden border border-slate-700 bg-[#0B0D10] shrink-0 flex items-center justify-center">
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                      <Disc3 className="w-5 h-5 text-slate-600 hidden" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">
                        {track.title}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {track.artist} · {track.genre} · {track.sourceType === 'upload' ? 'Personal Upload' : 'Royalty-Free'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-5 font-mono tabular-nums text-xs text-slate-300 shrink-0">
                    <span>{track.bpm} BPM</span>
                    <span className="text-slate-500">Key {track.musicalKey}</span>
                    <span className="text-slate-400 w-10 text-right">{formatDuration(track.durationSec)}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadToDeck('A', track)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        onA
                          ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                          : 'bg-[#1A202B] hover:bg-sky-500 hover:text-slate-950 border-slate-700 text-slate-200'
                      }`}
                    >
                      {onA ? 'On Deck A' : 'Load A'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onLoadToDeck('B', track)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                        onB
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-[#1A202B] hover:bg-amber-500 hover:text-slate-950 border-slate-700 text-slate-200'
                      }`}
                    >
                      {onB ? 'On Deck B' : 'Load B'}
                    </button>
                    {track.sourceType === 'upload' && (
                      <button
                        type="button"
                        onClick={() => onDeleteUpload(track.id)}
                        title="Remove uploaded track"
                        className="p-1.5 text-slate-500 hover:text-rose-400 rounded transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
