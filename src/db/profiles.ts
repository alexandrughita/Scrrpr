import { eq, inArray } from "drizzle-orm";
import { db } from "./index.ts";
import {
  bursaV1Changes,
  bursaV1Listings,
  bursaV1Runs,
  crawlerState,
  savedProfiles,
  type CrawlerLogEntryJson,
  type CrawlerStatsJson,
  type ProfileChangeHistoryEntry,
  type ProfileLocationHistoryEntry,
} from "./schema.ts";

export interface SavedProfileRecord {
  profileKey: string;
  id: string;
  adId?: string;
  title: string;
  link: string;
  image: string;
  images?: string[];
  location: string;
  category?: string;
  date?: string;
  description?: string;
  price?: string;
  phoneNumber?: string;
  revealedPhone?: string;
  normalizedPhone?: string;
  phoneImage?: string;
  author?: string;
  source?: "publi24" | "nimfomane" | "inspector" | "bursaplacerilor";
  savedAt: number;
  lastUpdatedAt: number;
  status: "active" | "expired";
  lastCheckedStatus?: string;
  notes?: string;
  changeHistory?: ProfileChangeHistoryEntry[];
  locationHistory?: ProfileLocationHistoryEntry[];
  userId?: number | null;
}

export interface PersistedCrawlerStateRecord {
  key: string;
  enabled: boolean;
  status: "idle" | "running" | "paused";
  lastRunStarted: number | null;
  lastRunFinished: number | null;
  nextRunScheduled: number;
  currentPage: number;
  maxPages: number;
  stats: CrawlerStatsJson;
  currentStatusMessage: string;
  logs: CrawlerLogEntryJson[];
}

export async function loadAllSavedProfilesFromDb(): Promise<SavedProfileRecord[]> {
  try {
    const rows = await db.select().from(savedProfiles);
    return rows.map((row) => ({
      profileKey: row.profileKey,
      id: row.externalId,
      adId: row.adId ?? undefined,
      title: row.title,
      link: row.link,
      image: row.image,
      images: row.images ?? [],
      location: row.location,
      category: row.category || undefined,
      date: row.date || undefined,
      description: row.description || undefined,
      price: row.price || "N/A",
      phoneNumber: row.phoneNumber || undefined,
      revealedPhone: row.revealedPhone ?? undefined,
      normalizedPhone: row.normalizedPhone ?? undefined,
      phoneImage: row.phoneImage ?? undefined,
      author: row.author ?? undefined,
      source: (row.source as SavedProfileRecord["source"]) || "bursaplacerilor",
      savedAt: row.savedAtMs,
      lastUpdatedAt: row.lastUpdatedAtMs,
      status: (row.status as "active" | "expired") || "active",
      lastCheckedStatus: row.lastCheckedStatus ?? undefined,
      notes: row.notes ?? undefined,
      changeHistory: row.changeHistory ?? undefined,
      locationHistory: row.locationHistory ?? undefined,
      userId: row.userId,
    }));
  } catch (error) {
    console.error("Database query failed (loadAllSavedProfilesFromDb):", error);
    throw new Error("Failed to load profiles from database.", { cause: error });
  }
}

