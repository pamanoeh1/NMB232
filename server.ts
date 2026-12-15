import express, { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import {
  ContentOverrideItem,
  ContentPayload,
  HtmlPageRecord,
  normalizeHtmlFileName,
  rewriteHtmlDocumentMetadata,
  sanitizeOverrides,
} from "./functions/api/[[path]].js";

export type { ContentOverrideItem };

const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, "data");
const UPLOADS_DIR = path.resolve(ROOT_DIR, "uploads");
const AUTH_FILE = path.resolve(DATA_DIR, "auth.json");
const CONTENT_FILE = path.resolve(DATA_DIR, "site-overrides.json");

const DEFAULT_PORT = Number(process.env.DEFAULT_APP_PORT || 3000);
const ENV_PORT = process.env.PORT && process.env.PORT !== process.env.NGINX_PORT ? Number(process.env.PORT) : DEFAULT_PORT;
const PORT = process.env.NODE_ENV === "production" ? ENV_PORT : DEFAULT_PORT;
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

interface AuthState {
  passwordHash: string;
  tokenSecret: string;
  updatedAt: string;
}

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function loadAuthState(): AuthState | null {
  ensureDirs();
  if (fs.existsSync(AUTH_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, "utf8")) as Partial<AuthState>;
      if (parsed.passwordHash && parsed.tokenSecret) {
        return {
          passwordHash: parsed.passwordHash,
          tokenSecret: parsed.tokenSecret,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
      }
    } catch {
      return null;
    }
  }
  const envPasscode = (process.env.ADMIN_PASSCODE || "").trim();
  if (envPasscode.length >= 4) {
    const initial: AuthState = {
      passwordHash: hashPassword(envPasscode),
      tokenSecret: crypto.randomBytes(32).toString("hex"),
      updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(AUTH_FILE, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  return null;
}

function saveAuthState(state: AuthState): void {
  ensureDirs();
  fs.writeFileSync(AUTH_FILE, JSON.stringify(state, null, 2), "utf8");
}

function createToken(secret: string): string {
  const exp = Date.now() + TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(8).toString("hex");
  const payload = Buffer.from(JSON.stringify({ role: "admin", exp, nonce })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token: string, secret: string): boolean {
  if (!token || !token.includes(".")) return false;
  const [payload, sig] = token.split(".", 2);
  if (!payload || !sig) return false;
  const expectedSig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === "admin" && typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

const ADMIN_COOKIE_NAME = "psbnmb_admin_session";
const TOKEN_TTL_SEC = Math.floor(TOKEN_TTL_MS / 1000);

function buildSessionCookie(token: string, maxAgeSec = TOKEN_TTL_SEC): string {
  if (maxAgeSec <= 0) {
    return `${ADMIN_COOKIE_NAME}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`;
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

function extractAuthToken(req: Request): { token: string; source: "header" | "cookie" | "none" } {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, source: "header" };
  }
  const alt = req.headers["x-admin-token"];
  if (typeof alt === "string" && alt.trim()) {
    return { token: alt.trim(), source: "header" };
  }
  const cookieHeader = typeof req.headers.cookie === "string" ? req.headers.cookie : "";
  const cookieToken = parseCookieValue(cookieHeader, ADMIN_COOKIE_NAME);
  if (cookieToken) return { token: cookieToken, source: "cookie" };
  return { token: "", source: "none" };
}

function verifyCookieCsrf(req: Request): boolean {
  const xrw = req.headers["x-requested-with"];
  if (typeof xrw === "string" && xrw.trim().length > 0) return true;
  const origin = typeof req.headers.origin === "string" ? req.headers.origin.trim() : "";
  if (!origin) return false;
  let originHost = "";
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  const xfHostRaw = req.headers["x-forwarded-host"];
  const xfHost = (typeof xfHostRaw === "string" ? xfHostRaw : Array.isArray(xfHostRaw) ? xfHostRaw[0] : "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const host = typeof req.headers.host === "string" ? req.headers.host.trim().toLowerCase() : "";
  const expectedHost = xfHost || host;
  return Boolean(expectedHost && originHost === expectedHost);
}

function loadContent(): ContentPayload {
  ensureDirs();
  if (!fs.existsSync(CONTENT_FILE)) {
    return sanitizeOverrides(null);
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(CONTENT_FILE, "utf8")) as Partial<ContentPayload>;
    const clean = sanitizeOverrides(parsed);
    clean.updatedAt = typeof parsed.updatedAt === "string" ? parsed.updatedAt : "";
    return clean;
  } catch {
    const empty = sanitizeOverrides(null);
    empty.updatedAt = "";
    return empty;
  }
}

function saveContent(payload: ContentPayload): void {
  ensureDirs();
  fs.writeFileSync(CONTENT_FILE, JSON.stringify(payload, null, 2), "utf8");
}

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    ensureDirs();
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = [".jpg", ".jpeg", ".png", ".gif", ".webp"].includes(ext) ? ext : ".jpg";
    cb(null, `img_${Date.now()}_${crypto.randomBytes(6).toString("hex")}${safeExt}`);
  },
});

const uploadMiddleware = multer({
  storage: uploadStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Format file harus JPG, PNG, GIF, atau WEBP."));
    }
  },
});

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const auth = loadAuthState();
  if (!auth) {
    res.status(401).json({ ok: false, error: "Sandi admin belum diatur." });
    return;
  }
  const { token, source } = extractAuthToken(req);
  if (!verifyToken(token, auth.tokenSecret)) {
    res.status(401).json({ ok: false, error: "Sesi admin tidak valid atau telah berakhir." });
    return;
  }
  if (source === "cookie" && !verifyCookieCsrf(req)) {
    res.status(403).json({ ok: false, error: "Permintaan ditolak (verifikasi asal/CSRF gagal)." });
    return;
  }
  next();
}

