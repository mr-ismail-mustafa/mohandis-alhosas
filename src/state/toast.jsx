import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import Icon from '../ui/Icon.jsx';
import { tr, useLang } from '../lib/i18n.jsx';

const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  useLang();
  const [items, setItems] = useState([]);
  const id = useRef(0);
  const toast = useCallback((msg, err = false) => {
    const k = ++id.current;
    setItems((x) => [...x.slice(-2), { k, msg, err }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.k !== k)), 3600);
  }, []);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="toast-host" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.k} className={'toast' + (i.err ? ' err' : '')}>
            <Icon name={i.err ? 'warn' : 'ok'} size={18} />{tr(i.msg)}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
