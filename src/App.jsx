import React, { useState } from 'react';
import { SessionProvider, useSession } from './state/session.jsx';
import AppShell from './layout/AppShell.jsx';
import AuthScreen from './screens/AuthScreen.jsx';
import PlannerScreen from './screens/PlannerScreen.jsx';
import HistoryScreen from './screens/HistoryScreen.jsx';
import { loadHistoryEntry } from './lib/history-store.js';
import TeachersScreen from './screens/TeachersScreen.jsx';
import ReportsScreen from './screens/ReportsScreen.jsx';
import ExplainScreen from './screens/ExplainScreen.jsx';
import SaverScreen from './screens/SaverScreen.jsx';
import SettingsScreen from './screens/SettingsScreen.jsx';
import { Glows, Spinner } from './ui/index.jsx';
import { tr, useLang } from './lib/i18n.jsx';
import { StepsProvider } from './state/steps.jsx';

const TITLES = {
  create: ['مهندس الحصص', 'اكتب الدرس واحصل على خطة حصة مهندَسة بالمحفزات السبعة'],
  saver: ['كود جيميناي → ملف HTML', 'حوّل كود البرنامج اللي رجّعه جيميناي إلى ملف HTML ينزل ويفتح على طول'],
  explain: ['الشرح', 'شرائح المحفزات وشرح الدورة، للعرض داخل البرنامج فقط'],
  history: ['المحفوظات', 'آخر ١٠ خطط حفظتها على هذا الجهاز'],
  users: ['المعلمون', 'الطلبات والحسابات وسجل النشاط'],
  reports: ['التقارير', 'كل المعلمين ونشاطهم في فترة، بالأرقام والرسومات'],
  settings: ['الإعدادات', 'الحساب والخيارات المتقدمة'],
};

function Inner() {
  useLang();
  const { session, checking, isAdmin } = useSession();
  const [route, setRoute] = useState('create');
  const [loaded, setLoaded] = useState(null);
  if (checking) return <div className="auth-page"><Glows /><Spinner /></div>;
  if (!session) return <AuthScreen />;
  const r = (route === 'users' || route === 'reports') && !isAdmin ? 'create' : route;
  const [title, subtitle] = TITLES[r].map((x) => tr(x));
  return (
    <AppShell route={r} onNavigate={setRoute} title={title} subtitle={subtitle}>
      <div hidden={r !== 'create'}><PlannerScreen loadedPlan={loaded} /></div>
      {r === 'saver' && <SaverScreen />}
      {r === 'explain' && <ExplainScreen />}
      {r === 'history' && <HistoryScreen onPick={async (entry) => { const full = await loadHistoryEntry(entry.id); setLoaded({ ...(full || entry), editing: true, n: Date.now() }); setRoute('create'); }} />}
      {r === 'users' && <TeachersScreen />}
      {r === 'reports' && <ReportsScreen />}
      {r === 'settings' && <SettingsScreen />}
    </AppShell>
  );
}

export default function App() { return <SessionProvider><StepsProvider><Inner /></StepsProvider></SessionProvider>; }
