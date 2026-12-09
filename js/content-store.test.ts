import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const store = require("./content-store.js") as {
  STORAGE_KEY: string;
  isSafeUrl: (url: string) => boolean;
  sanitizePayload: (raw: unknown) => {
    version: number;
    updatedAt: string;
    dirty: boolean;
    items: Record<string, { type: string; text?: string; src?: string; href?: string; alt?: string }>;
  };
  mergeOverrides: (local: unknown, remote: unknown) => {
    version: number;
    updatedAt: string;
    dirty: boolean;
    items: Record<string, { type: string; text?: string; src?: string; href?: string; alt?: string }>;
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
});
