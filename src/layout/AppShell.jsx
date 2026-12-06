import React from 'react';
import Icon from '../ui/Icon.jsx';
import { Logo, ThemeToggle, Glows, LogoutButton } from '../ui/index.jsx';
import { useSession } from '../state/session.jsx';

export const NAV = [
  { id: 'create', icon: 'create', label: 'إنشاء' },
  { id: 'history', icon: 'history', label: 'المحفوظات' },
  { id: 'users', icon: 'users', label: 'المعلمون', admin: true },
  { id: 'settings', icon: 'settings', label: 'الإعدادات' },
];

export default function AppShell({ route, onNavigate, title, subtitle, actions, children }) {
  const { session, isAdmin, logout } = useSession();
  const items = NAV.filter((n) => !n.admin || isAdmin);
  return (
    <div className="shell">
      <Glows />
      <aside className="sidebar glass" aria-label="التنقل">
        <Logo size={56} />
        <nav className="side-nav">
          {items.map((n) => (
            <button key={n.id} className={'side-btn' + (route === n.id ? ' on' : '')} onClick={() => onNavigate(n.id)} aria-label={n.label} title={n.label} aria-current={route === n.id ? 'page' : undefined}>
              <Icon name={n.icon} size={24} />
            </button>
          ))}
        </nav>
        <div className="side-foot">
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
            <span className="pill"><Icon name={isAdmin ? 'crown' : 'user'} size={17} />{isAdmin ? 'المسؤول' : session?.name}</span>
            <ThemeToggle className="mobile-only" />
            <LogoutButton className="btn icon mobile-only logout-top" onConfirm={() => logout()} />
          </div>
        </header>
        <main className="content">{children}</main>
      </div>

      <nav className="tabbar glass" aria-label="التنقل">
        {items.map((n) => (
          <button key={n.id} className={'tab-btn' + (route === n.id ? ' on' : '')} onClick={() => onNavigate(n.id)} aria-current={route === n.id ? 'page' : undefined}>
            <span className="tab-ic"><Icon name={n.icon} size={21} /></span>
            <span>{n.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
