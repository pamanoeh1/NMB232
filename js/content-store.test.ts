import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const store = require("./content-store.js") as {
  STORAGE_KEY: string;
  isSafeUrl: (url: string) => boolean;
  sanitizeSafeHtml: (html: string) => string;
  normalizeHexColor: (val: string) => string;
  normalizeHtmlFileName: (raw: unknown) => string;
  sanitizeThemeColors: (raw: unknown) => Record<string, string>;
  hasThemeColorsData: (colors: unknown) => boolean;
  buildThemeColorCss: (colors: unknown) => string;
  resolveLogicalSourceFile: (fileName: string, payload: unknown) => string;
  buildHtmlAliasMaps: (payload: unknown) => {
    sourceToCurrent: Record<string, { id: string; fileName: string; sourceFile: string }>;
    currentToPage: Record<string, { id: string; fileName: string; sourceFile: string }>;
  };
  sanitizePayload: (raw: unknown) => {
    version: number;
    updatedAt: string;
    dirty: boolean;
    items: Record<string, { type: string; text?: string; src?: string; href?: string; alt?: string }>;
    collections: {
      articles: Array<{ id: string; title: string; bodyHtml: string; href: string; image: string }>;
      gallery: Array<{ id: string; titlePrefix: string; titleRest: string; href: string; image: string }>;
      rapotHeading: string;
      rapotLinks: Array<{ id: string; unitName: string; linkText: string; href: string }>;
      rapotPages: { puteri?: { unitLabel: string; classes: Array<{ name: string; links: Array<{ label: string; href: string }> }> } };
      themeColors: Record<string, string>;
      htmlPages: Array<{
        id: string;
        sourceFile: string;
        fileName: string;
        title: string;
        customBodyHtml: string;
      }>;
    };
  };
  mergeOverrides: (local: unknown, remote: unknown) => {
    version: number;
    updatedAt: string;
    dirty: boolean;
    items: Record<string, { type: string; text?: string; src?: string; href?: string; alt?: string }>;
    collections: {
      articles: Array<{ id: string; title: string; bodyHtml: string; href: string; image: string }>;
      gallery: Array<{ id: string; titlePrefix: string; titleRest: string; href: string; image: string }>;
      rapotHeading: string;
      rapotLinks: Array<{ id: string; unitName: string; linkText: string; href: string }>;
    };
  };
  getEffectiveRapotPage: (payload: unknown, unitKey: string) => {
    title: string;
    unitLabel: string;
    classes: Array<{ name: string; links: Array<{ label: string; href: string }> }>;
  };
  extractBackgroundUrl: (bg: string) => string;
  formatBackgroundUrl: (url: string) => string;
  loadFromStorage: (s: { getItem: (k: string) => string | null }) => {
    items: Record<string, unknown>;
  };
  saveToStorage: (s: { setItem: (k: string, v: string) => void }, p: unknown) => boolean;
};

