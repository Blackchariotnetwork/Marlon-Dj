# DeckCraft Security Specification (Phase 0)

## 1. Data Invariants

1. **User Profile Ownership & Anti-Cheating**:
   - A `UserProfile` document at `/users/{userId}` can only be created or updated by the authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
   - `uid` inside the document must equal `{userId}` and remain immutable after creation.
   - `createdAt` must equal `request.time` on creation and remain immutable on updates.
   - `updatedAt` must equal `request.time` on creation and updates.
   - No PII (`email`, `phone`, `address`) is ever stored in `/users/{userId}` so leaderboard list queries remain privacy-safe.
   - `xp` cannot increase by more than `+1500` in a single update and `level` must stay within `[1, 50]`.
2. **Remix Ownership & Atomicity**:
   - A `Remix` at `/remixes/{remixId}` can only be created by `request.auth.uid == incoming().authorId` with `likesCount == 0` and `commentsCount == 0`.
   - `keyframes` is strictly bounded to `<= 400` entries and `durationSec` bounded to `1 <= durationSec <= 600`.
   - Only the author can delete their remix.
   - Non-authors can only mutate `likesCount` (+1 / -1) atomically alongside creating/deleting their `/remixes/{remixId}/likes/{userId}` document (`existsAfter` / `!existsAfter`), or increment `commentsCount` (+1) atomically alongside creating a `/remixes/{remixId}/comments/{commentId}` document.
3. **Subcollection Master Gate**:
   - Creating a like or comment requires the parent `/remixes/{remixId}` document to exist.
   - A user can only create/delete their own like at `/remixes/{remixId}/likes/{request.auth.uid}`.
   - A user can only create a comment with `authorId == request.auth.uid` and delete their own comment.

## 2. Dirty Dozen Attack Payloads (All Must Yield PERMISSION_DENIED)

1. Unauthenticated write to `/users/user_a`.
2. Creating `/users/user_b` while authenticated as `user_a` (UID mismatch).
3. Shadow-field injection on `/users/user_a` containing `isAdmin: true`.
4. Injecting client-forged `createdAt` timestamp instead of `request.time`.
5. Oversized ID poisoning (`1.5KB` string as `remixId`).
6. Creating a `/remixes/{remixId}` with `authorId: "someone_else"`.
7. Creating a `/remixes/{remixId}` with pre-inflated `likesCount: 999`.
8. Updating someone else's `/remixes/{remixId}` `title` or `keyframes`.
9. Deleting `/remixes/{remixId}` as a non-author.
10. Creating `/remixes/{remixId}/likes/user_b` while signed in as `user_a`.
11. Incrementing `likesCount` on `/remixes/{remixId}` without creating `/likes/{uid}` atomically (sync vulnerability).
12. Creating `/remixes/nonexistent/comments/c1` referencing a missing parent remix.
