# Backend contract the frontend expects
Final contract: GET /api/health -> {ok,service,time}; POST /api/access for all actions (same origin; set VITE_API_BASE only if split). All JSON. CORS must allow the frontend origin if separate.

GET /api/health -> { ok:true, service:"mohandis-lock", initialized:boolean, time }
POST /api/access  body {action, ...}  -> always HTTP 200 JSON { ok:boolean, ... }

- enter {code}          -> {ok:true, role:"admin"|"teacher", name} | {ok:false, reason:"empty"|"unknown"|"revoked"|"all_revoked"}
  (master code => admin, logs "دخول المسؤول"; teacher entry is logged)
- init {master, oldMaster?} -> {ok:true} | {ok:false, error:"already_initialized"|"master_too_short"}
- Admin-only (body must carry `master`; else {ok:false,error:"forbidden"}):
  add {name, code}      -> {ok:true} | {ok:false, error:"invalid_input"|"code_exists"}   (code >= 4 chars)
  revoke {code} / activate {code} -> {ok:true} | {ok:false, error:"not_found"}
  revokeAll {} / enableAll {}     -> {ok:true}
  list {}               -> {ok:true, allRevoked:boolean, teachers:[{name, code, status:"active"|"revoked", created}]}
  logs {}               -> {ok:true, logs:[{time(ISO), name, note}]}  (latest 100, newest first)

## Server-side generation (new)

GET /api/models?token=... -> {ok:true, models:[{id,label,used,limit,remaining,exhausted}], default}
  (admin session only since 21 Dec 2026: no valid admin token -> HTTP 401 {ok:false,error:"unauthorized"}; chain from GEMINI_MODELS env or built-in default)

POST /api/generate  body {code, model?, parts[]}  -> always HTTP 200 JSON
- code: the caller's access code (master or an active teacher code) — validated like enter
- model: optional; must be one of /api/models ids, otherwise ignored and the default chain is used
- parts: the Gemini parts array the frontend builds ({text} and {inlineData:{mimeType,data}})
Responses:
- {ok:true, text, model, fellBack?:true}   (fellBack present when a non-requested model answered)
- {ok:false, error:"unauthorized"}   (missing/unknown code)
- {ok:false, error:"revoked", name}  (individually revoked teacher)
- {ok:false, error:"all_revoked"}    (mass lockout; master bypasses)
- {ok:false, error:"invalid_input"}  (missing/empty parts or bad JSON)
- {ok:false, error:"not_configured"} (GEMINI_API_KEY not set)
- {ok:false, error:"rate_limited"|"quota"|"model_unavailable"}  (whole chain exhausted; client falls back to the built-in template)
Behavior: tries the requested model first, then the rest of the chain; 429/404/403/timeouts roll to the next model; successful generations are logged; per-attempt timeout 20s, total budget 45s; function maxDuration 60s — use a ~55s client timeout.

## v3: Email+password auth (replaces the code system entirely)

Admin is seeded from env ADMIN_EMAIL + ADMIN_PASSWORD on first use (no init screen, no hardcoding).
Passwords bcrypt-hashed; sessions are 32-byte tokens (sha256 at rest, 7d TTL); login/register rate-limited.

POST /api/auth  body {action, ...} -> always HTTP 200 JSON

Public:
- register {name, email, password} -> {ok:true} | {ok:false, error:"invalid_input"|"weak_password"(<8)|"email_exists"|"rate_limited"}
  New signups land as status pending — they CANNOT log in until the admin approves. Rejected emails may re-register.
- login {email, password} -> {ok:true, token, role:"admin"|"teacher", name, expiresAt}
  | {ok:false, error:"invalid_credentials"|"pending"|"rejected"|"revoked"|"rate_limited"}  (5 fails/email/15min, 30/IP/15min)
- logout {token} -> {ok:true}
- me {token} -> {ok:true, role, name, email} | {ok:false, error:"unauthorized"}
- changePassword {token, oldPassword, newPassword} -> {ok:true} | {ok:false, error:"unauthorized"|"wrong_password"|"weak_password"} (kills other sessions)

Admin (token of the admin user; anything else -> {ok:false, error:"unauthorized"}):
- pending -> {ok:true, users:[{name,email,createdAt}]}
- approve {email} / reject {email} -> {ok:true} | {ok:false, error:"not_found"}
- teachers -> {ok:true, users:[{name,email,status:"pending"|"active"|"revoked"|"rejected",createdAt}]}
- revoke {email} / activate {email} -> {ok:true} | not_found   (revoke kills the teacher's sessions instantly)
- revokeAll / enableAll -> {ok:true, count}
- resetPassword {email, newPassword} -> {ok:true} | not_found | weak_password  (kills the teacher's sessions)
- logs -> {ok:true, logs:[{time,name,note}]}  (latest 100, newest first)

POST /api/generate — auth: send {token, model?, parts[]} instead of {code,...}; unauthorized on bad/expired/revoked token.
  Owner-only, enforced in the HTTP layer (21 Dec 2026): `model` is ignored unless the token belongs to the admin, and the
  response for a teacher carries only {ok, text, model} — provider / fellBack / usedSecondKey are stripped.
GET /api/health — initialized now means "admin account exists".
GET /api/models — admin session only (see above); the client calls it for the admin alone.
/api/access is removed (codes are dead).