const app = express();
app.set("trust proxy", true);
app.use(express.json({ limit: "4mb" }));

// Block sensitive files & directories
app.use((req: Request, res: Response, next: NextFunction) => {
  const reqPath = req.path.toLowerCase();
  if (
    reqPath.startsWith("/data") ||
    reqPath.startsWith("/node_modules") ||
    reqPath.startsWith("/.git") ||
    reqPath.startsWith("/.aistudio") ||
    reqPath === "/server.ts" ||
    reqPath === "/package.json" ||
    reqPath === "/package-lock.json" ||
    reqPath === "/tsconfig.json" ||
    reqPath === "/.env" ||
    reqPath === "/.env.example" ||
    reqPath === "/.htaccess" ||
    reqPath === "/api.php"
  ) {
    if (reqPath === "/api.php") {
      next();
      return;
    }
    res.status(403).send("Forbidden");
    return;
  }
  next();
});

function handleStatus(req: Request, res: Response): void {
  const auth = loadAuthState();
  const { token } = extractAuthToken(req);
  const authenticated = auth ? verifyToken(token, auth.tokenSecret) : false;
  res.json({
    ok: true,
    backend: "node-express-compat",
    hasPassword: Boolean(auth),
    authenticated,
  });
}

function handleSetup(req: Request, res: Response): void {
  const existing = loadAuthState();
  if (existing) {
    res.status(409).json({ ok: false, error: "Sandi admin sudah pernah dibuat." });
    return;
  }
  const password = typeof req.body?.password === "string" ? req.body.password.trim() : "";
  if (password.length < 6) {
    res.status(400).json({ ok: false, error: "Sandi minimal 6 karakter." });
    return;
  }
  const auth: AuthState = {
    passwordHash: hashPassword(password),
    tokenSecret: crypto.randomBytes(32).toString("hex"),
    updatedAt: new Date().toISOString(),
  };
  saveAuthState(auth);
  const token = createToken(auth.tokenSecret);
  res.setHeader("Set-Cookie", buildSessionCookie(token));
  res.json({ ok: true, token });
}

function handleLogin(req: Request, res: Response): void {
  const auth = loadAuthState();
  if (!auth) {
    res.status(400).json({ ok: false, error: "Sandi admin belum dibuat.", needsSetup: true });
    return;
  }
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!verifyPassword(password, auth.passwordHash)) {
    res.status(401).json({ ok: false, error: "Sandi admin salah." });
    return;
  }
  const token = createToken(auth.tokenSecret);
  res.setHeader("Set-Cookie", buildSessionCookie(token));
  res.json({ ok: true, token });
}

function handleLogout(_req: Request, res: Response): void {
  res.setHeader("Set-Cookie", buildSessionCookie("", 0));
  res.json({ ok: true });
}

function handleChangePassword(req: Request, res: Response): void {
  const auth = loadAuthState();
  if (!auth) {
    res.status(400).json({ ok: false, error: "Sandi admin belum dibuat." });
    return;
  }
  const currentPassword =
    typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
  const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword.trim() : "";
  if (!verifyPassword(currentPassword, auth.passwordHash)) {
    res.status(401).json({ ok: false, error: "Sandi lama tidak sesuai." });
    return;
  }
  if (newPassword.length < 6) {
    res.status(400).json({ ok: false, error: "Sandi baru minimal 6 karakter." });
    return;
  }
  const updated: AuthState = {
    passwordHash: hashPassword(newPassword),
    tokenSecret: auth.tokenSecret,
    updatedAt: new Date().toISOString(),
  };
  saveAuthState(updated);
  res.json({ ok: true, message: "Sandi admin berhasil diperbarui." });
}

