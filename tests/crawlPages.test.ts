import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CrawlPages } from "../src/crawlPages.ts";

/** Reads up to `count` pages of a newest-first list with 10 ads per page; `failing` pages are not read. */
function read(pages: CrawlPages, newestAd: number, count: number, failing: number[] = []): number[] {
  const visited: number[] = [];
  for (let i = 0; i < count; i++) {
    visited.push(pages.page);
    const first = newestAd - (pages.page - 1) * 10;
    if (!failing.includes(pages.page)) {
      pages.recordPage(Array.from({ length: 10 }, (_, n) => first - n));
    }
    pages.advance();
  }
  return visited;
}

describe("CrawlPages", () => {
  it("reads a scan from page 1 in order and remembers its newest ad", () => {
    const pages = new CrawlPages(1);
    assert.deepEqual(read(pages, 1000, 3), [1, 2, 3]);
    assert.equal(pages.newestScanned, 1000);
    assert.equal(pages.pageToSave, 4);
  });

  it("reads the new ads first on resume, then continues where it stopped", () => {
    const pages = new CrawlPages(50, 1000);
    // 25 new ads: pages 1-3 hold them, page 4 only has known ones.
    assert.deepEqual(read(pages, 1025, 6), [1, 2, 3, 4, 50, 51]);
    assert.equal(pages.newestScanned, 1025);
  });

  it("costs one page when there is nothing new", () => {
    assert.deepEqual(read(new CrawlPages(50, 1000), 1000, 3), [1, 50, 51]);
  });

  it("keeps the place and the mark when it is interrupted while checking new ads", () => {
    const pages = new CrawlPages(50, 1000);
    read(pages, 1025, 2);
    assert.equal(pages.pageToSave, 50);
    assert.equal(pages.newestScanned, 1000);
  });

  it("does not move the mark past a page it could not read", () => {
    const pages = new CrawlPages(50, 1000);
    assert.deepEqual(read(pages, 1025, 5, [2]), [1, 2, 3, 4, 50]);
    assert.equal(pages.newestScanned, 1000);
  });

  it("never re-reads past the place it stopped at", () => {
    const pages = new CrawlPages(3, 1000);
    assert.deepEqual(read(pages, 2000, 4), [1, 2, 3, 4]);
    assert.equal(pages.newestScanned, 2000);
  });

  it("just continues when no newest ad is known yet", () => {
    assert.deepEqual(read(new CrawlPages(274), 9000, 2), [274, 275]);
  });

  it("does not take a page of ads without a number for a page of known ads", () => {
    const pages = new CrawlPages(50, 1000);
    pages.recordPage([0, 0]);
    pages.advance();
    assert.equal(pages.page, 2);
  });
});
