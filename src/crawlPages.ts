/**
 * The page order of a BursaPlacerilor scan.
 *
 * A full scan takes hours and the server stops between visits, so a scan is resumed many
 * times. New ads always appear on page 1, and a scan that only resumes deep in the list
 * would not see them until the next full scan. So a resumed scan first reads from page 1
 * down to the ads it already knows, then continues where it stopped.
 *
 * `newestScanned` is the ad number (see bursaAdNumber) up to which the list was read. It
 * only moves forward when the pages above it were all read, so a check that is
 * interrupted, or that misses a page, is repeated in full.
 */
export class CrawlPages {
  page: number;
  newestScanned: number;
  private resumeAt: number | null = null;
  private newestOnFirstPage = 0;
  private newestOnPage: number | null = null;
  private missedPage = false;

  constructor(startPage: number, newestScanned = 0) {
    this.newestScanned = newestScanned;
    this.page = startPage;
    if (startPage > 1 && newestScanned > 0) {
      this.resumeAt = startPage;
      this.page = 1;
    }
  }

  /** The page to continue from while the new ads are being checked, otherwise null. */
  get resumesAt(): number | null {
    return this.resumeAt;
  }

  /** The page to store, so that an interrupted scan does not lose its place. */
  get pageToSave(): number {
    return this.resumeAt ?? this.page;
  }

  /** Call when the current page was read, with the ad numbers found on it. */
  recordPage(adNumbers: number[]): void {
    this.newestOnPage = Math.max(0, ...adNumbers);
  }

  /** Moves to the next page. A page that was not recorded counts as missed. */
  advance(): void {
    const newest = this.newestOnPage;
    this.newestOnPage = null;
    if (newest === null) this.missedPage = true;
    if (this.page === 1) this.newestOnFirstPage = newest ?? 0;

    if (this.resumeAt === null) {
      if (this.page === 1 && newest) this.newestScanned = newest;
      this.page++;
      return;
    }

    const reachedKnownAds = Boolean(newest) && newest! <= this.newestScanned;
    if (reachedKnownAds || this.page + 1 >= this.resumeAt) {
      if (!this.missedPage) this.newestScanned = Math.max(this.newestScanned, this.newestOnFirstPage);
      this.page = this.resumeAt;
      this.resumeAt = null;
      return;
    }
    this.page++;
  }
}
