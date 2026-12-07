import React from 'react';
import Icon from '../ui/Icon.jsx';
import { Logo, ThemeToggle, LangToggle, Glows, LogoutButton } from '../ui/index.jsx';
import { useSession } from '../state/session.jsx';
import { tr, useLang } from '../lib/i18n.jsx';

export const NAV = [
  { id: 'create', icon: 'create', label: 'إنشاء' },
  { id: 'explain', icon: 'book', label: 'الشرح' },
  { id: 'history', icon: 'history', label: 'المحفوظات' },
  { id: 'users', icon: 'users', label: 'المعلمون', admin: true },
  { id: 'settings', icon: 'settings', label: 'الإعدادات' },
];

export default function AppShell({ route, onNavigate, title, subtitle, actions, children }) {
  useLang();
  const { session, isAdmin, logout } = useSession();
  const items = NAV.filter((n) => !n.admin || isAdmin);
  return (
    <div className="shell">
      <Glows />
      <aside className="sidebar glass" aria-label={tr('التنقل')}>
        <Logo size={56} />
        <nav className="side-nav">
          {items.map((n) => (
            <button key={n.id} className={'side-btn' + (route === n.id ? ' on' : '')} onClick={() => onNavigate(n.id)} aria-label={tr(n.label)} title={tr(n.label)} aria-current={route === n.id ? 'page' : undefined}>
              <Icon name={n.icon} size={24} />
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <LangToggle className="side-tool" />
          <ThemeToggle className="side-tool" />
          <LogoutButton className="side-btn side-logout" onConfirm={() => logout()} />
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="mobile-logo"><Logo size={46} /></div>
          <div className="grow">
            <h1>{title}</h1>
            {subtitle && <p className="muted">{subtitle}</p>}
          </div>
          <div className="top-actions">
            {actions}
            <span className="pill"><Icon name={isAdmin ? 'crown' : 'user'} size={17} />{isAdmin ? tr('المسؤول') : session?.name}</span>
            <LangToggle className="mobile-only" />
            <ThemeToggle className="mobile-only" />
            <LogoutButton className="btn icon mobile-only logout-top" onConfirm={() => logout()} />
          </div>
        </header>
        <main className="content">{children}</main>
      </div>

      <nav className="tabbar glass" aria-label={tr('التنقل')}>
        {items.map((n) => (
          <button key={n.id} className={'tab-btn' + (route === n.id ? ' on' : '')} onClick={() => onNavigate(n.id)} aria-current={route === n.id ? 'page' : undefined}>
            <span className="tab-ic"><Icon name={n.icon} size={21} /></span>
            <span>{tr(n.label)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
