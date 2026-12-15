import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  handleCmsRequest,
  normalizeHtmlFileName,
  rewriteHtmlDocumentMetadata,
  D1Database,
  D1PreparedStatement,
  D1Result,
} from "./[[path]].js";
import worker from "../../src/worker.js";

class InMemoryD1 implements D1Database {
  adminConfig: { id: number; password_hash: string; token_secret: string; updated_at: string } | null = null;
  siteOverrides = new Map<string, { edit_key: string; item_type: string; payload_json: string; updated_at: string }>();
  siteMeta = new Map<string, string>();
  mediaAssets = new Map<string, { id: string; mime: string; size_bytes: number; data_base64: string; created_at: string }>();

  prepare(query: string): D1PreparedStatement {
    let params: unknown[] = [];
    const execute = async <T = Record<string, unknown>>(): Promise<D1Result<T>> => {
      const q = query.trim();
      if (q.startsWith("CREATE TABLE")) {
        return { success: true, results: [] };
      }
      if (q.startsWith("SELECT id, password_hash, token_secret, updated_at FROM admin_config")) {
        return { success: true, results: (this.adminConfig ? [this.adminConfig] : []) as unknown as T[] };
      }
      if (q.startsWith("INSERT OR IGNORE INTO admin_config")) {
        if (!this.adminConfig) {
          this.adminConfig = {
            id: 1,
            password_hash: String(params[0]),
            token_secret: String(params[1]),
            updated_at: String(params[2]),
          };
        }
        return { success: true };
      }
      if (q.startsWith("INSERT INTO admin_config")) {
        this.adminConfig = {
          id: 1,
          password_hash: String(params[0]),
          token_secret: String(params[1]),
          updated_at: String(params[2]),
        };
        return { success: true };
      }
      if (q.startsWith("UPDATE admin_config SET password_hash")) {
        if (this.adminConfig) {
          this.adminConfig.password_hash = String(params[0]);
          this.adminConfig.updated_at = String(params[1]);
        }
        return { success: true };
      }
      if (q.startsWith("SELECT value FROM site_meta")) {
        const val = this.siteMeta.get(String(params[0]));
        return { success: true, results: (val !== undefined ? [{ value: val }] : []) as unknown as T[] };
      }
      if (q.startsWith("INSERT INTO site_meta")) {
        this.siteMeta.set(String(params[0]), String(params[1]));
        return { success: true };
      }
      if (q.startsWith("SELECT edit_key, item_type, payload_json, updated_at FROM site_overrides")) {
        return { success: true, results: Array.from(this.siteOverrides.values()) as unknown as T[] };
      }
      if (q.startsWith("DELETE FROM site_overrides")) {
        this.siteOverrides.clear();
        return { success: true };
      }
      if (q.startsWith("INSERT INTO site_overrides")) {
        const editKey = String(params[0]);
        this.siteOverrides.set(editKey, {
          edit_key: editKey,
          item_type: String(params[1]),
          payload_json: String(params[2]),
          updated_at: String(params[3]),
        });
        return { success: true };
      }
      if (q.startsWith("INSERT INTO media_assets")) {
        const id = String(params[0]);
        this.mediaAssets.set(id, {
          id,
          mime: String(params[1]),
          size_bytes: Number(params[2]),
          data_base64: String(params[3]),
          created_at: String(params[4]),
        });
        return { success: true };
      }
      if (q.startsWith("SELECT id, mime, data_base64 FROM media_assets")) {
        const row = this.mediaAssets.get(String(params[0]));
        return { success: true, results: (row ? [row] : []) as unknown as T[] };
      }
      throw new Error(`Unhandled mock D1 query: ${q}`);
    };

    const stmt: D1PreparedStatement = {
      bind(...values: unknown[]) {
        params = values;
        return stmt;
      },
      async first<T = Record<string, unknown>>() {
        const res = await execute<T>();
        return res.results?.[0] ?? null;
      },
      async all<T = Record<string, unknown>>() {
        return execute<T>();
      },
      async run<T = Record<string, unknown>>() {
        return execute<T>();
      },
    };
    return stmt;
  }

  async batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const out: D1Result<T>[] = [];
    for (const st of statements) {
      out.push(await st.run<T>());
    }
    return out;
  }
}

