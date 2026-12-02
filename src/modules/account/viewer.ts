import { eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";
import { isUuid } from "@/modules/market/input";
import { ownerQueue } from "./owner-queue";
import { readPlayFunds } from "@/modules/play/store";
import { photoUrl } from "./photo-url";
import { isInactive } from "./standing";

const { profiles } = schema;

/**
 * What the top bar shows a signed-in person about themselves (2026-09-24): their
 * available points, their photo, and, for the owner alone, how much is waiting.
 * Read only for the freshly verified identity; never for anyone else.
 */
export type Viewer = {
  /** Null until profile setup is complete. */
  displayName: string | null;
  photo: string | null;
  /** Available cash, in micro-points; null without a wallet. */
  balanceMicro: number | null;
  /** Goals and proof waiting for the owner; null for everyone else. */
  ownerQueue: number | null;
};

export async function readViewer<Q extends PgQueryResultHKT>(
  database: PgDatabase<Q, typeof schema>,
  userId: string,
): Promise<Viewer> {
  const empty: Viewer = { displayName: null, photo: null, balanceMicro: null, ownerQueue: null };
  if (!isUuid(userId)) return empty;
  // The three reads are independent, so they run side by side (2026-10-22).
  // Funds and the owner count are only shown once the profile check passes;
  // ownerQueue checks ownership itself before counting anything. A failed
  // balance shows no balance (null), never a made-up one, and a failed owner
  // count hides the badge; neither takes the name and photo down with it.
  const [rows, available, queue] = await Promise.all([
    database.select({ profile: profiles }).from(profiles).where(eq(profiles.id, userId)).limit(1),
    readPlayFunds(database, userId).then((f) => f.available * 10_000, () => null),
    ownerQueue(database, userId).catch(() => null),
  ]);
  const row = rows[0];
  if (!row || !row.profile.adultConfirmedAt || isInactive(row.profile)) return empty;
  return {
    displayName: row.profile.displayName,
    photo: photoUrl(row.profile.handle, row.profile.photoUpdatedAt),
    balanceMicro: available,
    ownerQueue: queue,
  };
}

/**
 * For pages: null when signed out, and never let the top bar take a page down.
 * A signed-in person whose details cannot load still gets a signed-in bar.
 */
export async function readViewerOrNull<Q extends PgQueryResultHKT>(
  database: PgDatabase<Q, typeof schema>,
  userId: string | undefined | null,
): Promise<Viewer | null> {
  if (!userId) return null;
  try {
    return await readViewer(database, userId);
  } catch {
    return { displayName: null, photo: null, balanceMicro: null, ownerQueue: null };
  }
}

/**
 * Whether this person finished setting up (name, handle, 18+) and is still
 * active. Sign-up uses it to send a returning member who signs in with an email
 * code straight to the feed instead of into the password and onboarding steps.
 */
export async function hasCompletedProfile<Q extends PgQueryResultHKT>(
  database: PgDatabase<Q, typeof schema>,
  userId: string,
): Promise<boolean> {
  if (!isUuid(userId)) return false;
  const [row] = await database.select({ profile: profiles }).from(profiles).where(eq(profiles.id, userId)).limit(1);
  return !!row && !!row.profile.adultConfirmedAt && !isInactive(row.profile);
}
