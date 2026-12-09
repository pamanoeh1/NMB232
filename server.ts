import express, { Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";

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

export interface ContentOverrideItem {
  type: "text" | "image" | "link";
  label?: string;
  text?: string;
  src?: string;
  href?: string;
  alt?: string;
}

interface ContentPayload {
  version: number;
  updatedAt: string;
  items: Record<string, ContentOverrideItem>;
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

function extractToken(req: Request): string {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const alt = req.headers["x-admin-token"];
  return typeof alt === "string" ? alt.trim() : "";
}

function isSafeUrl(url: string, allowDataImage = false): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (/^(javascript|vbscript|data:text\/html)/i.test(trimmed)) return false;
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(trimmed)) {
    return true;
  }
  if (/^data:/i.test(trimmed)) return false;
  if (/^(https?:\/\/|mailto:|tel:|#|\/|\.)/i.test(trimmed)) return true;
  // Relative path such as img/main_photo_1.jpg or RapotNMPutera.html
  return !trimmed.includes(":");
}

function sanitizeOverrides(raw: unknown): ContentPayload {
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
    }
    if (type === "image" && typeof item.src === "string" && isSafeUrl(item.src, false)) {
      clean.src = item.src.trim().slice(0, 1000);
      if (typeof item.alt === "string") clean.alt = item.alt.slice(0, 300);
    }
    if (type === "link") {
      if (typeof item.href === "string") {
        if (!isSafeUrl(item.href, false)) continue;
        clean.href = item.href.trim().slice(0, 1000);
      }
      if (typeof item.text === "string") {
        clean.text = item.text.slice(0, 500);
      }
      if (typeof clean.href !== "string" && typeof clean.text !== "string") continue;
    }
    result.items[key] = clean;
  }
  return result;
}

function loadContent(): ContentPayload {
  ensureDirs();
  if (!fs.existsSync(CONTENT_FILE)) {
    return { version: 1, updatedAt: "", items: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(CONTENT_FILE, "utf8")) as Partial<ContentPayload>;
    return {
      version: parsed.version || 1,
      updatedAt: parsed.updatedAt || "",
      items: parsed.items || {},
    };
  } catch {
    return { version: 1, updatedAt: "", items: {} };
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
  const token = extractToken(req);
  if (!verifyToken(token, auth.tokenSecret)) {
    res.status(401).json({ ok: false, error: "Sesi admin tidak valid atau telah berakhir." });
    return;
  }
  next();
}

const app = express();
app.use(express.json({ limit: "2mb" }));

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
  const token = extractToken(req);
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
  res.json({ ok: true, token });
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
app.post("/api/auth/change-password", requireAdmin, handleChangePassword);
app.get("/api/content", handleContentGet);
app.post("/api/content", requireAdmin, handleContentSave);
app.post("/api/upload", requireAdmin, handleUpload);

// Serve static HTML, CSS, JS, images, and uploads from workspace root
app.use("/uploads", express.static(UPLOADS_DIR));
app.use(express.static(ROOT_DIR, { extensions: ["html"] }));

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server berjalan di http://0.0.0.0:${PORT}`);
});
