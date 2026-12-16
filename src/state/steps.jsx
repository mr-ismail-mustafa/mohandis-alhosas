/* حالة سلسلة خطوات الحصة (فيديو الانتباه ← النشاط التابع للفيديو) المشتركة بين الشريط والشاشة:
   الشريط يطلب فتح خطوة، وشاشة الإنشاء تفتحها لأن الخطة وملف الدرس عندها.
   ونحتفظ ببرومبت الفيديو حتى يبدأ النشاط من نفس المشهد والسؤال. */
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

export const VIDEO_KEY = 'sab3a_video_prompt';
const Ctx = createContext(null);
export const useSteps = () => useContext(Ctx);

const readVideo = () => { try { return localStorage.getItem(VIDEO_KEY) || ''; } catch { return ''; } };

export function StepsProvider({ children }) {
  const [request, setRequest] = useState(null);
  const [open, setOpen] = useState(null);
  const [videoPrompt, setVideoState] = useState(readVideo);
  /* هل توجد خطة بعد؟ خطوة تصميم الألعاب لا تظهر قبل توليد الخطة */
  const [hasPlan, setHasPlanState] = useState(false);
  const setHasPlan = useCallback((v) => setHasPlanState(Boolean(v)), []);
  const requestStep = useCallback((id) => setRequest(id), []);
  const clearRequest = useCallback(() => setRequest(null), []);
  const setVideoPrompt = useCallback((value) => {
    const v = String(value || '');
    setVideoState(v);
    try { if (v.trim()) localStorage.setItem(VIDEO_KEY, v); else localStorage.removeItem(VIDEO_KEY); } catch { /* تجاهل: الخصوصية المحلية فقط */ }
  }, []);
  const value = useMemo(() => ({ request, open, setOpen, requestStep, clearRequest, videoPrompt, setVideoPrompt, hasPlan, setHasPlan }), [request, open, videoPrompt, requestStep, clearRequest, setVideoPrompt, hasPlan, setHasPlan]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
