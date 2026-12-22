import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  applyNewerAdLocation,
  bursaAdNumber,
  completesLocation,
  locationSourceLink,
  type LocatedProfile,
} from "../src/locationUpdate.ts";

const NOW = 1_800_000_000_000;
// Same city/zone order as parseCityAndZone in server.ts for the shapes used here.
const cityOf = (location: string) =>
  /bucuresti/i.test(location) ? "Bucuresti" : location.split(",")[0].trim();

const bursaAd = (county: string, number: number, location: string) => ({
  location,
  link: `https://bursaplacerilor.com/${county}/escorte/0700000000/anunt-${number}/`,
  image: `https://bursaplacerilor.com/uploads/${county}/escorte/${number}_0.webp`,
});
const publi24Ad = (location: string) => ({
  location,
  link: `https://www.publi24.ro/anunturi/matrimoniale/escorte/anunt/${location.length}.html`,
});
const archived = (ad: { location: string; link: string; image?: string }): LocatedProfile => ({ ...ad, savedAt: 1 });

describe("applyNewerAdLocation", () => {
  it("moves the profile when a newer Bursa ad is in another county", () => {
    const profile = archived(bursaAd("iasi", 100, "Iasi"));
    const ad = bursaAd("brasov", 200, "Brasov");
    assert.equal(applyNewerAdLocation(profile, ad, cityOf, NOW), true);
    assert.equal(profile.location, "Brasov");
    assert.deepEqual(profile.locationHistory!.map((h) => h.location), ["Iasi", "Brasov"]);
    assert.equal(locationSourceLink(profile), ad.link);
  });

  it("ignores older ads, whatever order the scan reads them in", () => {
    const profile = archived(bursaAd("iasi", 100, "Iasi"));
    applyNewerAdLocation(profile, bursaAd("brasov", 300, "Brasov"), cityOf, NOW);
    for (const old of [bursaAd("sibiu", 200, "Sibiu"), bursaAd("iasi", 100, "Iasi"), bursaAd("dolj", 50, "Craiova")]) {
      assert.equal(applyNewerAdLocation(profile, old, cityOf, NOW), false);
    }
    assert.equal(profile.location, "Brasov");
  });

  it("remembers a newer ad in the same place, so one in between cannot move her", () => {
    const profile = archived(bursaAd("iasi", 100, "Iasi"));
    assert.equal(applyNewerAdLocation(profile, bursaAd("iasi", 300, "Iasi"), cityOf, NOW), false);
    assert.equal(profile.locationHistory!.length, 1);
    assert.equal(applyNewerAdLocation(profile, bursaAd("dolj", 200, "Craiova"), cityOf, NOW), false);
    assert.equal(profile.location, "Iasi");
  });

  it("keeps a more exact city from the same county", () => {
    const profile = archived(bursaAd("sibiu", 100, "Medias"));
    assert.equal(applyNewerAdLocation(profile, bursaAd("sibiu", 200, "Sibiu"), cityOf, NOW), false);
    assert.equal(profile.location, "Medias");
  });

  it("does not count Ilfov to Bucharest as a move, since both are stored as Bucuresti", () => {
    const profile = archived(bursaAd("ilfov", 100, "Bucuresti"));
    assert.equal(applyNewerAdLocation(profile, bursaAd("bucuresti", 200, "Bucuresti, Sector 2"), cityOf, NOW), false);
  });

  it("does not let a Bursa ad of unknown age move a Publi24 profile, only a later one", () => {
    const profile = archived(publi24Ad("Onesti, Bacau"));
    assert.equal(applyNewerAdLocation(profile, bursaAd("iasi", 100, "Iasi"), cityOf, NOW), false);
    assert.equal(applyNewerAdLocation(profile, bursaAd("bacau", 150, "Bacau"), cityOf, NOW), false);
    assert.equal(profile.location, "Onesti, Bacau");
    assert.equal(applyNewerAdLocation(profile, bursaAd("iasi", 200, "Iasi"), cityOf, NOW), true);
  });

  it("follows the current Publi24 ad, and older Bursa ads do not undo it", () => {
    const profile = archived(bursaAd("iasi", 100, "Iasi"));
    assert.equal(applyNewerAdLocation(profile, publi24Ad("Pitesti, Arges"), cityOf, NOW), true);
    assert.equal(applyNewerAdLocation(profile, bursaAd("iasi", 100, "Iasi"), cityOf, NOW), false);
    assert.equal(profile.location, "Pitesti, Arges");
    assert.equal(applyNewerAdLocation(profile, publi24Ad("Pitesti, Arges"), cityOf, NOW), false);
  });

  it("ignores ads without a location, without a photo number, or from other sites", () => {
    const profile = archived(bursaAd("iasi", 100, "Iasi"));
    for (const ad of [
      bursaAd("brasov", 200, "România"),
      { ...bursaAd("brasov", 200, "Brasov"), image: "https://bursaplacerilor.com/assets/img/no-photo.webp" },
      { location: "Brasov", link: "https://nimfomane.com/forum/topic/1" },
    ]) {
      assert.equal(applyNewerAdLocation(profile, ad, cityOf, NOW), false);
    }
    assert.equal(profile.location, "Iasi");
  });
});

describe("completesLocation", () => {
  it("fills an unknown location or a Bucharest sector, but never changes city", () => {
    assert.equal(completesLocation("România", "Iasi"), true);
    assert.equal(completesLocation("Bucuresti", "Bucuresti, Sector 3"), true);
    assert.equal(completesLocation("Iasi", "Bucuresti, Sector 3"), false);
    assert.equal(completesLocation("Iasi", undefined), false);
  });
});

it("bursaAdNumber reads only Bursa upload URLs", () => {
  assert.equal(bursaAdNumber("https://bursaplacerilor.com/uploads/iasi/escorte/59133_0.webp"), 59133);
  assert.equal(bursaAdNumber("https://s3.publi24.ro/uploads/a/b/59133_0.webp"), 0);
});
