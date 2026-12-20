import React from 'react';
import { Card, SectionTitle } from '../ui/index.jsx';
import HtmlSaver from '../ui/HtmlSaver.jsx';
import { tr, useLang } from '../lib/i18n.jsx';

/* شاشة أداة تحويل كود جيميناي إلى ملف HTML (أيقونة الشريط).
   نفس الأداة موجودة أيضاً داخل خطوة «برنامج الشرح» تحت الأمثلة، لأن المعلم يوصل للكود من هناك. */
export default function SaverScreen() {
  useLang();
  return (
    <Card>
      <SectionTitle icon="fileCode">{tr('كود جيميناي → ملف HTML')}</SectionTitle>
      <HtmlSaver />
    </Card>
  );
}