export async function upsertSavedProfilesInDb(records: SavedProfileRecord[]): Promise<void> {
  if (records.length === 0) return;
  try {
    const chunkSize = 200;
    for (let i = 0; i < records.length; i += chunkSize) {
      const chunk = records.slice(i, i + chunkSize);
      for (const r of chunk) {
        await db
          .insert(savedProfiles)
          .values({
            profileKey: r.profileKey,
            externalId: r.id,
            adId: r.adId ?? null,
            title: r.title,
            link: r.link,
            image: r.image || "",
            images: r.images ?? [],
            location: r.location || "",
            category: r.category || "",
            date: r.date || "",
            description: r.description || "",
            price: r.price || "N/A",
            phoneNumber: r.phoneNumber || "",
            revealedPhone: r.revealedPhone ?? null,
            normalizedPhone: r.normalizedPhone ?? null,
            phoneImage: r.phoneImage ?? null,
            author: r.author ?? null,
            source: r.source || "bursaplacerilor",
            status: r.status || "active",
            lastCheckedStatus: r.lastCheckedStatus ?? null,
            notes: r.notes ?? null,
            changeHistory: r.changeHistory ?? null,
            locationHistory: r.locationHistory ?? null,
            savedAtMs: r.savedAt,
            lastUpdatedAtMs: r.lastUpdatedAt,
            userId: r.userId ?? null,
          })
          .onConflictDoUpdate({
            target: savedProfiles.profileKey,
            set: {
              externalId: r.id,
              adId: r.adId ?? null,
              title: r.title,
              link: r.link,
              image: r.image || "",
              images: r.images ?? [],
              location: r.location || "",
              category: r.category || "",
              date: r.date || "",
              description: r.description || "",
              price: r.price || "N/A",
              phoneNumber: r.phoneNumber || "",
              revealedPhone: r.revealedPhone ?? null,
              normalizedPhone: r.normalizedPhone ?? null,
              phoneImage: r.phoneImage ?? null,
              author: r.author ?? null,
              source: r.source || "bursaplacerilor",
              status: r.status || "active",
              lastCheckedStatus: r.lastCheckedStatus ?? null,
              notes: r.notes ?? null,
              changeHistory: r.changeHistory ?? null,
              locationHistory: r.locationHistory ?? null,
              savedAtMs: r.savedAt,
              lastUpdatedAtMs: r.lastUpdatedAt,
              ...(r.userId !== undefined ? { userId: r.userId } : {}),
            },
          });
      }
    }
  } catch (error) {
    console.error("Database mutation failed (upsertSavedProfilesInDb):", error);
    throw new Error("Failed to save profiles to database.", { cause: error });
  }
}

export async function insertMissingSavedProfilesInDb(records: SavedProfileRecord[]): Promise<void> {
  if (records.length === 0) return;
  try {
    const chunkSize = 200;
    for (let i = 0; i < records.length; i += chunkSize) {
      const chunk = records.slice(i, i + chunkSize).map((r) => ({
        profileKey: r.profileKey,
        externalId: r.id,
        adId: r.adId ?? null,
        title: r.title,
        link: r.link,
        image: r.image || "",
        images: r.images ?? [],
        location: r.location || "",
        category: r.category || "",
        date: r.date || "",
        description: r.description || "",
        price: r.price || "N/A",
        phoneNumber: r.phoneNumber || "",
        revealedPhone: r.revealedPhone ?? null,
        normalizedPhone: r.normalizedPhone ?? null,
        phoneImage: r.phoneImage ?? null,
        author: r.author ?? null,
        source: r.source || "bursaplacerilor",
        status: r.status || "active",
        lastCheckedStatus: r.lastCheckedStatus ?? null,
        notes: r.notes ?? null,
        changeHistory: r.changeHistory ?? null,
        locationHistory: r.locationHistory ?? null,
        savedAtMs: r.savedAt,
        lastUpdatedAtMs: r.lastUpdatedAt,
        userId: r.userId ?? null,
      }));
      await db.insert(savedProfiles).values(chunk).onConflictDoNothing();
    }
  } catch (error) {
    console.error("Database seed failed (insertMissingSavedProfilesInDb):", error);
    throw new Error("Failed to import profiles into database.", { cause: error });
  }
}

export async function deleteSavedProfilesByKeysInDb(profileKeys: string[]): Promise<void> {
  if (profileKeys.length === 0) return;
  try {
    const chunkSize = 500;
    for (let i = 0; i < profileKeys.length; i += chunkSize) {
      const chunk = profileKeys.slice(i, i + chunkSize);
      await db.delete(savedProfiles).where(inArray(savedProfiles.profileKey, chunk));
    }
  } catch (error) {
    console.error("Database delete failed (deleteSavedProfilesByKeysInDb):", error);
    throw new Error("Failed to remove profiles from database.", { cause: error });
  }
}

export async function clearAllSavedProfilesInDb(): Promise<void> {
  try {
    await db.delete(savedProfiles);
  } catch (error) {
    console.error("Database clear failed (clearAllSavedProfilesInDb):", error);
    throw new Error("Failed to clear profiles archive.", { cause: error });
  }
}

