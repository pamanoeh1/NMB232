// Minimal Cloudflare D1 & Pages Functions types so TypeScript checks strictly without extra npm dependencies
export interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
  meta?: Record<string, unknown>;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

export interface CloudflareEnv {
  DB?: D1Database;
  ADMIN_PASSCODE?: string;
}

export interface ContentOverrideItem {
  type: "text" | "image" | "link";
  label?: string;
  text?: string;
  src?: string;
  href?: string;
  alt?: string;
}

export interface ArticleRecord {
  id: string;
  sourceFile: string;
  deleted: boolean;
  title: string;
  categoryKey: string;
  categoryLabel: string;
  date: string;
  author: string;
  image: string;
  alt: string;
  href: string;
  bodyHtml: string;
  tags: string[];
}

export interface GalleryRecord {
  id: string;
  deleted: boolean;
  titlePrefix: string;
  titleRest: string;
  categoryKey: string;
  categoryLabel: string;
  mediaMode: "lightbox-image" | "lightbox-iframe" | "ajax" | "link";
  image: string;
  alt: string;
  href: string;
  popupTitle: string;
}

export interface RapotLinkRecord {
  id: string;
  deleted: boolean;
  unitName: string;
  linkText: string;
  href: string;
}

export interface RapotPageClassLink {
  id: string;
  label: string;
  href: string;
}

export interface RapotPageClass {
  id: string;
  name: string;
  links: RapotPageClassLink[];
}

export interface RapotPageRecord {
  title: string;
  unitLabel: string;
  yearLabel: string;
  date: string;
  author: string;
  authorHref: string;
  bannerImg: string;
  category: string;
  classes: RapotPageClass[];
}

export interface ThemeColorsConfig {
  accentColor?: string;
  darkBgColor?: string;
  darkCardColor?: string;
  darkHeadingColor?: string;
  darkTextColor?: string;
  darkLinkColor?: string;
  lightBgColor?: string;
  lightCardColor?: string;
  lightHeadingColor?: string;
  lightTextColor?: string;
  lightLinkColor?: string;
}

export interface HtmlPageRecord {
  id: string;
  sourceFile: string;
  fileName: string;
  group: string;
  deleted: boolean;
  label: string;
  title: string;
  description: string;
  keywords: string;
  author: string;
  favicon: string;
  htmlLang: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  customHeading: string;
  customBodyHtml: string;
}

export interface ContentCollections {
  articles: ArticleRecord[];
  gallery: GalleryRecord[];
  rapotHeading: string;
  rapotLinks: RapotLinkRecord[];
  rapotPages: {
    puteri?: RapotPageRecord;
    putera?: RapotPageRecord;
  };
  themeColors: ThemeColorsConfig;
  htmlPages: HtmlPageRecord[];
}

export interface ContentPayload {
  version: number;
  updatedAt: string;
  items: Record<string, ContentOverrideItem>;
  collections: ContentCollections;
}

interface AdminConfigRow {
  id: number;
  password_hash: string;
  token_secret: string;
  updated_at: string;
}

interface MediaAssetRow {
  id: string;
  mime: string;
  size_bytes: number;
  data_base64: string;
  created_at: string;
}

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 100000;
const MAX_D1_IMAGE_BYTES = 850 * 1024;
const ALLOWED_IMAGE_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

const SCHEMA_STATEMENTS = [
  "CREATE TABLE IF NOT EXISTS admin_config (id INTEGER PRIMARY KEY CHECK (id = 1), password_hash TEXT NOT NULL, token_secret TEXT NOT NULL, updated_at TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS site_overrides (edit_key TEXT PRIMARY KEY, item_type TEXT NOT NULL, payload_json TEXT NOT NULL, updated_at TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS site_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS media_assets (id TEXT PRIMARY KEY, mime TEXT NOT NULL, size_bytes INTEGER NOT NULL, data_base64 TEXT NOT NULL, created_at TEXT NOT NULL)",
];

const ADMIN_COOKIE_NAME = "psbnmb_admin_session";
const TOKEN_TTL_SEC = Math.floor(TOKEN_TTL_MS / 1000);

function buildSessionCookie(token: string, maxAgeSec = TOKEN_TTL_SEC): string {
  if (maxAgeSec <= 0) {
    return `${ADMIN_COOKIE_NAME}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`;
}

function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      headers.set(k, v);
    }
  }
  return new Response(JSON.stringify(data), {
    status,
    headers,
  });
}