describe("PsbContentStore", () => {
  it("blocks dangerous URLs while allowing relative, https, mailto, and hash links", () => {
    assert.equal(store.isSafeUrl("javascript:alert(1)"), false);
    assert.equal(store.isSafeUrl("DATA:text/html,<script>"), false);
    assert.equal(store.isSafeUrl("vbscript:msgbox"), false);
    assert.equal(store.isSafeUrl("https://example.com/test"), true);
    assert.equal(store.isSafeUrl("img/main_photo_1.jpg"), true);
    assert.equal(store.isSafeUrl("mailto:ppsnurulmuhibbin01@gmail.com"), true);
    assert.equal(store.isSafeUrl("#contact"), true);
  });

  it("sanitizes invalid keys and unsafe URLs out of payload", () => {
    const clean = store.sanitizePayload({
      updatedAt: "2026-01-01T00:00:00Z",
      dirty: true,
      items: {
        "hero.title": { type: "text", text: "Pondok Baru" },
        "hero.cta": { type: "link", href: "javascript:evil()", text: "Klik" },
        "bad key with spaces": { type: "text", text: "ignored" },
        "hero.photo": { type: "image", src: "uploads/test.jpg", alt: "Foto" },
      },
    });
    assert.equal(clean.items["hero.title"].text, "Pondok Baru");
    assert.equal(clean.items["hero.cta"], undefined);
    assert.equal(clean.items["bad key with spaces"], undefined);
    assert.equal(clean.items["hero.photo"].src, "uploads/test.jpg");
  });

  it("strips dangerous script tags and javascript hrefs while preserving safe article formatting HTML", () => {
    const sanitized = store.sanitizeSafeHtml(
      '<p>Isi <strong>Penting</strong></p><script>alert(1)</script><a href="javascript:evil()" onclick="steal()">Bad</a><a href="https://example.com">Good</a><ul><li>Item 1</li></ul>'
    );
    assert.ok(sanitized.includes("<p>Isi <strong>Penting</strong></p>"));
    assert.ok(!sanitized.includes("<script"));
    assert.ok(!sanitized.includes("javascript:evil"));
    assert.ok(!sanitized.includes("onclick"));
    assert.ok(sanitized.includes('<a href="https://example.com" target="_blank" rel="noopener noreferrer">Good</a>'));
    assert.ok(sanitized.includes("<ul><li>Item 1</li></ul>"));
  });

  it("sanitizes collections (articles, gallery, rapotLinks, rapotPages) and detects dirty collections in mergeOverrides", () => {
    const merged = store.mergeOverrides(
      {
        updatedAt: "2026-02-01T00:00:00Z",
        dirty: true,
        items: {},
        collections: {
          articles: [
            {
              id: "art-1",
              title: "Pengumuman Santri",
              image: "img/blog/blog_post_1.jpg",
              href: "javascript:evil()",
              bodyHtml: "<p>Resmi</p><script>evil()</script>",
            },
          ],
          gallery: [
            {
              id: "gal-1",
              titlePrefix: "Bangunan",
              titleRest: "Masjid Baru",
              image: "img/portfolio/1.jpg",
              href: "img/portfolio/1.jpg",
            },
          ],
          rapotHeading: "Pengisian rapot resmi:",
          rapotLinks: [
            { id: "rapot-cabang", unitName: "Cabang Balangan", linkText: "di sini.", href: "https://docs.google.com/spreadsheets/1" },
          ],
          rapotPages: {
            puteri: {
              unitLabel: "Nurul Muhibbin Puteri",
              classes: [
                {
                  id: "kelas1",
                  name: "Kelas 1",
                  links: [
                    { id: "p-1a", label: "1 A", href: "https://docs.google.com/spreadsheets/a" },
                    { id: "bad", label: "XSS", href: "javascript:alert(1)" },
                  ],
                },
              ],
            },
          },
        },
      },
      {
        updatedAt: "2026-05-01T00:00:00Z",
        dirty: false,
        items: { "hero.title": { type: "text", text: "Server Baru" } },
      }
    );

    assert.equal(merged.dirty, true);
    assert.equal(merged.collections.articles.length, 1);
    assert.equal(merged.collections.articles[0].href, "");
    assert.equal(merged.collections.articles[0].bodyHtml, "<p>Resmi</p>");
    assert.equal(merged.collections.gallery[0].titleRest, "Masjid Baru");
    assert.equal(merged.collections.rapotLinks[0].unitName, "Cabang Balangan");
    const rapotPuteri = store.getEffectiveRapotPage(merged, "puteri");
    assert.equal(rapotPuteri.classes.length, 1);
    assert.equal(rapotPuteri.classes[0].links.length, 1);
  });

  it("prefers dirty local edits over older/newer remote data until synced", () => {
    const merged = store.mergeOverrides(
      {
        updatedAt: "2026-01-01T00:00:00Z",
        dirty: true,
        items: { "hero.title": { type: "text", text: "Draft Lokal" } },
      },
      {
        updatedAt: "2026-05-01T00:00:00Z",
        dirty: false,
        items: { "hero.title": { type: "text", text: "Server Lama" } },
      }
    );
    assert.equal(merged.dirty, true);
    assert.equal(merged.items["hero.title"].text, "Draft Lokal");
  });

  it("picks newer remote overrides when local state is clean", () => {
    const merged = store.mergeOverrides(
      {
        updatedAt: "2026-01-01T00:00:00Z",
        dirty: false,
        items: { "hero.title": { type: "text", text: "Lokal Lama" } },
      },
      {
        updatedAt: "2026-05-01T00:00:00Z",
        dirty: false,
        items: { "hero.title": { type: "text", text: "Server Baru" } },
      }
    );
    assert.equal(merged.dirty, false);
    assert.equal(merged.items["hero.title"].text, "Server Baru");
  });

  it("roundtrips localStorage persistence safely", () => {
    const map = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    };
    const saved = store.saveToStorage(fakeStorage, {
      updatedAt: "2026-06-01T00:00:00Z",
      dirty: true,
      items: { "sidebar.phone": { type: "text", text: "+62 811 0000 1111" } },
    });
    assert.equal(saved, true);
    const loaded = store.loadFromStorage(fakeStorage);
    assert.deepEqual(loaded.items, {
      "sidebar.phone": { type: "text", text: "+62 811 0000 1111" },
    });
  });

  it("extracts and formats CSS background-image urls", () => {
    assert.equal(store.extractBackgroundUrl('url("img/main_photo_1.jpg")'), "img/main_photo_1.jpg");
    assert.equal(store.extractBackgroundUrl("url(img/main_bg_3.jpg)"), "img/main_bg_3.jpg");
    assert.equal(store.formatBackgroundUrl("uploads/a.png"), 'url("uploads/a.png")');
  });

  it("sanitizes hex themeColors, rejects CSS injection, and generates safe scoped CSS", () => {
    assert.equal(store.normalizeHexColor("#ABC"), "#aabbcc");
    assert.equal(store.normalizeHexColor("#1B5E20"), "#1b5e20");
    assert.equal(store.normalizeHexColor("red; } body { display:none"), "");
    assert.equal(store.normalizeHexColor("javascript:alert(1)"), "");

    const clean = store.sanitizeThemeColors({
      accentColor: "#0A7E4B",
      lightTextColor: "#1F2937",
      darkTextColor: "#F3F4F6; } #psb-admin-backdrop { display:none }",
      unknownKey: "#ffffff",
    });
    assert.deepEqual(clean, {
      accentColor: "#0a7e4b",
      lightTextColor: "#1f2937",
    });
    assert.equal(store.hasThemeColorsData(clean), true);
    assert.equal(store.hasThemeColorsData({}), false);

    const css = store.buildThemeColorCss(clean);
    assert.ok(css.includes("#0a7e4b"));
    assert.ok(css.includes("html.theme-light .single-page-content .post-content p"));
    assert.ok(!css.includes("#psb-admin-backdrop"));

    const payload = store.sanitizePayload({
      collections: { themeColors: { lightTextColor: "#112233", accentColor: "bad" } },
    });
    assert.deepEqual(payload.collections.themeColors, { lightTextColor: "#112233" });
  });

  it("normalizes .html filenames, locks index.html, deduplicates, and resolves renamed aliases", () => {
    assert.equal(store.normalizeHtmlFileName("info-anbk"), "info-anbk.html");
    assert.equal(store.normalizeHtmlFileName("Rapot_Putera.html"), "Rapot_Putera.html");
    assert.equal(store.normalizeHtmlFileName("../etc/passwd"), "");
    assert.equal(store.normalizeHtmlFileName("folder/page.html"), "");
    assert.equal(store.normalizeHtmlFileName("javascript:alert(1)"), "");
    assert.equal(store.normalizeHtmlFileName("file spasi.html"), "");

    const payload = store.sanitizePayload({
      collections: {
        htmlPages: [
          {
            id: "page-index",
            sourceFile: "index.html",
            fileName: "beranda-baru.html",
            title: "Beranda Resmi NMB",
            favicon: "javascript:alert(1)",
          },
          {
            id: "page-blog-1",
            sourceFile: "blog-post-1.html",
            fileName: "info-anbk",
            title: "Info ANBK Santri",
            description: "Persiapan ANBK MTs Nurul Muhibbin",
          },
          {
            id: "page-dup",
            sourceFile: "blog-post-2.html",
            fileName: "info-anbk.html",
            title: "Duplikat Harus Dibuang",
          },
          {
            id: "page-custom-1",
            sourceFile: "artikel.html",
            fileName: "profil-kilat.html",
            group: "kustom",
            customHeading: "Profil Kilat",
            customBodyHtml: "<p>Resmi</p><script>evil()</script>",
          },
        ],
      },
    });

    assert.equal(payload.collections.htmlPages.length, 3);
    assert.equal(payload.collections.htmlPages[0].fileName, "index.html");
    assert.equal(payload.collections.htmlPages[1].fileName, "info-anbk.html");
    assert.equal(payload.collections.htmlPages[2].customBodyHtml, "<p>Resmi</p>");

    const maps = store.buildHtmlAliasMaps(payload);
    assert.equal(maps.sourceToCurrent["blog-post-1.html"].fileName, "info-anbk.html");
    assert.equal(maps.currentToPage["info-anbk.html"].sourceFile, "blog-post-1.html");
    assert.equal(store.resolveLogicalSourceFile("info-anbk.html", payload), "blog-post-1.html");
    assert.equal(store.resolveLogicalSourceFile("profil-kilat.html", payload), "artikel.html");
  });
});
