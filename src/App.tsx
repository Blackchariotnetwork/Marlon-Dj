import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { BookOpen, Circle, Flame, LogOut, Radio, Square, Upload } from 'lucide-react';
import { audioEngine } from './audio/audioEngine';
import {
  deleteUploadedTrack,
  loadAllUploadedTracks,
  saveUploadedTrack,
} from './audio/localAudioStorage';
import { BUILTIN_TRACKS } from './audio/trackLibrary';
import { AcademyView } from './components/AcademyView';
import { CrateView } from './components/CrateView';
import { LeaderboardView } from './components/LeaderboardView';
import { PublishRemixModal } from './components/PublishRemixModal';
import { SocialFeedView } from './components/SocialFeedView';
import { StudioCoachBar } from './components/StudioCoachBar';
import { ClubMixer } from './components/hardware/ClubMixer';
import { DeckUnit } from './components/hardware/DeckUnit';
import { DualWaveformScope } from './components/hardware/DualWaveformScope';
import { getTodaysChallenge, getTodayKey } from './data/challenges';
import { ACADEMY_CURRICULUM } from './data/curriculum';
import { auth } from './firebase';
import {
  awardUserProgress,
  ensureUserProfile,
  publishRemix,
  signInWithGoogle,
  signOutUser,
  subscribeLeaderboard,
  subscribeRemixes,
  subscribeUserProfile,
} from './services/firestoreService';
import {
  AppView,
  ChannelMixerState,
  ConsoleSnapshot,
  ControlSpotlightId,
  DailyChallenge,
  DeckId,
  DjTrack,
  LessonModule,
  RemixDocument,
  RemixKeyframe,
  UserProfile,
} from './types/dj';

const GUEST_STORAGE_KEY = 'deckcraft_guest_progress_v1';

interface GuestProgress {
  xp: number;
  completedLessons: string[];
  completedChallenges: string[];
  streakCount: number;
}

function loadGuestProgress(): GuestProgress {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return { xp: 0, completedLessons: [], completedChallenges: [], streakCount: 0 };
    return JSON.parse(raw) as GuestProgress;
  } catch {
    return { xp: 0, completedLessons: [], completedChallenges: [], streakCount: 0 };
  }
}

