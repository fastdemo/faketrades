/**
 * faketrades: Yahoo proxy + SPA static host.
 * Worker-first for /api; static assets handle everything else.
 * SPA deep links are served index.html directly from the worker so they
 * never depend on platform fallback behavior.
 */

import indexHtml from "./dist/index.html" with { type: "text" };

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
  out.headers.set("Cache-Control", "public, max-age=60");
  out.headers.set("Access-Control-Allow-Origin", "*");
  return out;
}

function shell(): Response {
  return new Response(indexHtml, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      return (await proxyYahoo(url)) ?? new Response("bad request", { status: 400 });
    }
    const last = url.pathname.split("/").pop() ?? "";
    // extensionless app routes → the shell; real files 404 here and fall
    // through to static assets below (worker only runs first for /api).
    if (url.pathname !== "/" && !last.includes(".")) return shell();
    return new Response("Not found", { status: 404 });
  },
};
