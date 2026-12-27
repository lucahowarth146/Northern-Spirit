// Counts visits to this website, one number per UK day, in Netlify Blobs.
//   POST /visits              adds one visit (sent by visits.js)
//   GET  /visits?key=<key>&month=2026-12    { "2026-12-27": 14, ... }
// Each visit is its own tiny entry named by day, so people arriving together never overwrite each other.
// Stores no cookies, IP addresses or anything else about the visitor.
// blobs.mjs is a bundled copy of @netlify/blobs 10.0.0 (MIT), so the site needs no install step.

import crypto from "node:crypto";
import { getStore } from "./blobs.mjs";

export const config = {
  path: "/visits",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] }
};

// SHA-256 of the key that can read the totals. The key itself is not in this repository.
const KEY_HASH = "3476ac76feb586d6e20d6a86c6212ba678b0ad18678cdfeada7864132bd44a0c";
const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|facebookexternalhit|curl|wget|python/i;

const reply = (body, status = 200) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const ukDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export default async req => {
  const store = getStore({ name: "visits", consistency: "strong" });

  if (req.method === "GET"){
    const params = new URL(req.url).searchParams;
    const given = crypto.createHash("sha256").update(params.get("key") || "").digest();
    if (!crypto.timingSafeEqual(given, Buffer.from(KEY_HASH, "hex"))) return reply({ error: "Not found." }, 404);
    const month = params.get("month") || ukDay().slice(0, 7);
    if (!/^\d{4}-\d\d$/.test(month)) return reply({ error: "Use month=YYYY-MM." }, 400);
    const { blobs } = await store.list({ prefix: month }), days = {};
    for (const { key } of blobs){ const day = key.slice(0, 10); days[day] = (days[day] || 0) + 1; }
    return reply(days);
  }
  if (req.method !== "POST") return reply({ error: "Not found." }, 404);

  const from = req.headers.get("origin");
  if (!from || from !== new URL(req.url).origin || BOTS.test(req.headers.get("user-agent") || "bot")) return reply(null, 204);

  await store.set(`${ukDay()}/${crypto.randomUUID()}`, "1");
  return reply(null, 204);
};
