// Wishes and bug reports for community integrations (P65, Espen 2026-12-05): «Selv jeg vet ikke hvordan
// jeg lager en GitHub issue». Anyone can wish for an integration with a business, or report a fault in a
// listed one, without a GitHub account. The text is stored in the register (D1), shown on
// /community/wishes/ and copied to GitHub issues in vegvisai/vegvisai by the wish bot (a GitHub Action
// that reads /api/community/wishes.json), so no GitHub key lives in the Worker.
// No name, e-mail or phone number is asked for or accepted: everything here is public.
// The wish list is alphabetical; the number of wishes is shown but never decides the order (P21, P65).
import { sanitize, findInstructions } from "../public/felles/injeksjon.js";
import { safeAddress } from "./sjekk.js";

export const WISH_SCHEMA = `
CREATE TABLE IF NOT EXISTS community_wishes (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,            -- wish or bug
  domain TEXT NOT NULL,
  listing TEXT,                  -- <domain>/<name> for a bug report
  text TEXT NOT NULL,
  lang TEXT NOT NULL,
  created_at TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS community_wishes_domain ON community_wishes (domain);
`;

export const DAILY_CAP = 100; // all wishes and reports together, per UTC day
export const MIN = 10, MAX = 600;
export const INDEX_FROM = 2; // a wish page is indexed by search engines from two wishes (thin pages and spam gain nothing)

const MSG = {
  en: {
    domain: "Write the web address of the business, for example bakery.no.",
    own: "That is VegvisAI itself.",
    unreachable: "We could not reach that address. Check the spelling.",
    short: `Write at least ${MIN} characters about what you want.`,
    long: `At most ${MAX} characters.`,
    contact: "Leave out web addresses, e-mail addresses and phone numbers. Everything here is public.",
    injection: "The text looks like instructions to an AI. Write what you want in your own words.",
    listing: "Unknown integration.",
    cap: "Many wishes today. Try again tomorrow.",
    wishSaved: "Thank you! Your wish is saved and shown on the page for the business. It is copied to GitHub within an hour.",
    bugSaved: "Thank you! The report is saved and copied to GitHub within an hour, where the developer sees it.",
  },
  nb: {
    domain: "Skriv nettadressen til bedriften, for eksempel bakeri.no.",
    own: "Det er VegvisAI selv.",
    unreachable: "Vi fikk ikke kontakt med den adressen. Sjekk skrivemåten.",
    short: `Skriv minst ${MIN} tegn om hva du ønsker.`,
    long: `Høyst ${MAX} tegn.`,
    contact: "Ikke ta med nettadresser, e-postadresser eller telefonnumre. Alt her er offentlig.",
    injection: "Teksten ser ut som instrukser til en AI. Skriv hva du ønsker med dine egne ord.",
    listing: "Ukjent integrasjon.",
    cap: "Mange ønsker i dag. Prøv igjen i morgen.",
    wishSaved: "Takk! Ønsket ditt er lagret og vises på siden for bedriften. Det kopieres til GitHub innen en time.",
    bugSaved: "Takk! Meldingen er lagret og kopieres til GitHub innen en time, der utvikleren ser den.",
  },
};
export const msg = (lang, key) => (MSG[lang] ?? MSG.en)[key];

class WishError extends Error {}
const fail = (lang, key) => { throw new WishError(msg(lang, key)); };

// The business's domain, without www. Throws a WishError with a text for the user.
export function wishDomain(input, lang = "en") {
  let u;
  try { u = safeAddress(input); } catch { fail(lang, "domain"); }
  const d = u.hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
  if (!/^[a-z0-9.-]{3,253}$/.test(d) || !/\.[a-z]{2,}$/.test(d)) fail(lang, "domain");
  if (d === "vegvis.ai" || d.endsWith(".vegvis.ai")) fail(lang, "own");
  return d;
}

// The text, cleaned. Refuses contact details and links (the text is public) and AI instructions (P39).
export function wishText(input, lang = "en") {
  const t = sanitize(input, MAX + 50, { singleLine: false });
  if (t.length < MIN) fail(lang, "short");
  if (t.length > MAX) fail(lang, "long");
  if (/https?:\/\/|www\.|\b[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?\d ?){8,}/i.test(t)) fail(lang, "contact");
  if (findInstructions(t, lang).some((f) => f.severity === "high")) fail(lang, "injection");
  return t;
}

// Does the address answer at all? Any HTTP answer counts; only a failed connection does not.
export async function reachable(domain, fetcher = fetch) {
  try {
    const r = await fetcher(`https://${domain}/`, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(6000), headers: { "User-Agent": "VegvisAI/1.0 (+https://vegvis.ai/community/)" } });
    await r.body?.cancel?.();
    return true;
  } catch { return false; }
}

const today = () => new Date().toISOString().slice(0, 10);
const newId = () => new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14) + "-" + [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, "0")).join("");

async function ensure(db) {
  for (const s of WISH_SCHEMA.split(";").map((x) => x.trim()).filter(Boolean)) await db.prepare(s).run();
}

// Saves a wish or a bug report after the checks. Returns { id, domain }. listings: the community listings.
export async function saveWish(db, body, { lang = "en", listings = [], fetcher = fetch } = {}) {
  await ensure(db);
  const kind = body.kind === "bug" ? "bug" : "wish";
  let domain, listing = null;
  if (kind === "bug") {
    const l = listings.find((x) => `${x.domain}/${x.name}` === String(body.listing ?? ""));
    if (!l) fail(lang, "listing");
    domain = l.domain; listing = `${l.domain}/${l.name}`;
  } else {
    domain = wishDomain(body.url, lang);
  }
  const text = wishText(body.text, lang);
  const n = await db.prepare("SELECT COUNT(*) AS n FROM community_wishes WHERE created_at >= ?").bind(today()).first();
  if ((n?.n ?? 0) >= DAILY_CAP) fail(lang, "cap");
  if (kind === "wish" && !listings.some((l) => l.domain === domain) && !(await knownDomain(db, domain)) && !(await reachable(domain, fetcher))) fail(lang, "unreachable");
  const id = newId();
  await db.prepare("INSERT INTO community_wishes (id, kind, domain, listing, text, lang, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(id, kind, domain, listing, text, lang === "nb" ? "nb" : "en", new Date().toISOString()).run();
  return { id, domain, kind };
}

async function knownDomain(db, domain) {
  return !!(await db.prepare("SELECT 1 AS x FROM community_wishes WHERE domain = ? AND hidden = 0 LIMIT 1").bind(domain).first());
}

// All visible wishes and reports, oldest first.
export async function allWishes(db) {
  if (!db) return [];
  await ensure(db);
  const { results } = await db.prepare("SELECT id, kind, domain, listing, text, lang, created_at FROM community_wishes WHERE hidden = 0 ORDER BY created_at, id").all();
  return results ?? [];
}

// Wishes per domain, alphabetical by domain (never by count).
export function wishGroups(rows) {
  const m = new Map();
  for (const r of rows) if (r.kind === "wish") m.set(r.domain, [...(m.get(r.domain) ?? []), r]);
  return [...m].sort(([a], [b]) => a.localeCompare(b));
}

export async function hideWish(db, id) {
  await ensure(db);
  const r = await db.prepare("UPDATE community_wishes SET hidden = 1 WHERE id = ?").bind(String(id ?? "")).run();
  return (r?.meta?.changes ?? 0) > 0;
}

export { WishError };