function bytesToHex(bytes: Uint8Array): string {
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function randomBytes(length: number): Uint8Array {
  const buf = new Uint8Array(length);
  globalThis.crypto.getRandomValues(buf);
  return buf;
}

async function derivePbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const saltBuffer = new Uint8Array(salt).buffer;
  const bits = await globalThis.crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBuffer,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

export async function hashPasswordPbkdf2(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await derivePbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2:${PBKDF2_ITERATIONS}:${bytesToHex(salt)}:${bytesToHex(derived)}`;
}

export async function verifyPasswordPbkdf2(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(":");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 10000 || iterations > 500000) return false;
  const saltHex = parts[2];
  const expectedHex = parts[3];
  if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(expectedHex)) return false;
  const salt = hexToBytes(saltHex);
  const expected = hexToBytes(expectedHex);
  const derived = await derivePbkdf2(password, salt, iterations);
  return timingSafeEqual(derived, expected);
}

async function signHmac(payload: string, secret: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await globalThis.crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return toBase64Url(new Uint8Array(sig));
}

export async function createAdminToken(secret: string): Promise<string> {
  const exp = Date.now() + TOKEN_TTL_MS;
  const nonce = bytesToHex(randomBytes(8));
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify({ role: "admin", exp, nonce })));
  const sig = await signHmac(payload, secret);
  return `${payload}.${sig}`;
}

export async function verifyAdminToken(token: string, secret: string): Promise<boolean> {
  if (!token || !token.includes(".")) return false;
  const dotIdx = token.indexOf(".");
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload || !sig) return false;
  const expectedSig = await signHmac(payload, secret);
  const enc = new TextEncoder();
  if (!timingSafeEqual(enc.encode(sig), enc.encode(expectedSig))) {
    return false;
  }
  try {
    const jsonStr = new TextDecoder().decode(fromBase64Url(payload));
    const parsed = JSON.parse(jsonStr) as { role?: string; exp?: number };
    return parsed.role === "admin" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return false;
  if (/^(https?:\/\/|mailto:|tel:|#|\/|\.)/i.test(trimmed)) return true;
  return !trimmed.includes(":");
}

const VALID_ARTICLE_CATEGORIES: Record<string, string> = {
  category_ui: "Berita",
  category_design: "Kegiatan",
  category_ecommerce: "Catatan",
};

const VALID_GALLERY_CATEGORIES: Record<string, string> = {
  category_detailed: "Biografi",
  "category_vimeo-videos": "Kegiatan",
  category_mockups: "Bangunan",
  category_soundcloud: "SoundCloud",
  "category_youtube-videos": "YouTube Videos",
};

const VALID_GALLERY_MODES = new Set(["lightbox-image", "lightbox-iframe", "ajax", "link"]);

function escapeAttr(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeSafeHtml(html: string): string {
  if (typeof html !== "string") return "";
  let cleaned = html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<(object|embed|svg|form|meta|link)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|object|embed|svg|form|meta|link)[^>]*\/?>/gi, "");

  const allowed = new Set([
    "p", "br", "strong", "b", "em", "i", "u",
    "ul", "ol", "li", "h3", "h4", "blockquote", "a",
  ]);

  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (full, rawTag: string, rawAttrs: string) => {
    const tag = String(rawTag || "").toLowerCase();
    const isClose = full.charAt(1) === "/";
    if (!allowed.has(tag)) return "";
    if (isClose) {
      return tag === "br" ? "" : `</${tag}>`;
    }
    if (tag === "br") return "<br>";
    if (tag === "a") {
      const hrefMatch = String(rawAttrs || "").match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      let href = hrefMatch ? (hrefMatch[1] || hrefMatch[2] || hrefMatch[3] || "").trim() : "";
      if (!href || !isSafeUrl(href)) href = "#";
      return `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer">`;
    }
    return `<${tag}>`;
  });

  return cleaned.slice(0, 30000);
}

function sanitizeRapotPageRecord(raw: unknown): RapotPageRecord | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const entry = raw as Record<string, unknown>;
  let bannerImg = typeof entry.bannerImg === "string" ? entry.bannerImg.trim() : "";
  if (bannerImg && !isSafeUrl(bannerImg)) bannerImg = "";
  let authorHref = typeof entry.authorHref === "string" ? entry.authorHref.trim() : "";
  if (authorHref && !isSafeUrl(authorHref)) authorHref = "";

  const cleanClasses: RapotPageClass[] = [];
  if (Array.isArray(entry.classes)) {
    for (let i = 0; i < entry.classes.length && cleanClasses.length < 30; i++) {
      const cls = entry.classes[i] as Record<string, unknown> | null;
      if (!cls || typeof cls !== "object") continue;
      const cid =
        typeof cls.id === "string" && /^[a-zA-Z0-9_-]{1,60}$/.test(cls.id.trim())
          ? cls.id.trim()
          : `kelas_${i + 1}`;
      const cname = typeof cls.name === "string" ? cls.name.trim().slice(0, 80) : "";
      if (!cname) continue;
      const cleanLinks: RapotPageClassLink[] = [];
      if (Array.isArray(cls.links)) {
        for (let j = 0; j < cls.links.length && cleanLinks.length < 40; j++) {
          const lnk = cls.links[j] as Record<string, unknown> | null;
          if (!lnk || typeof lnk !== "object") continue;
          const lid =
            typeof lnk.id === "string" && /^[a-zA-Z0-9_-]{1,60}$/.test(lnk.id.trim())
              ? lnk.id.trim()
              : `${cid}_${j + 1}`;
          const label = typeof lnk.label === "string" ? lnk.label.trim().slice(0, 60) : "";
          const href = typeof lnk.href === "string" ? lnk.href.trim() : "";
          if (!label || (href && !isSafeUrl(href))) continue;
          cleanLinks.push({ id: lid, label, href: href.slice(0, 1000) });
        }
      }
      cleanClasses.push({ id: cid, name: cname, links: cleanLinks });
    }
  }

  return {
    title: typeof entry.title === "string" ? entry.title.trim().slice(0, 150) : "PENGISIAN NILAI RAPOT",
    unitLabel: typeof entry.unitLabel === "string" ? entry.unitLabel.trim().slice(0, 150) : "",
    yearLabel: typeof entry.yearLabel === "string" ? entry.yearLabel.trim().slice(0, 80) : "",
    date: typeof entry.date === "string" ? entry.date.trim().slice(0, 80) : "",
    author: typeof entry.author === "string" ? entry.author.trim().slice(0, 80) : "",
    authorHref: authorHref.slice(0, 1000),
    bannerImg: bannerImg.slice(0, 1000),
    category: typeof entry.category === "string" ? entry.category.trim().slice(0, 60) : "Kegiatan",
    classes: cleanClasses,
  };
}

