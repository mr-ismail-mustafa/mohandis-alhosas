# Backend contract the frontend expects
Final contract: GET /api/health -> {ok,service,time}; POST /api/access for all actions (same origin; set VITE_API_BASE only if split). All JSON. CORS must allow the frontend origin if separate.

GET /api -> { ok:true, service:"mohandis-lock", initialized:boolean, time }
POST /api  body {action, ...}  -> always HTTP 200 JSON { ok:boolean, ... }

- enter {code}          -> {ok:true, role:"admin"|"teacher", name} | {ok:false, reason:"empty"|"unknown"|"revoked"|"all_revoked"}
  (master code => admin, logs "دخول المسؤول"; teacher entry is logged)
- init {master, oldMaster?} -> {ok:true} | {ok:false, error:"already_initialized"|"master_too_short"}
- Admin-only (body must carry `master`; else {ok:false,error:"forbidden"}):
  add {name, code}      -> {ok:true} | {ok:false, error:"invalid_input"|"code_exists"}   (code >= 4 chars)
  revoke {code} / activate {code} -> {ok:true} | {ok:false, error:"not_found"}
  revokeAll {} / enableAll {}     -> {ok:true}
  list {}               -> {ok:true, allRevoked:boolean, teachers:[{name, code, status:"active"|"revoked", created}]}
  logs {}               -> {ok:true, logs:[{time(ISO), name, note}]}  (latest 100, newest first)
