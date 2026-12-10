import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const SiteFeatures = require("./site-features.js");

test("theme helpers normalize and toggle between dark and light", () => {
  assert.equal(SiteFeatures.normalizeTheme(undefined), "dark");
  assert.equal(SiteFeatures.normalizeTheme("light"), "light");
  assert.equal(SiteFeatures.normalizeTheme("dark"), "dark");
  assert.equal(SiteFeatures.resolveNextTheme("dark"), "light");
  assert.equal(SiteFeatures.resolveNextTheme("light"), "dark");
});

test("search normalization handles curly apostrophes and multi-word tokens", () => {
  assert.equal(SiteFeatures.matchesSearchText("Kifayatul Mubtadi’in\nQaul Mufiid", "mubtadi'in"), true);
  assert.equal(SiteFeatures.matchesSearchText("Kelas 1 Tauhid Tijaanud Duraari", "kelas 1 duraari"), true);
  assert.equal(SiteFeatures.matchesSearchText("Sapinatun Najah Fiqhul Ibadah", "taqrib"), false);
});

test("evaluateArticleMatch combines category filter and search query", () => {
  const article = {
    classes: ["item", "post-1", "category_all", "category_design"],
    title: "Hari Santri 2024: Menyambung Juang Merengkuh Masa Depan",
    category: "Kegiatan",
    date: "22 Oktober 2024",
  };

  assert.equal(SiteFeatures.evaluateArticleMatch(article, ".category_all", ""), true);
  assert.equal(SiteFeatures.evaluateArticleMatch(article, ".category_design", "santri 2024"), true);
  assert.equal(SiteFeatures.evaluateArticleMatch(article, ".category_ui", "santri"), false);
  assert.equal(SiteFeatures.evaluateArticleMatch(article, ".category_all", "oktober"), true);
  assert.equal(SiteFeatures.evaluateArticleMatch(article, ".category_all", "tidak ada"), false);
});

test("evaluateSejarahSectionMatch filters kitab items and detects matches in other categories", () => {
  const kitabSection = {
    category: "Sejarah03",
    heading: "Kelas 1",
    items: [
      { id: "k1-tauhid", groupHeading: "Kelas 1", text: "Tauhid Kifayatul Mubtadi’in Tijaanud Duraari" },
      { id: "k1-fiqh", groupHeading: "Kelas 1", text: "Fiqh Fiqhul Ibadah Sapinatun Najah" },
    ],
  };

  const allRes = SiteFeatures.evaluateSejarahSectionMatch(kitabSection, "all", "Sapinatun Najah");
  assert.equal(allRes.visible, true);
  assert.deepEqual(allRes.matchedItemIds, ["k1-fiqh"]);

  const wrongTabRes = SiteFeatures.evaluateSejarahSectionMatch(kitabSection, "Sejarah01", "Sapinatun Najah");
  assert.equal(wrongTabRes.visible, false);
  assert.equal(wrongTabRes.matchesQuery, true);

  const kelasHeaderRes = SiteFeatures.evaluateSejarahSectionMatch(kitabSection, "Sejarah03", "Kelas 1");
  assert.equal(kelasHeaderRes.visible, true);
  assert.deepEqual(kelasHeaderRes.matchedItemIds, ["k1-tauhid", "k1-fiqh"]);
});

test("resolveSectionDirection detects forward, backward, and same-section navigation", () => {
  assert.equal(SiteFeatures.normalizeSectionId("#resume/detail"), "resume");
  assert.equal(SiteFeatures.resolveSectionDirection("about-me", "resume"), "forward");
  assert.equal(SiteFeatures.resolveSectionDirection("about-me", "contact"), "forward");
  assert.equal(SiteFeatures.resolveSectionDirection("contact", "about-me"), "backward");
  assert.equal(SiteFeatures.resolveSectionDirection("blog", "portfolio"), "backward");
  assert.equal(SiteFeatures.resolveSectionDirection("resume", "resume"), "none");
  assert.equal(SiteFeatures.resolveSectionDirection("resume", ""), "none");
});

test("resolveSectionTransitionClasses returns directional smooth classes and reduced-motion fallback", () => {
  const fwd = SiteFeatures.resolveSectionTransitionClasses("about-me", "portfolio");
  assert.equal(fwd.active, true);
  assert.equal(fwd.direction, "forward");
  assert.equal(fwd.durationMs, 320);
  assert.match(fwd.inClass, /animated-section-smoothNextIn/);
  assert.match(fwd.inClass, /animated-section-ontop/);
  assert.match(fwd.outClass, /animated-section-smoothNextOut/);

  const bwd = SiteFeatures.resolveSectionTransitionClasses("contact", "about-me");
  assert.equal(bwd.active, true);
  assert.equal(bwd.direction, "backward");
  assert.match(bwd.inClass, /animated-section-smoothPrevIn/);
  assert.match(bwd.outClass, /animated-section-smoothPrevOut/);

  const same = SiteFeatures.resolveSectionTransitionClasses("blog", "blog");
  assert.equal(same.active, false);
  assert.equal(same.durationMs, 0);

  const reduced = SiteFeatures.resolveSectionTransitionClasses("about-me", "resume", { reducedMotion: true });
  assert.equal(reduced.active, true);
  assert.equal(reduced.durationMs, 140);
  assert.match(reduced.inClass, /animated-section-smoothFadeIn/);
  assert.match(reduced.outClass, /animated-section-smoothFadeOut/);
});