const THEME_COLOR_KEYS: Array<keyof ThemeColorsConfig> = [
  "accentColor",
  "darkBgColor",
  "darkCardColor",
  "darkHeadingColor",
  "darkTextColor",
  "darkLinkColor",
  "lightBgColor",
  "lightCardColor",
  "lightHeadingColor",
  "lightTextColor",
  "lightLinkColor",
];

function normalizeHexColor(val: unknown): string {
  if (typeof val !== "string") return "";
  const trimmed = val.trim();
  const m3 = trimmed.match(/^#([0-9a-fA-F]{3})$/);
  if (m3) {
    const h = m3[1].toLowerCase();
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
  }
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return "";
}

function sanitizeThemeColors(raw: unknown): ThemeColorsConfig {
  const out: ThemeColorsConfig = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const src = raw as Record<string, unknown>;
  for (const key of THEME_COLOR_KEYS) {
    const clean = normalizeHexColor(src[key]);
    if (clean) out[key] = clean;
  }
  return out;
}

const VALID_PAGE_GROUPS = new Set(["utama", "rapot", "artikel", "galeri", "kustom"]);

export function normalizeHtmlFileName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.includes("/") || trimmed.includes("\\") || trimmed.includes("..")) return "";
  if (/[?#:\s]/.test(trimmed)) return "";
  if (!/^[a-zA-Z0-9_-]{1,80}(\.html)?$/i.test(trimmed)) return "";
  const base = trimmed.replace(/\.html$/i, "");
  if (!base || base.length > 80) return "";
  return `${base}.html`;
}

function sanitizeHtmlPageRecord(raw: unknown): HtmlPageRecord | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const entry = raw as Record<string, unknown>;
  const id = typeof entry.id === "string" ? entry.id.trim() : "";
  if (!/^[a-zA-Z0-9_-]{1,60}$/.test(id)) return null;
  const sourceFile = normalizeHtmlFileName(entry.sourceFile || "");
  let fileName = normalizeHtmlFileName(entry.fileName || sourceFile);
  if (!fileName) return null;
  if (sourceFile === "index.html") {
    fileName = "index.html";
  }
  let favicon = typeof entry.favicon === "string" ? entry.favicon.trim() : "";
  if (favicon && !isSafeUrl(favicon)) favicon = "";
  let ogImage = typeof entry.ogImage === "string" ? entry.ogImage.trim() : "";
  if (ogImage && !isSafeUrl(ogImage)) ogImage = "";
  const rawLang = typeof entry.htmlLang === "string" ? entry.htmlLang.trim() : "";
  const htmlLang = /^[a-zA-Z]{2,5}(?:-[a-zA-Z0-9]{2,8})?$/.test(rawLang) ? rawLang : "en";
  const groupRaw = typeof entry.group === "string" ? entry.group : "";
  const group = VALID_PAGE_GROUPS.has(groupRaw) ? groupRaw : sourceFile ? "utama" : "kustom";

  return {
    id,
    sourceFile,
    fileName,
    group,
    deleted: Boolean(entry.deleted),
    label: typeof entry.label === "string" ? entry.label.trim().slice(0, 120) : fileName,
    title: typeof entry.title === "string" ? entry.title.trim().slice(0, 180) : "",
    description: typeof entry.description === "string" ? entry.description.trim().slice(0, 400) : "",
    keywords: typeof entry.keywords === "string" ? entry.keywords.trim().slice(0, 300) : "",
    author: typeof entry.author === "string" ? entry.author.trim().slice(0, 150) : "",
    favicon: favicon.slice(0, 1000),
    htmlLang,
    ogTitle: typeof entry.ogTitle === "string" ? entry.ogTitle.trim().slice(0, 180) : "",
    ogDescription: typeof entry.ogDescription === "string" ? entry.ogDescription.trim().slice(0, 400) : "",
    ogImage: ogImage.slice(0, 1000),
    customHeading: typeof entry.customHeading === "string" ? entry.customHeading.trim().slice(0, 200) : "",
    customBodyHtml: typeof entry.customBodyHtml === "string" ? sanitizeSafeHtml(entry.customBodyHtml) : "",
  };
}

