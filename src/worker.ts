import {
  handleCmsRequest,
  loadContentFromD1,
  normalizeHtmlFileName,
  rewriteHtmlDocumentMetadata,
  type CloudflareEnv,
  type HtmlPageRecord,
} from "../functions/api/[[path]].js";

export interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface WorkerEnv extends CloudflareEnv {
  ASSETS?: AssetsFetcher;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      return handleCmsRequest(request, env);
    }
    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status === 404 && request.method === "GET" && env.DB) {
        const htmlMatch = url.pathname.match(/^\/([a-zA-Z0-9_-]{1,80}\.html)$/i);
        if (htmlMatch) {
          const requestedFile = normalizeHtmlFileName(htmlMatch[1]);
          if (requestedFile) {
            try {
              const payload = await loadContentFromD1(env.DB);
              const pages = payload.collections?.htmlPages || [];
              const page = pages.find(
                (p: HtmlPageRecord) => !p.deleted && p.fileName.toLowerCase() === requestedFile.toLowerCase()
              );
              if (page) {
                const sourceFile = normalizeHtmlFileName(page.sourceFile || "") || "artikel.html";
                const tplUrl = new URL(`/${sourceFile}`, url.origin);
                const tplRes = await env.ASSETS.fetch(new Request(tplUrl.toString(), { method: "GET" }));
                if (tplRes.ok) {
                  const html = rewriteHtmlDocumentMetadata(await tplRes.text(), page);
                  return new Response(html, {
                    status: 200,
                    headers: {
                      "Content-Type": "text/html; charset=utf-8",
                      "Cache-Control": "no-store",
                      "X-Content-Type-Options": "nosniff",
                    },
                  });
                }
              }
            } catch {
              // Ignore uninitialized D1 table errors and fall through to asset 404
            }
          }
        }
      }
      return assetRes;
    }
    return new Response("Not Found", { status: 404 });
  },
};

