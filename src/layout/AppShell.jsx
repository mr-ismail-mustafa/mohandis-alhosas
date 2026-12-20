import React from 'react';
import Icon from '../ui/Icon.jsx';
import { Logo, ThemeToggle, LangToggle, Glows, LogoutButton } from '../ui/index.jsx';
import FullscreenButton from '../ui/FullscreenButton.jsx';
import { useSession } from '../state/session.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { useSteps } from '../state/steps.jsx';

export const NAV = [
  { id: 'create', icon: 'create', label: 'إنشاء' },
  { id: 'video', icon: 'video', label: 'فيديو الانتباه (٤)', panel: 'video', tab: 'فيديو' },
  { id: 'activity', icon: 'image', label: 'النشاط التابع للفيديو', panel: 'activity', tab: 'النشاط' },
  { id: 'deck', icon: 'presentation', label: 'تصميم العرض التقديمي', panel: 'deck', tab: 'العرض' },
  { id: 'explainer', icon: 'screen', label: 'برنامج الشرح', panel: 'explainer', tab: 'البرنامج' },
  { id: 'games', icon: 'games', label: 'تصميم الألعاب', panel: 'games', tab: 'الألعاب', needsPlan: true },
  { id: 'saver', icon: 'fileCode', label: 'كود جيميناي → ملف HTML', tab: 'ملف HTML', desktopOnly: true },
  { id: 'explain', icon: 'book', label: 'الشرح' },
  { id: 'history', icon: 'history', label: 'المحفوظات' },
  { id: 'users', icon: 'users', label: 'المعلمون', admin: true },
  { id: 'settings', icon: 'settings', label: 'الإعدادات' },
];

export default function AppShell({ route, onNavigate, title, subtitle, actions, children }) {
  useLang();
  const { session, isAdmin, logout } = useSession();
  const { open: step, requestStep, hasPlan } = useSteps();
  /* خطوة تصميم الألعاب تحتاج خطة قائمة: لا تظهر قبل توليد الخطة، فلا يرى المعلم أمراً بلا خطة */
  const items = NAV.filter((n) => (!n.admin || isAdmin) && (!n.needsPlan || hasPlan));
  /* شريط الجوال بيضيق مع الأيقونات الكتير: الأداة تظهر في الشريط الجانبي، وعلى الجوال مدخلها في خطوة «برنامج الشرح» */
  const tabItems = items.filter((n) => !n.desktopOnly);
  /* خطوات الفيديو والنشاط وتصميم العرض تفتح فوق شاشة الإنشاء لأن الخطة وملف الدرس عندها */
  const isOn = (n) => (n.panel ? step === n.panel : route === n.id && !step);
  const pick = (n) => { if (n.panel) { onNavigate('create'); requestStep(n.panel); } else onNavigate(n.id); };
  return (
    <div className="shell">
      <Glows />
      <aside className="sidebar glass" aria-label={tr('التنقل')}>
        <Logo size={56} />
        <nav className="side-nav">
          {items.map((n) => (
            <button key={n.id} className={'side-btn' + (isOn(n) ? ' on' : '')} onClick={() => pick(n)} aria-label={tr(n.label)} title={tr(n.label)} aria-current={isOn(n) ? 'page' : undefined}>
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
            <FullscreenButton />
            <span className="pill"><Icon name={isAdmin ? 'crown' : 'user'} size={17} />{isAdmin ? tr('المسؤول') : session?.name}</span>
            <LangToggle className="mobile-only" />
            <ThemeToggle className="mobile-only" />
            <LogoutButton className="btn icon mobile-only logout-top" onConfirm={() => logout()} />
          </div>
        </header>
        <main className="content">{children}</main>
      </div>

      <nav className="tabbar glass" aria-label={tr('التنقل')}>
        {tabItems.map((n) => (
          <button key={n.id} className={'tab-btn' + (isOn(n) ? ' on' : '')} onClick={() => pick(n)} aria-current={isOn(n) ? 'page' : undefined}>
            <span className="tab-ic"><Icon name={n.icon} size={21} /></span>
            <span>{tr(n.tab || n.label)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