export default function App() {
  const [view, setView] = useState<AppView>('studio');
  const [tracks, setTracks] = useState<DjTrack[]>(BUILTIN_TRACKS);
  const [crateTargetDeck, setCrateTargetDeck] = useState<DeckId | null>(null);
  const [snapshot, setSnapshot] = useState<ConsoleSnapshot>(() => audioEngine.tick());

  // Auth & Firestore state
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [guestProgress, setGuestProgress] = useState<GuestProgress>(loadGuestProgress);
  const [remixes, setRemixes] = useState<RemixDocument[]>([]);
  const [leaders, setLeaders] = useState<UserProfile[]>([]);
  const [authBusy, setAuthBusy] = useState(false);

  // Upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Academy & Daily Challenge runtime state
  const [activeLesson, setActiveLesson] = useState<LessonModule | null>(null);
  const [lessonStepIndex, setLessonStepIndex] = useState(0);
  const [lessonHoldPct, setLessonHoldPct] = useState(0);
  const [lessonCompletedBanner, setLessonCompletedBanner] = useState<{ title: string; xp: number } | null>(null);
  const lessonHoldStartRef = useRef<number | null>(null);

  const [activeChallenge, setActiveChallenge] = useState<DailyChallenge | null>(null);
  const [challengeStatus, setChallengeStatus] = useState<{ progressPct: number; liveStatus: string } | null>(null);
  const [challengeCompletedBanner, setChallengeCompletedBanner] = useState<{ title: string; xp: number } | null>(null);
  const challengeHoldStartRef = useRef<number | null>(null);

  // Recording & Publishing state
  const [isRecording, setIsRecording] = useState(false);
  const [recordElapsedSec, setRecordElapsedSec] = useState(0);
  const [recordedKeyframes, setRecordedKeyframes] = useState<RemixKeyframe[]>([]);
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const recordStartMsRef = useRef<number>(0);
  const keyframesRef = useRef<RemixKeyframe[]>([]);

  // Replay state
  const [activeReplay, setActiveReplay] = useState<RemixDocument | null>(null);
  const [replayProgressSec, setReplayProgressSec] = useState(0);
  const replayStartMsRef = useRef<number>(0);
  const replayCursorRef = useRef<number>(0);

  // Load initial tracks and uploaded IndexedDB tracks
  useEffect(() => {
    audioEngine.registerTracks(BUILTIN_TRACKS);
    void audioEngine.loadTrack('A', BUILTIN_TRACKS[0]);
    void audioEngine.loadTrack('B', BUILTIN_TRACKS[1]);

    void loadAllUploadedTracks().then((uploaded) => {
      if (uploaded.length > 0) {
        audioEngine.registerTracks(uploaded);
        setTracks([...uploaded, ...BUILTIN_TRACKS]);
      }
    });
  }, []);

  // Auth listener & public subscriptions
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        void ensureUserProfile(u).catch(() => {});
      } else {
        setProfile(null);
      }
    });

    const unsubRemixes = subscribeRemixes(setRemixes);
    const unsubLeaders = subscribeLeaderboard(setLeaders);

    return () => {
      unsubAuth();
      unsubRemixes();
      unsubLeaders();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubProfile = subscribeUserProfile(user.uid, setProfile);
    return () => unsubProfile();
  }, [user]);

  const recordKeyframe = useCallback((ctrl: string, v: number) => {
    if (!recordStartMsRef.current) return;
    if (keyframesRef.current.length >= 400) return;
    const t = Number(((performance.now() - recordStartMsRef.current) / 1000).toFixed(2));
    keyframesRef.current.push({ t, ctrl, v: Number(v.toFixed(3)) });
  }, []);

  const handleReward = useCallback(
    async (opts: { xpDelta: number; lessonId?: string; challengeKey?: string }) => {
      if (user && profile) {
        await awardUserProgress(user.uid, profile, opts);
      } else {
        setGuestProgress((prev) => {
          const nextLessons =
            opts.lessonId && !prev.completedLessons.includes(opts.lessonId)
              ? [...prev.completedLessons, opts.lessonId]
              : prev.completedLessons;
          const nextChallenges =
            opts.challengeKey && !prev.completedChallenges.includes(opts.challengeKey)
              ? [...prev.completedChallenges, opts.challengeKey]
              : prev.completedChallenges;
          const next: GuestProgress = {
            xp: prev.xp + opts.xpDelta,
            completedLessons: nextLessons,
            completedChallenges: nextChallenges,
            streakCount: opts.challengeKey ? prev.streakCount + 1 : prev.streakCount,
          };
          localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(next));
          return next;
        });
      }
    },
    [user, profile]
  );

  const applyRemixControl = useCallback((ctrl: string, v: number) => {
    switch (ctrl) {
      case 'xf':
        audioEngine.updateMixerGlobal('crossfader', v);
        break;
      case 'fA':
        audioEngine.updateChannelParam('A', 'fader', v);
        break;
      case 'fB':
        audioEngine.updateChannelParam('B', 'fader', v);
        break;
      case 'eqLA':
        audioEngine.updateChannelParam('A', 'eqLow', v);
        break;
      case 'eqLB':
        audioEngine.updateChannelParam('B', 'eqLow', v);
        break;
      case 'eqMA':
        audioEngine.updateChannelParam('A', 'eqMid', v);
        break;
      case 'eqMB':
        audioEngine.updateChannelParam('B', 'eqMid', v);
        break;
      case 'eqHA':
        audioEngine.updateChannelParam('A', 'eqHigh', v);
        break;
      case 'eqHB':
        audioEngine.updateChannelParam('B', 'eqHigh', v);
        break;
      case 'fltA':
        audioEngine.updateChannelParam('A', 'filter', v);
        break;
      case 'fltB':
        audioEngine.updateChannelParam('B', 'filter', v);
        break;
      case 'pA':
        audioEngine.setPitchPercent('A', v);
        break;
      case 'pB':
        audioEngine.setPitchPercent('B', v);
        break;
      case 'playA':
        void audioEngine.setPlaying('A', v > 0.5);
        break;
      case 'playB':
        void audioEngine.setPlaying('B', v > 0.5);
        break;
    }
  }, []);

  // 60fps Audio Telemetry, Lesson Evaluator, Challenge Verifier, and Replay Loop
  useEffect(() => {
    let rafId = 0;

    const frame = () => {
      const snap = audioEngine.tick();
      setSnapshot(snap);

      if (isRecording && recordStartMsRef.current > 0) {
        setRecordElapsedSec((performance.now() - recordStartMsRef.current) / 1000);
      }

      // Replay automation engine
      if (activeReplay) {
        const elapsed = (performance.now() - replayStartMsRef.current) / 1000;
        setReplayProgressSec(elapsed);
        while (
          replayCursorRef.current < activeReplay.keyframes.length &&
          activeReplay.keyframes[replayCursorRef.current].t <= elapsed
        ) {
          const kf = activeReplay.keyframes[replayCursorRef.current];
          applyRemixControl(kf.ctrl, kf.v);
          replayCursorRef.current++;
        }
        if (elapsed >= activeReplay.durationSec) {
          void audioEngine.setPlaying('A', false);
          void audioEngine.setPlaying('B', false);
          setActiveReplay(null);
        }
      }

      // Live Tutorial Step Evaluator
      if (activeLesson) {
        const step = activeLesson.steps[lessonStepIndex];
        if (step) {
          const met = step.check(snap);
          if (met) {
            if (step.holdDurationMs) {
              if (!lessonHoldStartRef.current) {
                lessonHoldStartRef.current = performance.now();
              }
              const held = performance.now() - lessonHoldStartRef.current;
              const pct = Math.min(100, Math.round((held / step.holdDurationMs) * 100));
              setLessonHoldPct(pct);
              if (held >= step.holdDurationMs) {
                lessonHoldStartRef.current = null;
                setLessonHoldPct(0);
                if (lessonStepIndex + 1 < activeLesson.steps.length) {
                  setLessonStepIndex((i) => i + 1);
                } else {
                  const finished = activeLesson;
                  setActiveLesson(null);
                  setLessonCompletedBanner({ title: finished.title, xp: finished.xpReward });
                  void handleReward({ xpDelta: finished.xpReward, lessonId: finished.id });
                }
              }
            } else {
              if (lessonStepIndex + 1 < activeLesson.steps.length) {
                setLessonStepIndex((i) => i + 1);
              } else {
                const finished = activeLesson;
                setActiveLesson(null);
                setLessonCompletedBanner({ title: finished.title, xp: finished.xpReward });
                void handleReward({ xpDelta: finished.xpReward, lessonId: finished.id });
              }
            }
          } else {
            lessonHoldStartRef.current = null;
            if (lessonHoldPct !== 0) setLessonHoldPct(0);
          }
        }
      }

      // Daily Challenge Evaluator
      if (activeChallenge) {
        const now = performance.now();
        const tentativeHold = challengeHoldStartRef.current ? now - challengeHoldStartRef.current : 0;
        const result = activeChallenge.verify(snap, tentativeHold);
        setChallengeStatus({ progressPct: result.progressPct, liveStatus: result.liveStatus });

        if (result.progressPct > 0) {
          if (!challengeHoldStartRef.current) challengeHoldStartRef.current = now;
        } else {
          challengeHoldStartRef.current = null;
        }

        if (result.passed) {
          const finished = activeChallenge;
          setActiveChallenge(null);
          challengeHoldStartRef.current = null;
          setChallengeCompletedBanner({ title: finished.title, xp: finished.xpReward });
          void handleReward({
            xpDelta: finished.xpReward,
            challengeKey: `${getTodayKey()}:${finished.id}`,
          });
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [
    activeChallenge,
    activeLesson,
    activeReplay,
    applyRemixControl,
    handleReward,
    isRecording,
    lessonHoldPct,
    lessonStepIndex,
  ]);

  // Handlers
  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLoadToDeck = async (deckId: DeckId, track: DjTrack, startPosSec = 0) => {
    await audioEngine.loadTrack(deckId, track, startPosSec);
    setCrateTargetDeck(null);
    setView('studio');
  };

  const handleUploadFiles = async (files: FileList) => {
    setIsUploading(true);
    setUploadError(null);
    try {
      const added: DjTrack[] = [];
      for (const file of Array.from(files)) {
        const { track, arrayBuffer } = await audioEngine.decodeUploadedFile(file);
        await saveUploadedTrack(track, arrayBuffer);
        added.push(track);
      }
      setTracks((prev) => [...added, ...prev]);
    } catch {
      setUploadError('Could not decode one of the audio files. Please use standard MP3, WAV, or OGG.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteUpload = async (trackId: string) => {
    await deleteUploadedTrack(trackId);
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
  };

  const startLesson = async (lesson: LessonModule) => {
    setActiveChallenge(null);
    setActiveReplay(null);
    setLessonCompletedBanner(null);
    setChallengeCompletedBanner(null);

    const tA = tracks.find((t) => t.id === lesson.setupDeckATrackId) || BUILTIN_TRACKS[0];
    const tB = tracks.find((t) => t.id === lesson.setupDeckBTrackId) || BUILTIN_TRACKS[1];
    await audioEngine.loadTrack('A', tA, 0);
    await audioEngine.loadTrack('B', tB, lesson.initialOverrides?.deckBStartOffsetSec || 0);

    const ov = lesson.initialOverrides;
    audioEngine.setPitchPercent('A', ov?.deckAPitch ?? 0);
    audioEngine.setPitchPercent('B', ov?.deckBPitch ?? 0);
    audioEngine.updateMixerGlobal('crossfader', ov?.crossfader ?? 0);
    audioEngine.updateChannelParam('A', 'fader', ov?.faderA ?? 1);
    audioEngine.updateChannelParam('B', 'fader', ov?.faderB ?? 1);
    audioEngine.updateChannelParam('A', 'eqLow', 0);
    audioEngine.updateChannelParam('B', 'eqLow', ov?.eqLowB ?? 0);
    audioEngine.updateChannelParam('A', 'filter', 0);
    audioEngine.updateChannelParam('B', 'filter', 0);

    lessonHoldStartRef.current = null;
    setLessonHoldPct(0);
    setLessonStepIndex(0);
    setActiveLesson(lesson);
    setView('studio');
  };

  const startChallenge = async (challenge: DailyChallenge) => {
    setActiveLesson(null);
    setActiveReplay(null);
    setLessonCompletedBanner(null);
    setChallengeCompletedBanner(null);

    const tA = tracks.find((t) => t.id === challenge.setupDeckATrackId) || BUILTIN_TRACKS[0];
    const tB = tracks.find((t) => t.id === challenge.setupDeckBTrackId) || BUILTIN_TRACKS[1];
    await audioEngine.loadTrack('A', tA, 0);
    await audioEngine.loadTrack('B', tB, 0);
    audioEngine.setPitchPercent('A', 0);
    audioEngine.setPitchPercent('B', 0);
    audioEngine.updateMixerGlobal('crossfader', 0);
    audioEngine.updateChannelParam('A', 'fader', 0.9);
    audioEngine.updateChannelParam('B', 'fader', 0.9);
    audioEngine.updateChannelParam('A', 'eqLow', 0);
    audioEngine.updateChannelParam('B', 'eqLow', 0);
    audioEngine.updateChannelParam('A', 'filter', 0);
    audioEngine.updateChannelParam('B', 'filter', 0);

    challengeHoldStartRef.current = null;
    setActiveChallenge(challenge);
    setView('studio');
  };

  const handleToggleRecording = () => {
    if (!isRecording) {
      keyframesRef.current = [];
      recordStartMsRef.current = performance.now();
      // Capture initial deck play states
      if (snapshot.deckA.isPlaying) recordKeyframe('playA', 1);
      if (snapshot.deckB.isPlaying) recordKeyframe('playB', 1);
      recordKeyframe('xf', snapshot.mixer.crossfader);
      recordKeyframe('fA', snapshot.mixer.channelA.fader);
      recordKeyframe('fB', snapshot.mixer.channelB.fader);
      setRecordElapsedSec(0);
      setIsRecording(true);
    } else {
      const elapsed = Math.max(1.5, (performance.now() - recordStartMsRef.current) / 1000);
      setRecordElapsedSec(elapsed);
      setRecordedKeyframes([...keyframesRef.current]);
      recordStartMsRef.current = 0;
      setIsRecording(false);
      setPublishModalOpen(true);
    }
  };

  const handlePlayRemix = async (remix: RemixDocument) => {
    setActiveLesson(null);
    setActiveChallenge(null);

    const tA = tracks.find((t) => t.id === remix.deckATrackId) || BUILTIN_TRACKS[0];
    const tB = tracks.find((t) => t.id === remix.deckBTrackId) || BUILTIN_TRACKS[1];
    await audioEngine.ensureContext();
    await audioEngine.loadTrack('A', tA, 0);
    await audioEngine.loadTrack('B', tB, 0);
    await audioEngine.setPlaying('A', true);
    await audioEngine.setPlaying('B', true);

    replayStartMsRef.current = performance.now();
    replayCursorRef.current = 0;
    setReplayProgressSec(0);
    setActiveReplay(remix);
    setView('studio');
  };

  const trackA = audioEngine.getTrack(snapshot.deckA.trackId);
  const trackB = audioEngine.getTrack(snapshot.deckB.trackId);
  const activeSpotlight: ControlSpotlightId | null =
    activeLesson?.steps[lessonStepIndex]?.spotlight ?? null;

  const completedLessons = profile?.completedLessons ?? guestProgress.completedLessons;
  const completedChallenges = profile?.completedChallenges ?? guestProgress.completedChallenges;
  const streakCount = profile?.streakCount ?? guestProgress.streakCount;
  const currentXp = profile?.xp ?? guestProgress.xp;
  const currentLevel = profile?.level ?? Math.max(1, Math.floor(currentXp / 250) + 1);

  const navItems: { id: AppView; label: string }[] = [
    { id: 'studio', label: 'Studio' },
    { id: 'academy', label: 'Academy' },
    { id: 'crate', label: 'Crate' },
    { id: 'social', label: 'Social Feed' },
    { id: 'leaderboard', label: 'Leaderboard' },
  ];

  const todaysChallenge = useMemo(() => getTodaysChallenge(), []);

  return (
    <div className="min-h-screen bg-[#0B0D10] text-slate-100 flex flex-col">
      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="border-b border-slate-800/80 bg-[#0D1015]/95 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 landscape:max-lg:h-11 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('studio')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            DeckCraft
          </button>

          {/* Zone 2: Single-line Nav Links */}
          <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id !== 'crate') setCrateTargetDeck(null);
                    setView(item.id);
                  }}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-white border-sky-400'
                      : 'text-slate-400 hover:text-slate-200 border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary User Action */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                title="Sign out"
                className="px-3.5 py-1.5 text-xs font-medium bg-[#171C26] hover:bg-[#202735] border border-slate-700/80 text-slate-200 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span className="font-mono tabular-nums text-sky-400">Lv.{currentLevel}</span>
                <span className="max-w-[120px] truncate">{profile?.displayName || user.displayName || 'DJ'}</span>
                <LogOut className="w-3.5 h-3.5 text-slate-400" />
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleSignIn()}
                className="px-4 py-2 text-xs font-semibold bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {authBusy ? 'Signing In...' : 'Sign In'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main View Content */}
      <main className="flex-1">
        {view === 'studio' && (
          <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-4 space-y-3.5">
            {/* Studio Workspace Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#11141B] border border-slate-800/80 rounded-xl px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    void startLesson(
                      ACADEMY_CURRICULUM.find((l) => !completedLessons.includes(l.id)) ||
                        ACADEMY_CURRICULUM[0]
                    )
                  }
                  className="px-3 py-1.5 text-xs font-semibold bg-[#1A202B] hover:bg-[#232B3A] border border-slate-700 text-sky-300 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  {activeLesson ? 'Restart Lesson' : 'Guided Tutorial'}
                </button>

                <button
                  type="button"
                  onClick={() => void startChallenge(todaysChallenge)}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#1A202B] hover:bg-[#232B3A] border border-slate-700 text-amber-300 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Flame className="w-3.5 h-3.5" />
                  Daily Challenge
                </button>

                <button
                  type="button"
                  onClick={() => setView('crate')}
                  className="px-3 py-1.5 text-xs font-medium bg-[#1A202B] hover:bg-[#232B3A] border border-slate-700 text-slate-200 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Song
                </button>
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                  <span>Lv.{currentLevel}</span>
                  <span>·</span>
                  <span>{currentXp} XP</span>
                </div>

                <button
                  type="button"
                  onClick={handleToggleRecording}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                    isRecording
                      ? 'bg-rose-500 hover:bg-rose-400 text-white'
                      : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span className="font-mono tabular-nums">
                        Stop & Publish ({recordElapsedSec.toFixed(1)}s)
                      </span>
                    </>
                  ) : (
                    <>
                      <Circle className="w-3.5 h-3.5 fill-current" />
                      Record Remix
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Active Coach / Challenge / Replay Banner */}
            <StudioCoachBar
              activeLesson={activeLesson}
              lessonStepIndex={lessonStepIndex}
              lessonHoldPct={lessonHoldPct}
              lessonCompletedBanner={lessonCompletedBanner}
              activeChallenge={activeChallenge}
              challengeStatus={challengeStatus}
              challengeCompletedBanner={challengeCompletedBanner}
              replayTitle={activeReplay?.title ?? null}
              replayAuthor={activeReplay?.authorName ?? null}
              replayProgressSec={replayProgressSec}
              replayDurationSec={activeReplay?.durationSec ?? 0}
              snapshot={snapshot}
              onExitLesson={() => setActiveLesson(null)}
              onSkipStep={() => {
                if (!activeLesson) return;
                if (lessonStepIndex + 1 < activeLesson.steps.length) {
                  setLessonStepIndex((i) => i + 1);
                } else {
                  setActiveLesson(null);
                }
              }}
              onExitChallenge={() => setActiveChallenge(null)}
              onStopReplay={(fork) => {
                setActiveReplay(null);
                if (!fork) {
                  void audioEngine.setPlaying('A', false);
                  void audioEngine.setPlaying('B', false);
                }
              }}
              onDismissBanner={() => {
                setLessonCompletedBanner(null);
                setChallengeCompletedBanner(null);
              }}
            />

            {/* Top Dual Stacked RGB Waveform & Phase Meter */}
            <DualWaveformScope
              snapshot={snapshot}
              trackA={trackA}
              trackB={trackB}
              onSeek={(deckId, posSec) => void audioEngine.seekTo(deckId, posSec)}
            />

            {/* Main 2-Deck + 1-Mixer Hardware Workstation */}
            <div className="grid grid-cols-1 landscape:grid-cols-[1.15fr_0.95fr_1.15fr] md:grid-cols-[1.15fr_0.95fr_1.15fr] gap-2.5 xl:gap-3.5 items-stretch">
              <DeckUnit
                deckId="A"
                deck={snapshot.deckA}
                track={trackA}
                effectiveBpm={snapshot.bpmA}
                activeSpotlight={activeSpotlight}
                onTogglePlay={() => {
                  const next = !snapshot.deckA.isPlaying;
                  if (isRecording) recordKeyframe('playA', next ? 1 : 0);
                  void audioEngine.togglePlay('A');
                }}
                onCue={() => {
                  if (isRecording) recordKeyframe('playA', 0);
                  void audioEngine.cueDeck('A');
                }}
                onHotCue={(idx, clear) => void audioEngine.triggerHotCue('A', idx, clear)}
                onSetLoop={(beats) => audioEngine.setLoop('A', beats)}
                onPitchChange={(pct) => {
                  if (isRecording) recordKeyframe('pA', pct);
                  audioEngine.setPitchPercent('A', pct);
                }}
                onPitchRangeToggle={() =>
                  audioEngine.setPitchRange('A', snapshot.deckA.pitchRange === 8 ? 16 : 8)
                }
                onSyncToggle={() => audioEngine.toggleSync('A')}
                onScratch={(active, deltaDeg) => audioEngine.setScratchState('A', active, deltaDeg)}
                onNudge={(ms) => audioEngine.nudgeDeck('A', ms)}
                onOpenCrateForDeck={() => {
                  setCrateTargetDeck('A');
                  setView('crate');
                }}
              />

              <ClubMixer
                mixer={snapshot.mixer}
                cueA={snapshot.deckA.cueMonitor}
                cueB={snapshot.deckB.cueMonitor}
                vuA={snapshot.vuA}
                vuB={snapshot.vuB}
                vuMaster={snapshot.vuMaster}
                activeSpotlight={activeSpotlight}
                onChannelChange={(deckId, param, value) => {
                  if (isRecording) {
                    const map: Partial<Record<keyof ChannelMixerState, string>> = {
                      fader: `f${deckId}`,
                      eqLow: `eqL${deckId}`,
                      eqMid: `eqM${deckId}`,
                      eqHigh: `eqH${deckId}`,
                      filter: `flt${deckId}`,
                    };
                    const key = map[param];
                    if (key) recordKeyframe(key, value);
                  }
                  audioEngine.updateChannelParam(deckId, param, value);
                }}
                onGlobalChange={(param, value) => {
                  if (isRecording && param === 'crossfader') {
                    recordKeyframe('xf', value);
                  }
                  audioEngine.updateMixerGlobal(param, value);
                }}
                onToggleCue={(deckId) => audioEngine.toggleCueMonitor(deckId)}
              />

              <DeckUnit
                deckId="B"
                deck={snapshot.deckB}
                track={trackB}
                effectiveBpm={snapshot.bpmB}
                activeSpotlight={activeSpotlight}
                onTogglePlay={() => {
                  const next = !snapshot.deckB.isPlaying;
                  if (isRecording) recordKeyframe('playB', next ? 1 : 0);
                  void audioEngine.togglePlay('B');
                }}
                onCue={() => {
                  if (isRecording) recordKeyframe('playB', 0);
                  void audioEngine.cueDeck('B');
                }}
                onHotCue={(idx, clear) => void audioEngine.triggerHotCue('B', idx, clear)}
                onSetLoop={(beats) => audioEngine.setLoop('B', beats)}
                onPitchChange={(pct) => {
                  if (isRecording) recordKeyframe('pB', pct);
                  audioEngine.setPitchPercent('B', pct);
                }}
                onPitchRangeToggle={() =>
                  audioEngine.setPitchRange('B', snapshot.deckB.pitchRange === 8 ? 16 : 8)
                }
                onSyncToggle={() => audioEngine.toggleSync('B')}
                onScratch={(active, deltaDeg) => audioEngine.setScratchState('B', active, deltaDeg)}
                onNudge={(ms) => audioEngine.nudgeDeck('B', ms)}
                onOpenCrateForDeck={() => {
                  setCrateTargetDeck('B');
                  setView('crate');
                }}
              />
            </div>

            {!audioEngine.isAudioUnlocked() && (
              <div className="flex items-center justify-center gap-2 text-xs text-slate-400 pt-1">
                <Radio className="w-3.5 h-3.5 text-sky-400" />
                <span>Press PLAY on either deck to unlock the Web Audio DSP console</span>
              </div>
            )}
          </div>
        )}

        {view === 'academy' && (
          <AcademyView
            completedLessons={completedLessons}
            completedChallenges={completedChallenges}
            streakCount={streakCount}
            onStartLesson={(l) => void startLesson(l)}
            onStartChallenge={(c) => void startChallenge(c)}
          />
        )}

        {view === 'crate' && (
          <CrateView
            tracks={tracks}
            targetDeck={crateTargetDeck}
            deckATrackId={snapshot.deckA.trackId}
            deckBTrackId={snapshot.deckB.trackId}
            isUploading={isUploading}
            uploadError={uploadError}
            onUploadFiles={(files) => void handleUploadFiles(files)}
            onDeleteUpload={(id) => void handleDeleteUpload(id)}
            onLoadToDeck={(deckId, track) => void handleLoadToDeck(deckId, track)}
          />
        )}

        {view === 'social' && (
          <SocialFeedView
            remixes={remixes}
            user={user}
            profile={profile}
            onPlayRemix={(remix) => void handlePlayRemix(remix)}
            onRequireSignIn={() => void handleSignIn()}
          />
        )}

        {view === 'leaderboard' && (
          <LeaderboardView
            leaders={leaders}
            currentUserId={user?.uid ?? null}
            currentProfile={profile}
          />
        )}
      </main>

      <PublishRemixModal
        isOpen={publishModalOpen}
        trackA={trackA}
        trackB={trackB}
        bpmA={snapshot.bpmA || trackA?.bpm || 124}
        bpmB={snapshot.bpmB || trackB?.bpm || 126}
        durationSec={recordElapsedSec}
        keyframes={recordedKeyframes}
        isSignedIn={Boolean(user)}
        onClose={() => setPublishModalOpen(false)}
        onSignIn={() => void handleSignIn()}
        onPublish={async ({ title, genre, notes }) => {
          if (!user || !profile) return;
          await publishRemix(user, profile, {
            title,
            genre,
            notes,
            deckATrackId: trackA?.id || BUILTIN_TRACKS[0].id,
            deckATrackTitle: trackA?.title || BUILTIN_TRACKS[0].title,
            deckABpm: snapshot.bpmA || trackA?.bpm || 124,
            deckBTrackId: trackB?.id || BUILTIN_TRACKS[1].id,
            deckBTrackTitle: trackB?.title || BUILTIN_TRACKS[1].title,
            deckBBpm: snapshot.bpmB || trackB?.bpm || 126,
            durationSec: recordElapsedSec,
            keyframes: recordedKeyframes,
          });
          setPublishModalOpen(false);
          setView('social');
        }}
      />
    </div>
  );
}
