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

export interface ContentPayload {
  version: number;
  updatedAt: string;
  items: Record<string, ContentOverrideItem>;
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

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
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

export function sanitizeOverrides(raw: unknown): ContentPayload {
  const result: ContentPayload = {
    version: 1,
    updatedAt: new Date().toISOString(),
    items: {},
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

function extractToken(request: Request): string {
  const authHeader = request.headers.get("Authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return (request.headers.get("X-Admin-Token") || "").trim();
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

async function loadContentFromD1(db: D1Database): Promise<ContentPayload> {
  const metaRow = await db
    .prepare("SELECT value FROM site_meta WHERE key = ?")
    .bind("overrides_updated_at")
    .first<{ value: string }>();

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
  const clean = sanitizeOverrides({ items: rawItems });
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
    else if (pathname === "/api/auth/change-password") action = "change_password";
    else if (pathname === "/api/content") action = request.method === "POST" ? "content_save" : "content_get";
    else if (pathname === "/api/upload") action = "upload";
    else if (pathname === "/api/cms") action = request.method === "POST" ? "content_save" : "content_get";
  }

  if (request.method === "GET" && action === "status") {
    const auth = await loadAuthConfig(db, env);
    const token = extractToken(request);
    const authenticated = auth ? await verifyAdminToken(token, auth.token_secret) : false;
    return jsonResponse({
      ok: true,
      backend: "cloudflare-d1",
      d1Bound: true,
      hasPassword: Boolean(auth),
      authenticated,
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
    return jsonResponse({ ok: true, token });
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
    return jsonResponse({ ok: true, token });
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
  const token = extractToken(request);
  const isValid = await verifyAdminToken(token, auth.token_secret);
  if (!isValid) {
    return jsonResponse({ ok: false, error: "Sesi admin tidak valid atau telah berakhir." }, 401);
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
