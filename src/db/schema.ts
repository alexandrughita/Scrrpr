import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export interface ProfileChangeHistoryEntry {
  date: number;
  change: string;
}

export interface ProfileLocationHistoryEntry {
  location: string;
  detectedAt: number;
  adId?: string;
  link?: string;
  title?: string;
}

export const savedProfiles = pgTable("saved_profiles", {
  id: serial("id").primaryKey(),
  profileKey: text("profile_key").notNull().unique(),
  externalId: text("external_id").notNull(),
  adId: text("ad_id"),
  title: text("title").notNull(),
  link: text("link").notNull(),
  image: text("image").notNull().default(""),
  images: jsonb("images").$type<string[]>().notNull().default([]),
  location: text("location").notNull().default(""),
  category: text("category").notNull().default(""),
  date: text("date").notNull().default(""),
  description: text("description").notNull().default(""),
  price: text("price").notNull().default("N/A"),
  phoneNumber: text("phone_number").notNull().default(""),
  revealedPhone: text("revealed_phone"),
  normalizedPhone: text("normalized_phone"),
  phoneImage: text("phone_image"),
  author: text("author"),
  source: text("source").notNull().default("bursaplacerilor"),
  status: text("status").notNull().default("active"),
  lastCheckedStatus: text("last_checked_status"),
  notes: text("notes"),
  changeHistory: jsonb("change_history").$type<ProfileChangeHistoryEntry[]>(),
  locationHistory: jsonb("location_history").$type<ProfileLocationHistoryEntry[]>(),
  savedAtMs: bigint("saved_at_ms", { mode: "number" }).notNull(),
  lastUpdatedAtMs: bigint("last_updated_at_ms", { mode: "number" }).notNull(),
  userId: integer("user_id").references(() => users.id),
});

export interface CrawlerStatsJson {
  totalPagesScanned: number;
  totalAdsFound: number;
  adsAdded: number;
  adsUpdated: number;
  adsExcluded: number;
  /** Newest Bursa ad number the scan has read; see src/crawlPages.ts. */
  newestAdNumber?: number;
}

export interface CrawlerLogEntryJson {
  timestamp: number;
  message: string;
  type: "info" | "warn" | "error" | "success";
}

export const crawlerState = pgTable("crawler_state", {
  key: text("key").primaryKey(),
  enabled: boolean("enabled").notNull().default(true),
  status: text("status").notNull().default("idle"),
  lastRunStartedMs: bigint("last_run_started_ms", { mode: "number" }),
  lastRunFinishedMs: bigint("last_run_finished_ms", { mode: "number" }),
  nextRunScheduledMs: bigint("next_run_scheduled_ms", { mode: "number" }).notNull(),
  currentPage: integer("current_page").notNull().default(1),
  maxPages: integer("max_pages").notNull().default(1200),
  stats: jsonb("stats").$type<CrawlerStatsJson>().notNull(),
  currentStatusMessage: text("current_status_message").notNull().default(""),
  logs: jsonb("logs").$type<CrawlerLogEntryJson[]>().notNull().default([]),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const bursaV1Listings = pgTable("bursa_v1_listings", {
  id: text("id").primaryKey(),
  sourceListingId: text("source_listing_id").notNull().unique(),
  sourceUrl: text("source_url").notNull(),
  title: text("title"),
  description: text("description"),
  location: jsonb("location")
    .$type<{ city: string | null; county: string | null; raw: string | null }>()
    .notNull(),
  contact: jsonb("contact")
    .$type<{ phone: string | null; normalized_phone: string | null }>()
    .notNull(),
  publishedAt: text("published_at"),
  updatedAt: text("updated_at"),
  status: text("status").notNull(),
  firstSeenAt: text("first_seen_at").notNull(),
  lastSeenAt: text("last_seen_at"),
  lastCheckedAt: text("last_checked_at").notNull(),
  lastUpdatedAt: text("last_updated_at").notNull(),
  lastCheckedRunId: text("last_checked_run_id"),
});

export const bursaV1Changes = pgTable("bursa_v1_changes", {
  id: text("id").primaryKey(),
  listingId: text("listing_id").notNull(),
  sourceListingId: text("source_listing_id").notNull(),
  field: text("field").notNull(),
  oldValue: jsonb("old_value").$type<unknown>(),
  newValue: jsonb("new_value").$type<unknown>(),
  detectedAt: text("detected_at").notNull(),
  runId: text("run_id"),
});

export const bursaV1Runs = pgTable("bursa_v1_runs", {
  runId: text("run_id").primaryKey(),
  startedAt: text("started_at").notNull(),
  finishedAt: text("finished_at"),
  outcome: text("outcome").notNull(),
  pagesScanned: integer("pages_scanned").notNull(),
  listingsDiscovered: integer("total_extracted").notNull(),
  newCount: integer("new_count").notNull(),
  changedCount: integer("changed_count").notNull(),
  unchangedCount: integer("unchanged_count").notNull(),
  inactivatedCount: integer("inactivated_count").notNull(),
  removedCount: integer("removed_count").notNull(),
  sweepCompleted: boolean("sweep_completed").notNull(),
  errorSummary: text("error_summary"),
});