export async function loadCrawlerStateFromDb(
  key = "bursa_weekly"
): Promise<PersistedCrawlerStateRecord | null> {
  try {
    const rows = await db
      .select()
      .from(crawlerState)
      .where(eq(crawlerState.key, key));
    if (rows.length === 0) return null;
    const row = rows[0];
    return {
      key: row.key,
      enabled: row.enabled,
      status: (row.status as "idle" | "running" | "paused") || "idle",
      lastRunStarted: row.lastRunStartedMs ?? null,
      lastRunFinished: row.lastRunFinishedMs ?? null,
      nextRunScheduled: row.nextRunScheduledMs,
      currentPage: row.currentPage,
      maxPages: row.maxPages,
      stats: row.stats,
      currentStatusMessage: row.currentStatusMessage,
      logs: row.logs ?? [],
    };
  } catch (error) {
    console.error("Database query failed (loadCrawlerStateFromDb):", error);
    throw new Error("Failed to load crawler state.", { cause: error });
  }
}

export async function saveCrawlerStateToDb(state: PersistedCrawlerStateRecord): Promise<void> {
  try {
    await db
      .insert(crawlerState)
      .values({
        key: state.key,
        enabled: state.enabled,
        status: state.status,
        lastRunStartedMs: state.lastRunStarted,
        lastRunFinishedMs: state.lastRunFinished,
        nextRunScheduledMs: state.nextRunScheduled,
        currentPage: state.currentPage,
        maxPages: state.maxPages,
        stats: state.stats,
        currentStatusMessage: state.currentStatusMessage,
        logs: state.logs,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: crawlerState.key,
        set: {
          enabled: state.enabled,
          status: state.status,
          lastRunStartedMs: state.lastRunStarted,
          lastRunFinishedMs: state.lastRunFinished,
          nextRunScheduledMs: state.nextRunScheduled,
          currentPage: state.currentPage,
          maxPages: state.maxPages,
          stats: state.stats,
          currentStatusMessage: state.currentStatusMessage,
          logs: state.logs,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    console.error("Database save failed (saveCrawlerStateToDb):", error);
    throw new Error("Failed to persist crawler state.", { cause: error });
  }
}

export interface BursaV1DbSnapshot {
  listings: Array<{
    id: string;
    source_listing_id: string;
    source_url: string;
    title: string | null;
    description: string | null;
    location: { city: string | null; county: string | null; raw: string | null };
    contact: { phone: string | null; normalized_phone: string | null };
    published_at: string | null;
    updated_at: string | null;
    status: string;
    first_seen_at: string;
    last_seen_at: string | null;
    last_checked_at: string;
    last_updated_at: string;
    last_checked_run_id?: string | null;
  }>;
  changes: Array<{
    id: string;
    listing_id: string;
    source_listing_id: string;
    field: string;
    old_value: unknown;
    new_value: unknown;
    detected_at: string;
    run_id?: string | null;
  }>;
  runs: Array<{
    run_id: string;
    started_at: string;
    finished_at: string | null;
    outcome: string;
    pages_scanned: number;
    listings_discovered: number;
    new_count: number;
    changed_count: number;
    unchanged_count: number;
    inactivated_count: number;
    removed_count: number;
    sweep_completed: boolean;
    error_summary: string | null;
  }>;
}

export async function loadBursaV1SnapshotFromDb(): Promise<BursaV1DbSnapshot> {
  try {
    const [listingsRows, changesRows, runsRows] = await Promise.all([
      db.select().from(bursaV1Listings),
      db.select().from(bursaV1Changes),
      db.select().from(bursaV1Runs),
    ]);
    return {
      listings: listingsRows.map((r) => ({
        id: r.id,
        source_listing_id: r.sourceListingId,
        source_url: r.sourceUrl,
        title: r.title,
        description: r.description,
        location: r.location,
        contact: r.contact,
        published_at: r.publishedAt,
        updated_at: r.updatedAt,
        status: r.status,
        first_seen_at: r.firstSeenAt,
        last_seen_at: r.lastSeenAt,
        last_checked_at: r.lastCheckedAt,
        last_updated_at: r.lastUpdatedAt,
        last_checked_run_id: r.lastCheckedRunId,
      })),
      changes: changesRows.map((r) => ({
        id: r.id,
        listing_id: r.listingId,
        source_listing_id: r.sourceListingId,
        field: r.field,
        old_value: r.oldValue,
        new_value: r.newValue,
        detected_at: r.detectedAt,
        run_id: r.runId,
      })),
      runs: runsRows.map((r) => ({
        run_id: r.runId,
        started_at: r.startedAt,
        finished_at: r.finishedAt,
        outcome: r.outcome,
        pages_scanned: r.pagesScanned,
        listings_discovered: r.listingsDiscovered,
        new_count: r.newCount,
        changed_count: r.changedCount,
        unchanged_count: r.unchangedCount,
        inactivated_count: r.inactivatedCount,
        removed_count: r.removedCount,
        sweep_completed: r.sweepCompleted,
        error_summary: r.errorSummary,
      })),
    };
  } catch (error) {
    console.error("Database load failed (loadBursaV1SnapshotFromDb):", error);
    throw new Error("Failed to load Bursa v1 store from database.", { cause: error });
  }
}

export async function persistBursaV1SnapshotToDb(snapshot: BursaV1DbSnapshot): Promise<void> {
  try {
    for (const r of snapshot.listings) {
      await db
        .insert(bursaV1Listings)
        .values({
          id: r.id,
          sourceListingId: r.source_listing_id,
          sourceUrl: r.source_url,
          title: r.title,
          description: r.description,
          location: r.location,
          contact: r.contact,
          publishedAt: r.published_at,
          updatedAt: r.updated_at,
          status: r.status,
          firstSeenAt: r.first_seen_at,
          lastSeenAt: r.last_seen_at ?? null,
          lastCheckedAt: r.last_checked_at,
          lastUpdatedAt: r.last_updated_at,
          lastCheckedRunId: r.last_checked_run_id ?? null,
        })
        .onConflictDoUpdate({
          target: bursaV1Listings.id,
          set: {
            sourceUrl: r.source_url,
            title: r.title,
            description: r.description,
            location: r.location,
            contact: r.contact,
            publishedAt: r.published_at,
            updatedAt: r.updated_at,
            status: r.status,
            lastSeenAt: r.last_seen_at ?? null,
            lastCheckedAt: r.last_checked_at,
            lastUpdatedAt: r.last_updated_at,
            lastCheckedRunId: r.last_checked_run_id ?? null,
          },
        });
    }

    if (snapshot.changes.length > 0) {
      const chunkSize = 200;
      for (let i = 0; i < snapshot.changes.length; i += chunkSize) {
        const chunk = snapshot.changes.slice(i, i + chunkSize).map((c) => ({
          id: c.id,
          listingId: c.listing_id,
          sourceListingId: c.source_listing_id,
          field: c.field,
          oldValue: c.old_value ?? null,
          newValue: c.new_value ?? null,
          detectedAt: c.detected_at,
          runId: c.run_id ?? null,
        }));
        await db.insert(bursaV1Changes).values(chunk).onConflictDoNothing();
      }
    }

    if (snapshot.runs.length > 0) {
      const chunkSize = 100;
      for (let i = 0; i < snapshot.runs.length; i += chunkSize) {
        const chunk = snapshot.runs.slice(i, i + chunkSize).map((run) => ({
          runId: run.run_id,
          startedAt: run.started_at,
          finishedAt: run.finished_at ?? null,
          outcome: run.outcome,
          pagesScanned: run.pages_scanned,
          listingsDiscovered: run.listings_discovered,
          newCount: run.new_count,
          changedCount: run.changed_count,
          unchangedCount: run.unchanged_count,
          inactivatedCount: run.inactivated_count,
          removedCount: run.removed_count,
          sweepCompleted: run.sweep_completed,
          errorSummary: run.error_summary,
        }));
        await db.insert(bursaV1Runs).values(chunk).onConflictDoNothing();
      }
    }
  } catch (error) {
    console.error("Database save failed (persistBursaV1SnapshotToDb):", error);
    throw new Error("Failed to persist Bursa v1 store to database.", { cause: error });
  }
}
