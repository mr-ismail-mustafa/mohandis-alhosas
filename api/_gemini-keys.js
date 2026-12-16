/*
 * Gemini API keys for مهندس الحصص, in the order they are tried.
 *
 * Google's free daily limit is per PROJECT, not per key, so each extra project's key adds
 * its own quota (the two Flash Lite models carry 500 requests a day each, so one project is
 * about 1,000 a day). The app's own isolated projects come first; the old shared keys are a
 * last resort only when none of the app's own are configured, so the two apps never eat
 * each other's quota.
 *
 * GEMINI_API_KEYS (comma list) is tried first, then GEMINI_API_KEY_3 ... _8.
 * Adding a project needs no code change: set the next free name.
 *
 * The named lists must never skip a name: a key that exists in Vercel but is missing here is
 * dead weight nobody notices. GEMINI_API_KEY_3 was skipped until 16 Dec 2026; it is back in.
 */
const OWN = ['GEMINI_API_KEY_3', 'GEMINI_API_KEY_4', 'GEMINI_API_KEY_5', 'GEMINI_API_KEY_6', 'GEMINI_API_KEY_7', 'GEMINI_API_KEY_8'];
const LEGACY = ['GEMINI_API_KEY', 'GEMINI_API_KEY_2'];

function dedupe(list) {
  return list.map((k) => String(k || '').trim()).filter((k, i, a) => k && a.indexOf(k) === i);
}

function ownKeys() {
  const many = String(process.env.GEMINI_API_KEYS || '').split(',').map((k) => k.trim()).filter(Boolean);
  return dedupe(many.concat(OWN.map((k) => process.env[k])));
}

function legacyKeys() {
  return dedupe(LEGACY.map((k) => process.env[k]));
}

module.exports = { ownKeys, legacyKeys, OWN, LEGACY };
