import React, { useEffect, useState } from 'react';
import Icon from '../ui/Icon.jsx';
import { Logo, ThemeToggle, LangToggle, Glows, LogoutButton } from '../ui/index.jsx';
import FullscreenButton from '../ui/FullscreenButton.jsx';
import { useSession } from '../state/session.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { useSteps } from '../state/steps.jsx';

export const NAV = [
  { id: 'create', icon: 'create', label: 'إنشاء', tab: 'الخطة' },
  { id: 'video', icon: 'video', label: 'فيديو الانتباه (٤)', panel: 'video', tab: 'فيديو' },
  { id: 'activity', icon: 'image', label: 'النشاط التابع للفيديو', panel: 'activity', tab: 'النشاط' },
  { id: 'deck', icon: 'presentation', label: 'تصميم العرض التقديمي', panel: 'deck', tab: 'العرض' },
  { id: 'explainer', icon: 'screen', label: 'برنامج الشرح', panel: 'explainer', tab: 'البرنامج' },
  { id: 'games', icon: 'games', label: 'تصميم الألعاب', panel: 'games', tab: 'الألعاب', needsPlan: true },
  { id: 'saver', icon: 'fileCode', label: 'كود جيميناي → ملف HTML', tab: 'ملف HTML' },
  { id: 'explain', icon: 'book', label: 'الشرح' },
  { id: 'history', icon: 'history', label: 'المحفوظات' },
  { id: 'users', icon: 'users', label: 'المعلمون', admin: true },
  { id: 'reports', icon: 'chart', label: 'التقارير', admin: true },
  { id: 'settings', icon: 'settings', label: 'الإعدادات' },
];

/* شريط الجوال: ٣ تابات أساسية بس (الخطة والفيديو والنشاط)، والباقي جوّه الترس
   — طلب مولاي ٢١ ديسمبر ٢٠٢٦ بالفويس: «تلات تابات… والباقي كله حطه في علامة الترس» */
const TAB_IDS = ['create', 'video', 'activity'];

export default function AppShell({ route, onNavigate, title, subtitle, actions, children }) {
  useLang();
  const { session, isAdmin, logout } = useSession();
  const { open: step, requestStep, hasPlan } = useSteps();
  /* خطوة تصميم الألعاب تحتاج خطة قائمة: لا تظهر قبل توليد الخطة، فلا يرى المعلم أمراً بلا خطة */
  const items = NAV.filter((n) => (!n.admin || isAdmin) && (!n.needsPlan || hasPlan));
  const tabItems = TAB_IDS.map((id) => items.find((n) => n.id === id)).filter(Boolean);
  const moreItems = items.filter((n) => !TAB_IDS.includes(n.id));
  const [moreOpen, setMoreOpen] = useState(false);
  /* القائمة تتقفل بـ Escape كمان، مش باللمس بس */
  useEffect(() => {
    if (!moreOpen) return undefined;
    const k = (e) => { if (e.key === 'Escape') setMoreOpen(false); };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [moreOpen]);
  /* خطوات الفيديو والنشاط وتصميم العرض تفتح فوق شاشة الإنشاء لأن الخطة وملف الدرس عندها */
  const isOn = (n) => (n.panel ? step === n.panel : route === n.id && !step);
  const pick = (n) => { if (n.panel) { onNavigate('create'); requestStep(n.panel); } else onNavigate(n.id); };
  /* لو الشاشة الحالية من اللي جوّه القائمة، الترس بيبان مفعّل وباسم الشاشة */
  const moreActive = moreItems.find((n) => isOn(n));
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

      {moreOpen && (
        <>
          <div className="more-backdrop" onClick={() => setMoreOpen(false)} aria-hidden="true" />
          <div className="more-sheet glass" role="menu" aria-label={tr('المزيد')}>
            {moreItems.map((n) => (
              <button key={n.id} type="button" role="menuitem" className={'more-row' + (isOn(n) ? ' on' : '')} onClick={() => { setMoreOpen(false); pick(n); }}>
                <Icon name={n.icon} size={22} />
                <span>{tr(n.label)}</span>
                {isOn(n) && <Icon name="check" size={18} className="more-check" />}
              </button>
            ))}
          </div>
        </>
      )}

      <nav className="tabbar glass" aria-label={tr('التنقل')}>
        {tabItems.map((n) => (
          <button key={n.id} className={'tab-btn' + (isOn(n) ? ' on' : '')} onClick={() => pick(n)} aria-current={isOn(n) ? 'page' : undefined}>
            <span className="tab-ic"><Icon name={n.icon} size={21} /></span>
            <span>{tr(n.tab || n.label)}</span>
          </button>
        ))}
        <button type="button" className={'tab-btn' + (moreOpen || moreActive ? ' on' : '')} onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen} aria-haspopup="menu" aria-label={tr('المزيد')} title={tr('المزيد')}>
          <span className="tab-ic"><Icon name="settings" size={21} /></span>
          <span>{moreActive ? tr(moreActive.tab || moreActive.label) : tr('المزيد')}</span>
        </button>
      </nav>
    </div>
  );
}