describe("Cloudflare Pages D1 CMS handler", () => {
  it("returns 503 when DB binding is not attached", async () => {
    const res = await handleCmsRequest(new Request("https://example.com/api/cms?action=status"), {});
    assert.equal(res.status, 503);
    const json = (await res.json()) as { ok: boolean; d1Bound: boolean };
    assert.equal(json.ok, false);
    assert.equal(json.d1Bound, false);
  });

  it("handles first-run setup, PBKDF2 login, overrides sync, media upload, and password rotation", async () => {
    const db = new InMemoryD1();
    const env = { DB: db };

    // 1. Initial status
    const st1 = await (await handleCmsRequest(new Request("https://example.com/api/cms?action=status"), env)).json() as {
      ok: boolean;
      backend: string;
      hasPassword: boolean;
      authenticated: boolean;
    };
    assert.equal(st1.ok, true);
    assert.equal(st1.backend, "cloudflare-d1");
    assert.equal(st1.hasPassword, false);
    assert.equal(st1.authenticated, false);

    // 2. First-run setup
    const setupRes = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "rahasia123" }),
      }),
      env
    );
    assert.equal(setupRes.status, 200);
    const setupJson = (await setupRes.json()) as { ok: boolean; token: string };
    assert.equal(setupJson.ok, true);
    assert.ok(setupJson.token.includes("."));

    // Second setup attempt must fail
    const setupAgain = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "otherpassword" }),
      }),
      env
    );
    assert.equal(setupAgain.status, 409);

    // 3. Rejects invalid password, accepts valid password
    const badLogin = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "salah" }),
      }),
      env
    );
    assert.equal(badLogin.status, 401);

    const goodLogin = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "rahasia123" }),
      }),
      env
    );
    assert.equal(goodLogin.status, 200);
    const { token } = (await goodLogin.json()) as { token: string };

    // 4. Rejects unauthenticated save, saves sanitized overrides with valid Bearer token
    const unauthSave = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=content_save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: { "hero.title": { type: "text", text: "Hacker" } } }),
      }),
      env
    );
    assert.equal(unauthSave.status, 401);

    const authSave = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=content_save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: {
            "hero.title": { type: "text", text: "Pondok Pesantren Modern" },
            "hero.btn.daftar": { type: "link", href: "javascript:alert(1)", text: "Daftar" },
          },
          collections: {
            articles: [
              {
                id: "art-d1",
                title: "Haul Akbar",
                categoryKey: "category_ui",
                categoryLabel: "Berita",
                date: "10 Desember 2026",
                author: "Admin",
                image: "img/blog/blog_post_1.jpg",
                bodyHtml: "<p>Isi resmi</p><script>alert(1)</script>",
              },
            ],
            gallery: [
              {
                id: "gal-d1",
                titlePrefix: "Gedung",
                titleRest: "Asrama Baru",
                categoryKey: "category_mockups",
                mediaMode: "lightbox-image",
                image: "img/portfolio/1.jpg",
                href: "img/portfolio/1.jpg",
              },
            ],
            rapotHeading: "Pengisian rapot online:",
            rapotLinks: [
              { id: "rapot-puteri", unitName: "Nurul Muhibbin Puteri", linkText: "buka di sini.", href: "RapotNMPuteri.html" },
            ],
            rapotPages: {
              puteri: {
                unitLabel: "Nurul Muhibbin Puteri",
                classes: [{ id: "k1", name: "Kelas 1", links: [{ id: "r1", label: "1 A", href: "https://docs.google.com/spreadsheets/1" }] }],
              },
            },
            themeColors: {
              accentColor: "#12804a",
              lightTextColor: "#1c1917",
              darkTextColor: "not-a-color; } body { color: red",
            },
          },
        }),
      }),
      env
    );
    assert.equal(authSave.status, 200);

    const getRes = await (
      await handleCmsRequest(new Request("https://example.com/api/cms?action=content_get"), env)
    ).json() as {
      ok: boolean;
      data: {
        items: Record<string, { text?: string }>;
        collections: {
          articles: Array<{ id: string; title: string; bodyHtml: string }>;
          gallery: Array<{ id: string; titleRest: string }>;
          rapotHeading: string;
          rapotLinks: Array<{ id: string; linkText: string }>;
          rapotPages: { puteri?: { classes: Array<{ name: string }> } };
          themeColors: Record<string, string>;
        };
      };
    };
    assert.equal(getRes.ok, true);
    assert.equal(getRes.data.items["hero.title"].text, "Pondok Pesantren Modern");
    assert.equal(getRes.data.items["hero.btn.daftar"], undefined);
    assert.equal(getRes.data.collections.articles[0].title, "Haul Akbar");
    assert.equal(getRes.data.collections.articles[0].bodyHtml, "<p>Isi resmi</p>");
    assert.equal(getRes.data.collections.gallery[0].titleRest, "Asrama Baru");
    assert.equal(getRes.data.collections.rapotHeading, "Pengisian rapot online:");
    assert.equal(getRes.data.collections.rapotLinks[0].linkText, "buka di sini.");
    assert.equal(getRes.data.collections.rapotPages.puteri?.classes[0].name, "Kelas 1");
    assert.deepEqual(getRes.data.collections.themeColors, {
      accentColor: "#12804a",
      lightTextColor: "#1c1917",
    });

    // 5. Upload compressed image to D1 and retrieve via /api/media/:id
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
    const fd = new FormData();
    fd.append("image", new File([pngBytes], "logo.png", { type: "image/png" }));
    const upRes = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      }),
      env
    );
    assert.equal(upRes.status, 200);
    const upJson = (await upRes.json()) as { ok: boolean; url: string };
    assert.ok(upJson.url.startsWith("api/media/img_"));

    const mediaRes = await handleCmsRequest(new Request(`https://example.com/${upJson.url}`), env);
    assert.equal(mediaRes.status, 200);
    assert.equal(mediaRes.headers.get("Content-Type"), "image/png");
    assert.equal(mediaRes.headers.get("X-Content-Type-Options"), "nosniff");
    const returnedBytes = new Uint8Array(await mediaRes.arrayBuffer());
    assert.deepEqual(Array.from(returnedBytes), Array.from(pngBytes));

    // 6. Change password works and invalidates old password
    const chgRes = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=change_password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword: "rahasia123", newPassword: "baru456" }),
      }),
      env
    );
    assert.equal(chgRes.status, 200);

    const oldLogin = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "rahasia123" }),
      }),
      env
    );
    assert.equal(oldLogin.status, 401);

    const newLogin = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "baru456" }),
      }),
      env
    );
    assert.equal(newLogin.status, 200);
  });

  it("persists cross-page admin sessions via HttpOnly Partitioned cookies with CSRF checks and logout", async () => {
    const db = new InMemoryD1();
    const env = { DB: db };

    const setupRes = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "rahasia123" }),
      }),
      env
    );
    assert.equal(setupRes.status, 200);
    const setCookie = setupRes.headers.get("Set-Cookie") || "";
    assert.ok(setCookie.includes("psbnmb_admin_session="));
    assert.ok(setCookie.includes("HttpOnly"));
    assert.ok(setCookie.includes("Secure"));
    assert.ok(setCookie.includes("SameSite=None"));
    assert.ok(setCookie.includes("Partitioned"));

    const cookiePair = setCookie.split(";")[0];

    // Cross-page navigation check: GET status with HttpOnly cookie returns authenticated: true
    const statusRes = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=status", {
        headers: { Cookie: cookiePair },
      }),
      env
    );
    const statusJson = (await statusRes.json()) as { authenticated: boolean };
    assert.equal(statusJson.authenticated, true);

    // Cross-site POST with cookie but without X-Requested-With or matching Origin is blocked (403)
    const csrfBlocked = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=content_save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Host: "example.com",
          Origin: "https://evil.example.org",
          Cookie: cookiePair,
        },
        body: JSON.stringify({ items: { "hero.title": { type: "text", text: "Evil" } } }),
      }),
      env
    );
    assert.equal(csrfBlocked.status, 403);

    // Same-origin POST with cookie + X-Requested-With succeeds without Bearer token
    const cookieSave = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=content_save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
          Cookie: cookiePair,
        },
        body: JSON.stringify({ items: { "hero.title": { type: "text", text: "Sah" } } }),
      }),
      env
    );
    assert.equal(cookieSave.status, 200);

    // Logout clears the session cookie
    const logoutRes = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=logout", {
        method: "POST",
        headers: { "X-Requested-With": "XMLHttpRequest", Cookie: cookiePair },
      }),
      env
    );
    assert.equal(logoutRes.status, 200);
    const clearedCookie = logoutRes.headers.get("Set-Cookie") || "";
    assert.ok(clearedCookie.includes("Max-Age=0"));
  });
});

