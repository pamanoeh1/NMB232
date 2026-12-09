import fs from "fs";
import path from "path";

const rootDir = process.cwd();
const outDir = path.resolve(rootDir, "dist-cloudflare");

const PUBLIC_DIRS = ["css", "js", "img"];
const PUBLIC_EXTS = new Set([".html", ".png", ".ico", ".jpg", ".jpeg", ".webp", ".gif"]);

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
  const srcPath = path.resolve(rootDir, entry.name);
  const dstPath = path.resolve(outDir, entry.name);

  if (entry.isDirectory()) {
    if (PUBLIC_DIRS.includes(entry.name)) {
      fs.cpSync(srcPath, dstPath, {
        recursive: true,
        filter: (p) => !p.endsWith(".test.ts") && !p.endsWith(".test.js"),
      });
    }
    continue;
  }

  if (entry.isFile() && PUBLIC_EXTS.has(path.extname(entry.name).toLowerCase())) {
    fs.copyFileSync(srcPath, dstPath);
  }
}

// Route only /api/* through Pages Functions so static visits stay within Cloudflare Free Tier quotas
const routesJson = {
  version: 1,
  include: ["/api/*"],
  exclude: [],
};
fs.writeFileSync(path.resolve(outDir, "_routes.json"), JSON.stringify(routesJson, null, 2) + "\n", "utf8");

const headersTxt = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin

/api/*
  Cache-Control: no-store
`;
fs.writeFileSync(path.resolve(outDir, "_headers"), headersTxt, "utf8");

console.log(`Build Cloudflare selesai di ${outDir}`);
