import { eq } from "drizzle-orm";
import type { Track } from "@backstack/shared";
import type { Db } from "../db/index.js";
import { userTracks } from "../db/schema.js";

export async function getTrack(db: Db, userId: string): Promise<Track | null> {
  const [row] = await db.select().from(userTracks).where(eq(userTracks.userId, userId));
  return (row?.track as Track | undefined) ?? null;
}

/** Saves the learner's track, replacing any earlier choice. */
export async function setTrack(db: Db, userId: string, track: Track): Promise<Track> {
  await db
    .insert(userTracks)
    .values({ userId, track })
    .onConflictDoUpdate({ target: userTracks.userId, set: { track, chosenAt: new Date() } });
  return track;
}