describe("Cloudflare Worker entrypoint (src/worker.ts)", () => {
  it("routes /api/* requests to CMS D1 handler", async () => {
    const db = new InMemoryD1();
    const res = await worker.fetch(new Request("https://example.com/api/cms?action=status"), { DB: db });
    assert.equal(res.status, 200);
    const json = (await res.json()) as { ok: boolean; backend: string };
    assert.equal(json.ok, true);
    assert.equal(json.backend, "cloudflare-d1");
  });

  it("returns 503 on /api/* when DB binding is missing", async () => {
    const res = await worker.fetch(new Request("https://example.com/api/cms?action=status"), {});
    assert.equal(res.status, 503);
  });

  it("delegates non-API requests to env.ASSETS", async () => {
    let fetchedUrl = "";
    const res = await worker.fetch(new Request("https://example.com/index.html"), {
      ASSETS: {
        async fetch(req: Request) {
          fetchedUrl = req.url;
          return new Response("<h1>PSB NMB 232</h1>", {
            status: 200,
            headers: { "Content-Type": "text/html" },
          });
        },
      },
    });
    assert.equal(fetchedUrl, "https://example.com/index.html");
    assert.equal(res.status, 200);
    assert.equal(await res.text(), "<h1>PSB NMB 232</h1>");
  });

  it("returns 404 for non-API requests when env.ASSETS is unavailable", async () => {
    const res = await worker.fetch(new Request("https://example.com/"), {});
    assert.equal(res.status, 404);
  });

  it("serves renamed and custom .html pages from D1 with rewritten metadata and blocks traversal", async () => {
    assert.equal(normalizeHtmlFileName("info-anbk"), "info-anbk.html");
    assert.equal(normalizeHtmlFileName("../hack.html"), "");

    const db = new InMemoryD1();
    const env = { DB: db };
    const setupRes = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "rahasia123" }),
      }),
      env
    );
    const { token } = (await setupRes.json()) as { token: string };

    const saveRes = await handleCmsRequest(
      new Request("https://example.com/api/cms?action=content_save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          collections: {
            htmlPages: [
              {
                id: "page-blog-1",
                sourceFile: "blog-post-1.html",
                fileName: "info-anbk.html",
                title: "Info ANBK Terbaru",
                description: "Jadwal ANBK Santri",
                htmlLang: "id",
              },
              {
                id: "page-custom-99999",
                sourceFile: "artikel.html",
                fileName: "profil-kilat.html",
                group: "kustom",
                title: "Profil Kilat NMB",
                customHeading: "Profil Kilat Pesantren",
                customBodyHtml: "<p>Resmi</p><script>alert(1)</script>",
                htmlLang: "id",
              },
            ],
          },
        }),
      }),
      env
    );
    assert.equal(saveRes.status, 200);

    const mockAssets = {
      async fetch(req: Request) {
        const u = new URL(req.url);
        if (u.pathname === "/blog-post-1.html") {
          return new Response('<html lang="en"><head><title>PSB NMB 232</title><meta name="description" content="Lama" /></head><body><h1>ANBK</h1></body></html>', {
            status: 200,
            headers: { "Content-Type": "text/html" },
          });
        }
        if (u.pathname === "/artikel.html") {
          return new Response('<html lang="en"><head><title>PSB NMB 232</title></head><body><h2 class="entry-title">Old</h2><div class="Teks_Sejarah"><p>Old</p></div></body></html>', {
            status: 200,
            headers: { "Content-Type": "text/html" },
          });
        }
        return new Response("Not Found", { status: 404 });
      },
    };

    // Renamed built-in page serves 200 from template with rewritten <title>, <meta>, <html lang>
    const renamedRes = await worker.fetch(new Request("https://example.com/info-anbk.html"), {
      DB: db,
      ASSETS: mockAssets,
    });
    assert.equal(renamedRes.status, 200);
    const renamedHtml = await renamedRes.text();
    assert.ok(renamedHtml.includes("<title>Info ANBK Terbaru</title>"));
    assert.ok(renamedHtml.includes('lang="id"'));
    assert.ok(renamedHtml.includes('content="Jadwal ANBK Santri"'));

    // Custom page clones artikel.html and sanitizes custom body HTML
    const customRes = await worker.fetch(new Request("https://example.com/profil-kilat.html"), {
      DB: db,
      ASSETS: mockAssets,
    });
    assert.equal(customRes.status, 200);
    const customHtml = await customRes.text();
    assert.ok(customHtml.includes("Profil Kilat Pesantren"));
    assert.ok(customHtml.includes("<p>Resmi</p>"));
    assert.ok(!customHtml.includes("<script>alert(1)</script>"));

    // Traversal / unknown HTML path stays 404
    const badRes = await worker.fetch(new Request("https://example.com/tidak-ada.html"), {
      DB: db,
      ASSETS: mockAssets,
    });
    assert.equal(badRes.status, 404);

    // Direct helper escapes XSS in title
    const escaped = rewriteHtmlDocumentMetadata("<head><title>Old</title></head>", {
      id: "page-1",
      sourceFile: "blog-post-1.html",
      fileName: "a.html",
      group: "artikel",
      deleted: false,
      label: "A",
      title: 'Judul <script>xss</script>',
      description: "",
      keywords: "",
      author: "",
      favicon: "",
      htmlLang: "id",
      ogTitle: "",
      ogDescription: "",
      ogImage: "",
      customHeading: "",
      customBodyHtml: "",
    });
    assert.ok(!escaped.includes("<script>"));
  });
});
