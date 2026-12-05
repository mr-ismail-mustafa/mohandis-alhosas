import React, { useState } from 'react';
// Put the AlRoqi school logo at public/alroqi-logo.png. Falls back to the ⚡ mark if the file is absent.
export default function Logo() {
  const [ok, setOk] = useState(true);
  return (
    <div className={'logo' + (ok ? ' has-img' : '')}>
      {ok ? <img src="/alroqi-logo.png" alt="مدارس الرقي الأهلية" onError={() => setOk(false)} /> : '⚡'}
    </div>
  );
}
