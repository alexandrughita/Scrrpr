/**
 * Decides when a phone that is already archived takes the location of another ad.
 *
 * One phone has one archived profile, but usually several ads: people repost when they
 * move city, and the old ads stay listed. So the location must follow the NEWEST ad, not
 * the last one a scan happened to read.
 *
 * BursaPlacerilor cards carry no date. Their photo URL does carry the site's own ad
 * number (`/uploads/iasi/escorte/59133_0.webp`), which only grows, so a higher number is a
 * newer ad. This also holds when a scan is interrupted and resumes deep in the old pages.
 * The number of the newest ad seen is kept as `adId` on the last `locationHistory` entry.
 *
 * Publi24 ads have no such number, but they reach the archive from a live search sorted
 * by date, so they count as current.
 */

export interface LocationHistoryEntry {
  location: string;
  detectedAt: number;
  adId?: string;
  link?: string;
  title?: string;
}

export interface LocatedProfile {
  location: string;
  link: string;
  image?: string;
  title?: string;
  savedAt?: number;
  locationHistory?: LocationHistoryEntry[];
}

export interface LocatedAd {
  location?: string;
  link?: string;
  image?: string;
  title?: string;
}

const UNKNOWN_LOCATIONS = new Set(["", "romania", "locatie nespecificata"]);

function slug(text: string | undefined): string {
  return (text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function isUnknownLocation(location: string | undefined): boolean {
  return UNKNOWN_LOCATIONS.has(slug(location));
}

/** The ad number in a BursaPlacerilor photo URL, or 0 when the ad has no photo of its own. */
export function bursaAdNumber(image: string | undefined): number {
  const match = (image || "").match(/bursaplacerilor\.com\/uploads\/[^/]+\/[^/]+\/(\d+)_/i);
  return match ? Number(match[1]) : 0;
}

/** The county a BursaPlacerilor ad is filed under: `/iasi/escorte/…` → "iasi". */
export function bursaCounty(link: string | undefined): string {
  const match = (link || "").match(/bursaplacerilor\.com\/([a-z-]+)\//i);
  return match ? match[1].toLowerCase() : "";
}

function newestKnownAdNumber(profile: LocatedProfile): number {
  const recorded = (profile.locationHistory || []).map((entry) =>
    /^\d+$/.test(entry.adId || "") ? Number(entry.adId) : 0
  );
  return Math.max(bursaAdNumber(profile.image), ...recorded, 0);
}

/**
 * Bursa files ads by county, and the city is only a guess from the title. Comparing the
 * counties keeps a better city we already have ("Medias" when the new ad only says Sibiu).
 */
function isSameBursaPlace(
  profile: LocatedProfile,
  ad: LocatedAd,
  cityOf: (location: string) => string
): boolean {
  const adCounty = bursaCounty(ad.link);
  const lastEntry = profile.locationHistory?.[profile.locationHistory.length - 1];
  const knownCounty = bursaCounty(lastEntry?.link || profile.link);
  // Ilfov ads are stored as Bucuresti, so two counties can still be the same city.
  if (slug(cityOf(profile.location)) === slug(cityOf(ad.location!))) return true;
  if (knownCounty) return knownCounty === adCounty;
  const knownParts = profile.location.split(",").map((part) => slug(part).replace(/\s+/g, "-"));
  return knownParts.includes(adCounty);
}

/**
 * Applies the ad's location to the archived profile when the ad is newer and in another
 * place. Mutates `profile` and returns true when its location changed.
 */
export function applyNewerAdLocation(
  profile: LocatedProfile,
  ad: LocatedAd,
  cityOf: (location: string) => string,
  now: number
): boolean {
  if (isUnknownLocation(ad.location) || !ad.link) return false;
  const adLocation = ad.location!.trim();
  const isBursaAd = ad.link.includes("bursaplacerilor.com");
  if (!isBursaAd && !ad.link.includes("publi24.ro")) return false;

  const history = [...(profile.locationHistory || [])];
  if (history.length === 0 && !isUnknownLocation(profile.location)) {
    history.push({
      location: profile.location,
      detectedAt: profile.savedAt || now,
      link: profile.link,
      title: profile.title,
    });
  }

  const knownNumber = newestKnownAdNumber(profile);
  const adNumber = isBursaAd ? bursaAdNumber(ad.image) : knownNumber;
  if (isBursaAd && adNumber <= knownNumber) return false;

  const adEntry: LocationHistoryEntry = {
    location: adLocation,
    detectedAt: now,
    adId: adNumber ? String(adNumber) : undefined,
    link: ad.link,
    title: ad.title,
  };

  if (isUnknownLocation(profile.location)) {
    profile.location = adLocation;
    profile.locationHistory = [...history, adEntry];
    return true;
  }

  const samePlace = isBursaAd
    ? isSameBursaPlace(profile, ad, cityOf)
    : slug(cityOf(profile.location)) === slug(cityOf(adLocation));
  // Without a number to compare with, a Bursa ad of unknown age may be older than the
  // archived one: remember it, and let the next newer ad decide.
  const cannotCompare = isBursaAd && knownNumber === 0;

  if (samePlace || cannotCompare) {
    if (isBursaAd) {
      const last = history[history.length - 1];
      history[history.length - 1] = {
        ...last,
        adId: adEntry.adId,
        link: samePlace ? ad.link : last.link,
      };
      profile.locationHistory = history;
    }
    return false;
  }

  profile.location = adLocation;
  profile.locationHistory = [...history, adEntry];
  return true;
}

/**
 * True when `next` only fills a gap in the known location: nothing usable was stored, or
 * a Bucharest profile gains its sector. It must not move a profile between cities — that
 * is applyNewerAdLocation's job, which knows which ad is newer.
 */
export function completesLocation(known: string | undefined, next: string | undefined): boolean {
  if (isUnknownLocation(next)) return false;
  if (isUnknownLocation(known)) return true;
  return slug(known).includes("bucuresti") && !known!.includes("Sector") && next!.includes("Sector");
}

/** The ad that gave the profile its current location, for people who want to check it. */
export function locationSourceLink(profile: LocatedProfile): string {
  const last = profile.locationHistory?.[profile.locationHistory.length - 1];
  return (last?.location === profile.location && last?.link) || profile.link;
}
