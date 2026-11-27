/**
 * faketrades on Cloudflare Workers (static assets + SPA fallback).
 * Fixes module loading: hashed assets get correct MIME + immutable cache,
 * HTML is never cached, extensionless routes serve index.html.
 * Also proxies Yahoo Finance (chart + search) so the browser never touches
 * Yahoo directly — no CORS failures, no third-party rate-limit walls.
 */

interface Env {
  ASSETS: Fetcher;
}

const YAHOO_HOSTS = new Set(["query1.finance.yahoo.com", "query2.finance.yahoo.com"]);

async function proxyYahoo(url: URL): Promise<Response | null> {
  if (url.pathname !== "/api/yahoo") return null;
  const target = url.searchParams.get("u");
  if (!target) return new Response("missing u", { status: 400 });
  let t: URL;
  try {
    t = new URL(target);
  } catch {
    return new Response("bad url", { status: 400 });
  }
  if (t.protocol !== "https:" || !YAHOO_HOSTS.has(t.hostname)) {
    return new Response("forbidden host", { status: 403 });
  }
  const upstream = await fetch(t.toString(), {
    headers: {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) faketrades/1.0",
      Accept: "application/json",
    },
  });
  const body = await upstream.text();
  const out = new Response(body, { status: upstream.status });
  out.headers.set("Content-Type", "application/json");
  // edge-cache Yahoo for 60s so refresh storms don't get us throttled
  out.headers.set("Cache-Control", "public, max-age=60");
  out.headers.set("Access-Control-Allow-Origin", "*");
  return out;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/yahoo") {
      return (await proxyYahoo(url)) ?? new Response("bad request", { status: 400 });
    }

    const isFile = (url.pathname.split("/").pop() ?? "").includes(".");

    let res: Response;
    if (!isFile && url.pathname !== "/") {
      res = await env.ASSETS.fetch(new Request(new URL("/index.html", url.origin).toString(), request));
    } else {
      res = await env.ASSETS.fetch(request);
      if (res.status === 404 && !isFile) {
        res = await env.ASSETS.fetch(new Request(new URL("/index.html", url.origin).toString(), request));
      }
    }
    if (res.status === 404) return new Response("Not found", { status: 404 });

    const out = new Response(res.body, res);
    out.headers.set("X-Content-Type-Options", "nosniff");
    if (/\.[a-f0-9]{8}\.(js|css)$/.test(url.pathname)) {
      if (url.pathname.endsWith(".js")) out.headers.set("Content-Type", "text/javascript; charset=utf-8");
      if (url.pathname.endsWith(".css")) out.headers.set("Content-Type", "text/css; charset=utf-8");
      out.headers.set("Cache-Control", "public, max-age=31536000, immutable");
      out.headers.delete("ETag");
    } else if (url.pathname.endsWith(".html") || !isFile) {
      out.headers.set("Content-Type", "text/html; charset=utf-8");
      out.headers.set("Cache-Control", "no-store");
    }
    return out;
  },
};
