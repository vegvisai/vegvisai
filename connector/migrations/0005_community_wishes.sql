-- P65: wishes for community integrations and bug reports (Espen 2026-12-05). Public text, no personal data.
-- Generated from WISH_SCHEMA in src/wishes.js.
CREATE TABLE IF NOT EXISTS community_wishes (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  domain TEXT NOT NULL,
  listing TEXT,
  text TEXT NOT NULL,
  lang TEXT NOT NULL,
  created_at TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS community_wishes_domain ON community_wishes (domain);
