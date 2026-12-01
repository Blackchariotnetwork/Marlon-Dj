import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { computeLevelFromXp, getRankTitle, getTodayKey } from '../data/challenges';
import { RemixComment, RemixDocument, RemixKeyframe, UserProfile } from '../types/dj';

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(cred.user);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function sanitizeDisplayName(name: string | null | undefined): string {
  const clean = (name || 'DJ Selector').trim().slice(0, 64);
  return clean.length >= 1 ? clean : 'DJ Selector';
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const newProfile: Record<string, unknown> = {
      uid: user.uid,
      displayName: sanitizeDisplayName(user.displayName),
      xp: 0,
      level: 1,
      rankTitle: getRankTitle(1),
      completedLessons: [],
      completedChallenges: [],
      streakCount: 0,
      remixCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL && user.photoURL.length <= 512) {
      newProfile.photoURL = user.photoURL;
    }

    await setDoc(ref, newProfile);
    const createdSnap = await getDoc(ref);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function awardUserProgress(
  uid: string,
  currentProfile: UserProfile,
  options: {
    xpDelta: number;
    lessonId?: string;
    challengeKey?: string;
    incrementRemix?: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const clampedDelta = Math.max(0, Math.min(1500, Math.round(options.xpDelta)));
  const nextXp = Math.min(1000000, currentProfile.xp + clampedDelta);
  const nextLevel = computeLevelFromXp(nextXp);
  const nextRank = getRankTitle(nextLevel);

  const nextLessons = [...currentProfile.completedLessons];
  if (options.lessonId && !nextLessons.includes(options.lessonId) && nextLessons.length < 30) {
    nextLessons.push(options.lessonId);
  }

  const nextChallenges = [...currentProfile.completedChallenges];
  let nextStreak = currentProfile.streakCount;
  let nextChallengeDate = currentProfile.lastChallengeDate;

  if (options.challengeKey && !nextChallenges.includes(options.challengeKey)) {
    if (nextChallenges.length >= 100) nextChallenges.shift();
    nextChallenges.push(options.challengeKey);
    const today = getTodayKey();
    if (currentProfile.lastChallengeDate !== today) {
      nextStreak = Math.min(3650, currentProfile.streakCount + 1);
      nextChallengeDate = today;
    }
  }

  const payload: Record<string, unknown> = {
    xp: nextXp,
    level: nextLevel,
    rankTitle: nextRank,
    completedLessons: nextLessons,
    completedChallenges: nextChallenges,
    streakCount: nextStreak,
    remixCount: options.incrementRemix
      ? Math.min(10000, currentProfile.remixCount + 1)
      : currentProfile.remixCount,
    updatedAt: serverTimestamp(),
  };

  if (nextChallengeDate) {
    payload.lastChallengeDate = nextChallengeDate;
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function publishRemix(
  user: User,
  profile: UserProfile,
  data: {
    title: string;
    genre: string;
    notes: string;
    deckATrackId: string;
    deckATrackTitle: string;
    deckABpm: number;
    deckBTrackId: string;
    deckBTrackTitle: string;
    deckBBpm: number;
    durationSec: number;
    keyframes: RemixKeyframe[];
  }
): Promise<string> {
  const remixId = `rmx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `remixes/${remixId}`;
  const ref = doc(db, 'remixes', remixId);

  const safeTitle = data.title.trim().slice(0, 80);
  const safeGenre = data.genre.trim().slice(0, 32) || 'Electronic';
  const safeNotes = data.notes.trim().slice(0, 400);
  const safeKeyframes = data.keyframes.slice(0, 400);

  const payload: Record<string, unknown> = {
    authorId: user.uid,
    authorName: sanitizeDisplayName(profile.displayName || user.displayName),
    title: safeTitle.length >= 2 ? safeTitle : 'Untitled Live Mix',
    genre: safeGenre.length >= 2 ? safeGenre : 'Club Mix',
    notes: safeNotes,
    deckATrackId: data.deckATrackId.slice(0, 64),
    deckATrackTitle: data.deckATrackTitle.slice(0, 80),
    deckABpm: Math.max(50, Math.min(220, Number(data.deckABpm.toFixed(2)))),
    deckBTrackId: data.deckBTrackId.slice(0, 64),
    deckBTrackTitle: data.deckBTrackTitle.slice(0, 80),
    deckBBpm: Math.max(50, Math.min(220, Number(data.deckBBpm.toFixed(2)))),
    durationSec: Math.max(1, Math.min(600, Number(data.durationSec.toFixed(2)))),
    keyframes: safeKeyframes,
    likesCount: 0,
    commentsCount: 0,
    createdAt: serverTimestamp(),
  };

  if (user.photoURL && user.photoURL.length <= 512) {
    payload.authorPhotoURL = user.photoURL;
  }

  try {
    await setDoc(ref, payload);
    await awardUserProgress(user.uid, profile, {
      xpDelta: 150,
      incrementRemix: true,
    });
    return remixId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleRemixLike(
  remix: RemixDocument,
  userId: string,
  currentlyLiked: boolean
): Promise<void> {
  const remixRef = doc(db, 'remixes', remix.id);
  const likeRef = doc(db, 'remixes', remix.id, 'likes', userId);
  const batch = writeBatch(db);

  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(remixRef, { likesCount: Math.max(0, remix.likesCount - 1) });
  } else {
    batch.set(likeRef, {
      userId,
      remixId: remix.id,
      createdAt: serverTimestamp(),
    });
    batch.update(remixRef, { likesCount: remix.likesCount + 1 });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `remixes/${remix.id}/likes/${userId}`);
  }
}

export async function addRemixComment(
  remix: RemixDocument,
  user: User,
  displayName: string,
  text: string
): Promise<void> {
  const trimmed = text.trim().slice(0, 300);
  if (!trimmed) return;

  const commentId = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const remixRef = doc(db, 'remixes', remix.id);
  const commentRef = doc(db, 'remixes', remix.id, 'comments', commentId);
  const batch = writeBatch(db);

  const commentPayload: Record<string, unknown> = {
    authorId: user.uid,
    authorName: sanitizeDisplayName(displayName),
    text: trimmed,
    createdAt: serverTimestamp(),
  };
  if (user.photoURL && user.photoURL.length <= 512) {
    commentPayload.authorPhotoURL = user.photoURL;
  }

  batch.set(commentRef, commentPayload);
  batch.update(remixRef, { commentsCount: remix.commentsCount + 1 });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `remixes/${remix.id}/comments/${commentId}`);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): () => void {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeRemixes(onData: (remixes: RemixDocument[]) => void): () => void {
  const q = query(collection(db, 'remixes'), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const items: RemixDocument[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<RemixDocument, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'remixes');
    }
  );
}

export function subscribeLeaderboard(onData: (users: UserProfile[]) => void): () => void {
  const q = query(collection(db, 'users'), orderBy('xp', 'desc'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as UserProfile));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  );
}

export function subscribeRemixComments(
  remixId: string,
  onData: (comments: RemixComment[]) => void
): () => void {
  const path = `remixes/${remixId}/comments`;
  const q = query(collection(db, 'remixes', remixId, 'comments'), orderBy('createdAt', 'asc'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RemixComment, 'id'>),
        }))
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function checkUserLikedRemix(remixId: string, userId: string): Promise<boolean> {
  const path = `remixes/${remixId}/likes/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'remixes', remixId, 'likes', userId));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