export function rewriteHtmlDocumentMetadata(html: string, page: HtmlPageRecord | null | undefined): string {
  if (!html || !page) return html;
  let out = html;
  const safeLang = /^[a-zA-Z]{2,5}(?:-[a-zA-Z0-9]{2,8})?$/.test(page.htmlLang || "") ? page.htmlLang : "en";
  out = out.replace(/<html([^>]*)>/i, (_full, attrs: string) => {
    if (/\blang\s*=/i.test(attrs)) {
      return "<html" + attrs.replace(/\blang\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, `lang="${escapeAttr(safeLang)}"`) + ">";
    }
    return `<html lang="${escapeAttr(safeLang)}"${attrs}>`;
  });

  const docTitle = page.title || page.label;
  if (docTitle) {
    if (/<title>[\s\S]*?<\/title>/i.test(out)) {
      out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(docTitle)}</title>`);
    } else {
      out = out.replace(/<\/head>/i, `  <title>${escapeAttr(docTitle)}</title>\n</head>`);
    }
  }

  const upsertMeta = (attrName: "name" | "property", attrVal: string, contentVal: string) => {
    if (!contentVal) return;
    const tag = `<meta ${attrName}="${attrVal}" content="${escapeAttr(contentVal)}" />`;
    const re = new RegExp(`<meta\\s+[^>]*${attrName}=["']${attrVal}["'][^>]*>`, "i");
    if (re.test(out)) {
      out = out.replace(re, tag);
    } else {
      out = out.replace(/<\/head>/i, `    ${tag}\n  </head>`);
    }
  };

  upsertMeta("name", "description", page.description);
  upsertMeta("name", "keywords", page.keywords);
  upsertMeta("name", "author", page.author);
  upsertMeta("property", "og:title", page.ogTitle);
  upsertMeta("property", "og:description", page.ogDescription);
  if (page.ogImage && isSafeUrl(page.ogImage)) {
    upsertMeta("property", "og:image", page.ogImage);
  }
  if (page.favicon && isSafeUrl(page.favicon)) {
    out = out.replace(
      /<link\s+rel=["'](?:shortcut\s+)?icon["'][^>]*>/i,
      `<link rel="shortcut icon" href="${escapeAttr(page.favicon)}">`
    );
  }

  const isCustomPage = page.group === "kustom" || page.id.startsWith("page-custom-") || !page.sourceFile;
  if (isCustomPage) {
    if (page.customHeading) {
      out = out.replace(
        /(<h2[^>]*class=["'][^"']*entry-title[^"']*["'][^>]*>)[\s\S]*?(<\/h2>)/i,
        `$1${escapeAttr(page.customHeading)}$2`
      );
    }
    if (page.customBodyHtml) {
      out = out.replace(
        /(<div[^>]*class=["'][^"']*Teks_Sejarah[^"']*["'][^>]*>)[\s\S]*?(<\/div>)/i,
        `$1\n${sanitizeSafeHtml(page.customBodyHtml)}\n$2`
      );
    }
    if (page.ogImage && isSafeUrl(page.ogImage)) {
      out = out.replace(
        /(<div[^>]*class=["'][^"']*post-thumbnail[^"']*["'][^>]*>[\s\S]*?<img[^>]*\bsrc=)(?:"[^"]*"|'[^']*')/i,
        `$1"${escapeAttr(page.ogImage)}"`
      );
    }
  }

  return out;
}

export function sanitizeCollections(raw: unknown): ContentCollections {
  const col: ContentCollections = {
    articles: [],
    gallery: [],
    rapotHeading: "",
    rapotLinks: [],
    rapotPages: {},
    themeColors: {},
    htmlPages: [],
  };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return col;
  const src = raw as Record<string, unknown>;

  if (Array.isArray(src.articles)) {
    const seen = new Set<string>();
    for (let i = 0; i < src.articles.length && col.articles.length < 100; i++) {
      const entry = src.articles[i] as Record<string, unknown> | null;
      if (!entry || typeof entry !== "object") continue;
      const id = typeof entry.id === "string" ? entry.id.trim() : "";
      if (!/^[a-zA-Z0-9_-]{1,60}$/.test(id) || seen.has(id)) continue;
      seen.add(id);
      const catKey =
        typeof entry.categoryKey === "string" && VALID_ARTICLE_CATEGORIES[entry.categoryKey]
          ? entry.categoryKey
          : "category_ui";
      const catLabel =
        typeof entry.categoryLabel === "string" && entry.categoryLabel.trim()
          ? entry.categoryLabel.trim().slice(0, 40)
          : VALID_ARTICLE_CATEGORIES[catKey];
      let image = typeof entry.image === "string" ? entry.image.trim() : "";
      if (image && !isSafeUrl(image)) image = "";
      let href = typeof entry.href === "string" ? entry.href.trim() : "";
      if (href && !isSafeUrl(href)) href = "";
      let sourceFile = typeof entry.sourceFile === "string" ? entry.sourceFile.trim() : "";
      if (sourceFile && !isSafeUrl(sourceFile)) sourceFile = "";
      const tags: string[] = [];
      if (Array.isArray(entry.tags)) {
        for (let t = 0; t < entry.tags.length && tags.length < 15; t++) {
          const ts = typeof entry.tags[t] === "string" ? entry.tags[t].trim().slice(0, 40) : "";
          if (ts) tags.push(ts);
        }
      }
      col.articles.push({
        id,
        sourceFile: sourceFile.slice(0, 120),
        deleted: Boolean(entry.deleted),
        title: typeof entry.title === "string" ? entry.title.trim().slice(0, 250) : "",
        categoryKey: catKey,
        categoryLabel: catLabel,
        date: typeof entry.date === "string" ? entry.date.trim().slice(0, 80) : "",
        author: typeof entry.author === "string" ? entry.author.trim().slice(0, 80) : "",
        image: image.slice(0, 1000),
        alt: typeof entry.alt === "string" ? entry.alt.trim().slice(0, 250) : "",
        href: href.slice(0, 1000),
        bodyHtml: typeof entry.bodyHtml === "string" ? sanitizeSafeHtml(entry.bodyHtml) : "",
        tags,
      });
    }
  }

  if (Array.isArray(src.gallery)) {
    const seen = new Set<string>();
    for (let i = 0; i < src.gallery.length && col.gallery.length < 150; i++) {
      const entry = src.gallery[i] as Record<string, unknown> | null;
      if (!entry || typeof entry !== "object") continue;
      const id = typeof entry.id === "string" ? entry.id.trim() : "";
      if (!/^[a-zA-Z0-9_-]{1,60}$/.test(id) || seen.has(id)) continue;
      seen.add(id);
      const catKey =
        typeof entry.categoryKey === "string" && VALID_GALLERY_CATEGORIES[entry.categoryKey]
          ? entry.categoryKey
          : "category_mockups";
      const catLabel =
        typeof entry.categoryLabel === "string" && entry.categoryLabel.trim()
          ? entry.categoryLabel.trim().slice(0, 40)
          : VALID_GALLERY_CATEGORIES[catKey];
      const rawMode = typeof entry.mediaMode === "string" ? entry.mediaMode : "lightbox-image";
      const mediaMode = (VALID_GALLERY_MODES.has(rawMode) ? rawMode : "lightbox-image") as GalleryRecord["mediaMode"];
      let image = typeof entry.image === "string" ? entry.image.trim() : "";
      if (image && !isSafeUrl(image)) image = "";
      let href = typeof entry.href === "string" ? entry.href.trim() : "";
      if (href && !isSafeUrl(href)) href = "";
      col.gallery.push({
        id,
        deleted: Boolean(entry.deleted),
        titlePrefix: typeof entry.titlePrefix === "string" ? entry.titlePrefix.trim().slice(0, 80) : "",
        titleRest: typeof entry.titleRest === "string" ? entry.titleRest.trim().slice(0, 180) : "",
        categoryKey: catKey,
        categoryLabel: catLabel,
        mediaMode,
        image: image.slice(0, 1000),
        alt: typeof entry.alt === "string" ? entry.alt.trim().slice(0, 200) : "",
        href: href.slice(0, 1000),
        popupTitle: typeof entry.popupTitle === "string" ? entry.popupTitle.trim().slice(0, 250) : "",
      });
    }
  }

  if (typeof src.rapotHeading === "string") {
    col.rapotHeading = src.rapotHeading.trim().slice(0, 120);
  }

  if (Array.isArray(src.rapotLinks)) {
    const seen = new Set<string>();
    for (let i = 0; i < src.rapotLinks.length && col.rapotLinks.length < 40; i++) {
      const entry = src.rapotLinks[i] as Record<string, unknown> | null;
      if (!entry || typeof entry !== "object") continue;
      const id = typeof entry.id === "string" ? entry.id.trim() : "";
      if (!/^[a-zA-Z0-9_-]{1,60}$/.test(id) || seen.has(id)) continue;
      const href = typeof entry.href === "string" ? entry.href.trim() : "";
      if (href && !isSafeUrl(href)) continue;
      seen.add(id);
      col.rapotLinks.push({
        id,
        deleted: Boolean(entry.deleted),
        unitName: typeof entry.unitName === "string" ? entry.unitName.trim().slice(0, 120) : "",
        linkText: typeof entry.linkText === "string" ? entry.linkText.trim().slice(0, 80) : "di sini.",
        href: href.slice(0, 1000),
      });
    }
  }

  if (src.rapotPages && typeof src.rapotPages === "object" && !Array.isArray(src.rapotPages)) {
    const pages = src.rapotPages as Record<string, unknown>;
    const puteri = sanitizeRapotPageRecord(pages.puteri);
    if (puteri) col.rapotPages.puteri = puteri;
    const putera = sanitizeRapotPageRecord(pages.putera);
    if (putera) col.rapotPages.putera = putera;
  }

  col.themeColors = sanitizeThemeColors(src.themeColors);

  if (Array.isArray(src.htmlPages)) {
    const seenIds = new Set<string>();
    const seenFiles = new Set<string>();
    for (let i = 0; i < src.htmlPages.length && col.htmlPages.length < 120; i++) {
      const pg = sanitizeHtmlPageRecord(src.htmlPages[i]);
      if (!pg || seenIds.has(pg.id)) continue;
      const fnLower = pg.fileName.toLowerCase();
      if (!pg.deleted && seenFiles.has(fnLower)) continue;
      seenIds.add(pg.id);
      if (!pg.deleted) seenFiles.add(fnLower);
      col.htmlPages.push(pg);
    }
  }

  return col;
}

export function sanitizeOverrides(raw: unknown): ContentPayload {
  const result: ContentPayload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    items: {},
    collections: sanitizeCollections(raw && typeof raw === "object" ? (raw as { collections?: unknown }).collections : null),
  };
  if (!raw || typeof raw !== "object") return result;
  const rawItems = (raw as { items?: unknown }).items;
  if (!rawItems || typeof rawItems !== "object" || Array.isArray(rawItems)) {
    return result;
  }
  for (const [key, val] of Object.entries(rawItems as Record<string, unknown>)) {
    if (!/^[a-zA-Z0-9_.:-]{1,80}$/.test(key) || !val || typeof val !== "object") continue;
    const item = val as Record<string, unknown>;
    const type = item.type === "image" || item.type === "link" ? item.type : "text";
    const clean: ContentOverrideItem = { type };
    if (typeof item.label === "string") clean.label = item.label.slice(0, 120);
    if (type === "text" && typeof item.text === "string") {
      clean.text = item.text.slice(0, 10000);
    } else if (type === "image" && typeof item.src === "string" && isSafeUrl(item.src)) {
      clean.src = item.src.trim().slice(0, 1000);
      if (typeof item.alt === "string") clean.alt = item.alt.slice(0, 300);
    } else if (type === "link") {
      if (typeof item.href === "string") {
        if (!isSafeUrl(item.href)) continue;
        clean.href = item.href.trim().slice(0, 1000);
      }
      if (typeof item.text === "string") {
        clean.text = item.text.slice(0, 500);
      }
      if (typeof clean.href !== "string" && typeof clean.text !== "string") continue;
    } else {
      continue;
    }
    result.items[key] = clean;
  }
  return result;
}

async function ensureSchema(db: D1Database): Promise<void> {
  await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));
}

async function loadAuthConfig(db: D1Database, env: CloudflareEnv): Promise<AdminConfigRow | null> {
  const row = await db
    .prepare("SELECT id, password_hash, token_secret, updated_at FROM admin_config WHERE id = 1")
    .first<AdminConfigRow>();

  const envPass = (env.ADMIN_PASSCODE || "").trim();
  if (!row && envPass.length >= 4) {
    const now = new Date().toISOString();
    const created: AdminConfigRow = {
      id: 1,
      password_hash: await hashPasswordPbkdf2(envPass),
      token_secret: bytesToHex(randomBytes(32)),
      updated_at: now,
    };
    await db
      .prepare("INSERT OR IGNORE INTO admin_config (id, password_hash, token_secret, updated_at) VALUES (1, ?, ?, ?)")
      .bind(created.password_hash, created.token_secret, created.updated_at)
      .run();
    const refreshed = await db
      .prepare("SELECT id, password_hash, token_secret, updated_at FROM admin_config WHERE id = 1")
      .first<AdminConfigRow>();
    return refreshed || created;
  }
  return row;
}

function parseCookieValue(cookieHeader: string, name: string): string {
  if (!cookieHeader) return "";
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const k = part.slice(0, eqIdx).trim();
    if (k === name) {
      const rawVal = part.slice(eqIdx + 1).trim();
      try {
        const decoded = decodeURIComponent(rawVal);
        return /^[A-Za-z0-9_.-]+$/.test(decoded) ? decoded : "";
      } catch {
        return "";
      }
    }
  }
  return "";
}

function extractAuthToken(request: Request): { token: string; source: "header" | "cookie" | "none" } {
  const authHeader = request.headers.get("Authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, source: "header" };
  }
  const alt = (request.headers.get("X-Admin-Token") || "").trim();
  if (alt) return { token: alt, source: "header" };
  const cookieToken = parseCookieValue(request.headers.get("Cookie") || "", ADMIN_COOKIE_NAME);
  if (cookieToken) return { token: cookieToken, source: "cookie" };
  return { token: "", source: "none" };
}

function verifyCookieCsrf(request: Request): boolean {
  const xrw = (request.headers.get("X-Requested-With") || "").trim();
  if (xrw.length > 0) return true;
  const origin = (request.headers.get("Origin") || "").trim();
  if (!origin) return false;
  let originHost = "";
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  const forwardedHost = (request.headers.get("X-Forwarded-Host") || "").split(",")[0].trim().toLowerCase();
  const host = (request.headers.get("Host") || "").trim().toLowerCase();
  const expectedHost = forwardedHost || host;
  return Boolean(expectedHost && originHost === expectedHost);
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const data = await request.json();
    if (data && typeof data === "object" && !Array.isArray(data)) {
      return data as Record<string, unknown>;
    }
    return {};
  } catch {
    return null;
  }
}

export async function loadContentFromD1(db: D1Database): Promise<ContentPayload> {
  const metaRow = await db
    .prepare("SELECT value FROM site_meta WHERE key = ?")
    .bind("overrides_updated_at")
    .first<{ value: string }>();

  const collectionsRow = await db
    .prepare("SELECT value FROM site_meta WHERE key = ?")
    .bind("collections_json")
    .first<{ value: string }>();

  let parsedCollections: unknown = null;
  if (collectionsRow?.value) {
    try {
      parsedCollections = JSON.parse(collectionsRow.value);
    } catch {
      parsedCollections = null;
    }
  }

  const rows = await db
    .prepare("SELECT edit_key, item_type, payload_json, updated_at FROM site_overrides")
    .all<{ edit_key: string; item_type: string; payload_json: string; updated_at: string }>();

  const rawItems: Record<string, unknown> = {};
  for (const r of rows.results || []) {
    try {
      rawItems[r.edit_key] = JSON.parse(r.payload_json);
    } catch {
      // ignore corrupted row
    }
  }
  const clean = sanitizeOverrides({ items: rawItems, collections: parsedCollections });
  clean.updatedAt = metaRow?.value || "";
  return clean;
}

async function saveContentToD1(db: D1Database, payload: ContentPayload): Promise<void> {
  const stmts: D1PreparedStatement[] = [
    db.prepare("DELETE FROM site_overrides"),
    db
      .prepare(
        "INSERT INTO site_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      )
      .bind("overrides_updated_at", payload.updatedAt),
    db
      .prepare(
        "INSERT INTO site_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      )
      .bind("collections_json", JSON.stringify(payload.collections)),
  ];

  for (const [key, item] of Object.entries(payload.items)) {
    stmts.push(
      db
        .prepare(
          "INSERT INTO site_overrides (edit_key, item_type, payload_json, updated_at) VALUES (?, ?, ?, ?)"
        )
        .bind(key, item.type, JSON.stringify(item), payload.updatedAt)
    );
  }
  await db.batch(stmts);
}

export async function handleCmsRequest(request: Request, env: CloudflareEnv): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, "");

  if (!env.DB) {
    return jsonResponse(
      {
        ok: false,
        error: "Binding D1 (DB) belum dikonfigurasi pada Cloudflare Pages. Hubungkan database D1 dengan nama binding DB.",
        d1Bound: false,
      },
      503
    );
  }

  const db = env.DB;
  await ensureSchema(db);

  // Binary image route from D1: GET /api/media/:id
  if (request.method === "GET" && pathname.startsWith("/api/media/")) {
    const mediaId = pathname.slice("/api/media/".length).trim();
    if (!/^[a-zA-Z0-9_.-]{4,80}$/.test(mediaId)) {
      return new Response("Not Found", { status: 404 });
    }
    const row = await db
      .prepare("SELECT id, mime, data_base64 FROM media_assets WHERE id = ?")
      .bind(mediaId)
      .first<MediaAssetRow>();
    if (!row || !ALLOWED_IMAGE_MIME[row.mime]) {
      return new Response("Not Found", { status: 404 });
    }
    const bytes = base64ToBytes(row.data_base64);
    const bodyBuffer = new Uint8Array(bytes).buffer;
    return new Response(bodyBuffer, {
      status: 200,
      headers: {
        "Content-Type": row.mime,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  // Normalize query action from either /api/cms?action=... or REST paths (/api/auth/status, /api/content, /api/upload)
  let action = (url.searchParams.get("action") || "").trim();
  if (!action) {
    if (pathname === "/api/auth/status") action = "status";
    else if (pathname === "/api/auth/setup") action = "setup";
    else if (pathname === "/api/auth/login") action = "login";
    else if (pathname === "/api/auth/logout") action = "logout";
    else if (pathname === "/api/auth/change-password") action = "change_password";
    else if (pathname === "/api/content") action = request.method === "POST" ? "content_save" : "content_get";
    else if (pathname === "/api/upload") action = "upload";
    else if (pathname === "/api/cms") action = request.method === "POST" ? "content_save" : "content_get";
  }

  if (request.method === "GET" && action === "status") {
    const auth = await loadAuthConfig(db, env);
    const { token } = extractAuthToken(request);
    const authenticated = auth ? await verifyAdminToken(token, auth.token_secret) : false;
    return jsonResponse({
      ok: true,
      backend: "cloudflare-d1",
      d1Bound: true,
      hasPassword: Boolean(auth),
      authenticated,
    });
  }

  if (request.method === "POST" && action === "logout") {
    return jsonResponse({ ok: true }, 200, {
      "Set-Cookie": buildSessionCookie("", 0),
    });
  }

  if (request.method === "POST" && action === "setup") {
    const existing = await loadAuthConfig(db, env);
    if (existing) {
      return jsonResponse({ ok: false, error: "Sandi admin sudah pernah dibuat." }, 409);
    }
    const body = await readJsonBody(request);
    const password = typeof body?.password === "string" ? body.password.trim() : "";
    if (password.length < 6) {
      return jsonResponse({ ok: false, error: "Sandi minimal 6 karakter." }, 400);
    }
    const now = new Date().toISOString();
    const tokenSecret = bytesToHex(randomBytes(32));
    const passwordHash = await hashPasswordPbkdf2(password);
    await db
      .prepare("INSERT INTO admin_config (id, password_hash, token_secret, updated_at) VALUES (1, ?, ?, ?)")
      .bind(passwordHash, tokenSecret, now)
      .run();
    const token = await createAdminToken(tokenSecret);
    return jsonResponse({ ok: true, token }, 200, {
      "Set-Cookie": buildSessionCookie(token),
    });
  }

  if (request.method === "POST" && action === "login") {
    const auth = await loadAuthConfig(db, env);
    if (!auth) {
      return jsonResponse({ ok: false, error: "Sandi admin belum dibuat.", needsSetup: true }, 400);
    }
    const body = await readJsonBody(request);
    const password = typeof body?.password === "string" ? body.password : "";
    const envPass = (env.ADMIN_PASSCODE || "").trim();
    const matchesEnv = envPass.length >= 4 && password === envPass;
    const matchesHash = await verifyPasswordPbkdf2(password, auth.password_hash);
    if (!matchesEnv && !matchesHash) {
      return jsonResponse({ ok: false, error: "Sandi admin salah." }, 401);
    }
    const token = await createAdminToken(auth.token_secret);
    return jsonResponse({ ok: true, token }, 200, {
      "Set-Cookie": buildSessionCookie(token),
    });
  }

  if (request.method === "GET" && action === "content_get") {
    const data = await loadContentFromD1(db);
    return jsonResponse({ ok: true, data });
  }

  // Protected routes below
  const auth = await loadAuthConfig(db, env);
  if (!auth) {
    return jsonResponse({ ok: false, error: "Sandi admin belum diatur." }, 401);
  }
  const { token, source } = extractAuthToken(request);
  const isValid = await verifyAdminToken(token, auth.token_secret);
  if (!isValid) {
    return jsonResponse({ ok: false, error: "Sesi admin tidak valid atau telah berakhir." }, 401);
  }
  if (source === "cookie" && !verifyCookieCsrf(request)) {
    return jsonResponse({ ok: false, error: "Permintaan ditolak (verifikasi asal/CSRF gagal)." }, 403);
  }

  if (request.method === "POST" && action === "change_password") {
    const body = await readJsonBody(request);
    const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword.trim() : "";
    const envPass = (env.ADMIN_PASSCODE || "").trim();
    const matchesEnv = envPass.length >= 4 && currentPassword === envPass;
    const matchesHash = await verifyPasswordPbkdf2(currentPassword, auth.password_hash);
    if (!matchesEnv && !matchesHash) {
      return jsonResponse({ ok: false, error: "Sandi lama tidak sesuai." }, 401);
    }
    if (newPassword.length < 6) {
      return jsonResponse({ ok: false, error: "Sandi baru minimal 6 karakter." }, 400);
    }
    const newHash = await hashPasswordPbkdf2(newPassword);
    const now = new Date().toISOString();
    await db
      .prepare("UPDATE admin_config SET password_hash = ?, updated_at = ? WHERE id = 1")
      .bind(newHash, now)
      .run();
    return jsonResponse({ ok: true, message: "Sandi admin berhasil diperbarui di Cloudflare D1." });
  }

  if (request.method === "POST" && action === "content_save") {
    const body = await readJsonBody(request);
    if (!body) {
      return jsonResponse({ ok: false, error: "Payload JSON tidak valid." }, 400);
    }
    const sanitized = sanitizeOverrides(body);
    await saveContentToD1(db, sanitized);
    return jsonResponse({ ok: true, data: sanitized });
  }

  if (request.method === "POST" && action === "upload") {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return jsonResponse({ ok: false, error: "Format unggahan harus multipart/form-data." }, 400);
    }
    const fileEntry = formData.get("image");
    if (!fileEntry || typeof fileEntry === "string") {
      return jsonResponse({ ok: false, error: "Tidak ada berkas gambar yang dikirim." }, 400);
    }
    const file = fileEntry as File;
    const ext = ALLOWED_IMAGE_MIME[file.type];
    if (!ext) {
      return jsonResponse({ ok: false, error: "Format file harus JPG, PNG, GIF, atau WEBP." }, 400);
    }
    const arrayBuffer = await file.arrayBuffer();
    if (arrayBuffer.byteLength <= 0 || arrayBuffer.byteLength > MAX_D1_IMAGE_BYTES) {
      return jsonResponse(
        {
          ok: false,
          error: "Ukuran file melebihi batas Cloudflare D1 Free Tier (maks 850 KB setelah kompresi).",
        },
        400
      );
    }
    const mediaId = `img_${Date.now()}_${bytesToHex(randomBytes(6))}${ext}`;
    const base64 = bytesToBase64(new Uint8Array(arrayBuffer));
    const now = new Date().toISOString();
    await db
      .prepare("INSERT INTO media_assets (id, mime, size_bytes, data_base64, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(mediaId, file.type, arrayBuffer.byteLength, base64, now)
      .run();
    return jsonResponse({ ok: true, url: `api/media/${mediaId}` });
  }

  return jsonResponse({ ok: false, error: "Aksi API tidak dikenal." }, 404);
}

export async function onRequest(context: { request: Request; env: CloudflareEnv }): Promise<Response> {
  return handleCmsRequest(context.request, context.env);
}