function handleContentGet(_req: Request, res: Response): void {
  res.json({ ok: true, data: loadContent() });
}

function handleContentSave(req: Request, res: Response): void {
  const sanitized = sanitizeOverrides(req.body);
  saveContent(sanitized);
  res.json({ ok: true, data: sanitized });
}

function handleUpload(req: Request, res: Response): void {
  uploadMiddleware.single("image")(req, res, (err: unknown) => {
    if (err) {
      const message = err instanceof Error ? err.message : "Gagal mengunggah gambar.";
      res.status(400).json({ ok: false, error: message });
      return;
    }
    if (!req.file) {
      res.status(400).json({ ok: false, error: "Tidak ada berkas gambar yang dikirim." });
      return;
    }
    const resolved = path.resolve(req.file.path);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ ok: false, error: "Lokasi unggahan tidak valid." });
      return;
    }
    res.json({ ok: true, url: `uploads/${req.file.filename}` });
  });
}

// Mirror PHP api.php and Cloudflare Pages /api/cms routes directly in Express dev server
function dispatchCmsAction(req: Request, res: Response, next: NextFunction): void {
  const action = String(req.query.action || "").trim();
  if (req.method === "GET" && action === "status") return handleStatus(req, res);
  if (req.method === "POST" && action === "setup") return handleSetup(req, res);
  if (req.method === "POST" && action === "login") return handleLogin(req, res);
  if (req.method === "POST" && action === "logout") return handleLogout(req, res);
  if (req.method === "POST" && action === "change_password") {
    return requireAdmin(req, res, () => handleChangePassword(req, res));
  }
  if (req.method === "GET" && (action === "content_get" || action === "")) {
    return handleContentGet(req, res);
  }
  if (req.method === "POST" && action === "content_save") {
    return requireAdmin(req, res, () => handleContentSave(req, res));
  }
  if (req.method === "POST" && action === "upload") {
    return requireAdmin(req, res, () => handleUpload(req, res));
  }
  next();
  res.status(404).json({ ok: false, error: "Aksi API tidak dikenal." });
}

app.all("/api.php", dispatchCmsAction);
app.all("/api/cms", dispatchCmsAction);

// Clean REST aliases
app.get("/api/auth/status", handleStatus);
app.post("/api/auth/setup", handleSetup);
app.post("/api/auth/login", handleLogin);
app.post("/api/auth/logout", handleLogout);
app.post("/api/auth/change-password", requireAdmin, handleChangePassword);
app.get("/api/content", handleContentGet);
app.post("/api/content", requireAdmin, handleContentSave);
app.post("/api/upload", requireAdmin, handleUpload);

// Serve static HTML, CSS, JS, images, and uploads from workspace root
app.use("/uploads", express.static(UPLOADS_DIR));

// Handle root and *.html routes with custom/renamed filenames and SSR metadata overrides
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return next();
  }
  let requested = "";
  if (req.path === "/") {
    requested = "index.html";
  } else {
    const m = req.path.match(/^\/([a-zA-Z0-9_-]{1,80}\.html)$/i);
    if (!m) return next();
    requested = normalizeHtmlFileName(m[1]);
    if (!requested) return next();
  }

  const content = loadContent();
  const pages = content.collections?.htmlPages || [];
  const activeByFile = pages.find(
    (p: HtmlPageRecord) => !p.deleted && p.fileName.toLowerCase() === requested.toLowerCase()
  );

  if (!activeByFile) {
    const renamedSource = pages.find(
      (p: HtmlPageRecord) =>
        !p.deleted &&
        p.sourceFile &&
        p.sourceFile.toLowerCase() === requested.toLowerCase() &&
        p.fileName.toLowerCase() !== requested.toLowerCase() &&
        p.sourceFile.toLowerCase() !== "index.html"
    );
    if (renamedSource) {
      const qIdx = req.url.indexOf("?");
      const querySuffix = qIdx !== -1 ? req.url.slice(qIdx) : "";
      res.redirect(302, `/${renamedSource.fileName}${querySuffix}`);
      return;
    }
  }

  const templateFile = normalizeHtmlFileName(activeByFile?.sourceFile || requested) || requested;
  const resolvedPath = path.resolve(ROOT_DIR, templateFile);
  if (
    !resolvedPath.startsWith(ROOT_DIR + path.sep) ||
    !fs.existsSync(resolvedPath) ||
    !fs.statSync(resolvedPath).isFile()
  ) {
    return next();
  }

  let html = fs.readFileSync(resolvedPath, "utf8");
  if (activeByFile) {
    html = rewriteHtmlDocumentMetadata(html, activeByFile);
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.send(req.method === "HEAD" ? "" : html);
});

app.use(express.static(ROOT_DIR, { extensions: ["html"] }));

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server berjalan di http://0.0.0.0:${PORT}`);
});
