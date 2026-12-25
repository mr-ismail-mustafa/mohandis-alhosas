import { createPortal } from 'react-dom';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import FullscreenButton from './FullscreenButton.jsx';
import { Button } from './index.jsx';
import { tr, useLang } from '../lib/i18n.jsx';
import { writeClipboard } from '../lib/clipboard.js';
import { logEvent } from '../lib/api.js';
import { useSession } from '../state/session.jsx';
import { toAr } from '../lib/constants.js';
import { lessonSourceLine } from '../lib/hook-step.js';
import { GAMES_SOURCES, GAMES_TARGETS, lineDirection } from '../lib/games-step.js';
import { triggerExamplesBlock, chosenTriggerIds, EXAMPLES_END_AR } from '../lib/trigger-examples.js';
import { looksLikeGame, gameTitle, GAME_ERR, MAKERS, makerLine } from '../lib/game-step.js';
import GameList from './GameList.jsx';
import GAMES_PROMPT from '../data/games-prompt.txt?raw';

/* الخطوة الثامنة في سلسلة الحصة: تصميم الألعاب (بعد برنامج الشرح).
   الأمر ملف بيانات مستقل (src/data/games-prompt.txt) يُعرض ويُنسخ كما أرسله المعلم، حرفياً، بلا أي تغيير.
   الخطوات الأربع نصّه كذلك، بالفصحى. والمساران (ChatGPT ثم Claude أو Gemini) في games-step.js. */
const NUM = ['١', '٢', '٣', '٤'];

export default function GamesPanel({ open, onClose, plan, files, lessonText, toast, form, games, onAddGame, onRemoveGame, onPlay, phases }) {
  useLang();
  const { session } = useSession();
  /* أمر المعلم كما هو، ثم كتلة أمثلة المحفزات في مادة الدرس (تخيّل فقط، لا تُنسخ) */
  const examples = useMemo(() => triggerExamplesBlock({ subject: form?.subject, triggerIds: chosenTriggerIds(phases), lang: 'ar', breadth: 'focus' }), [form?.subject, phases]);
  const prompt = useMemo(() => [examples, EXAMPLES_END_AR, String(GAMES_PROMPT || '')].filter(Boolean).join('\n\n'), [examples]);
  const [paste, setPaste] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [maker, setMaker] = useState('');
  const gameRef = useRef(null);
  const meta = useMemo(() => ({ chars: prompt.length, lines: prompt.split('\n').length }), [prompt]);
  const src = lessonSourceLine(files, lessonText);
  const planText = String(plan || '');
  const ready = Boolean(planText.trim());

  useEffect(() => {
    if (!open) return undefined;
    const k = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    document.body.classList.add('modal-open');
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('modal-open'); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;

  const copyPrompt = async () => {
    const ok = await writeClipboard(prompt);
    toast(tr(ok ? 'تم نسخ الأمر' : 'تعذر النسخ'), !ok);
    if (ok) logEvent(session?.token, 'games', { lesson: form?.lesson, subject: form?.subject });
  };
  const receive = (html, name) => {
    if (!maker) { toast(tr(GAME_ERR.no_maker), true); return false; }
    const check = looksLikeGame(html);
    if (!check.ok) { toast(tr(GAME_ERR[check.error] || 'تعذر قراءة الملف'), true); return false; }
    const res = onAddGame?.({ html, name: gameTitle(html, name), maker });
    if (res && res.ok === false) { toast(tr(GAME_ERR[res.error] || 'تعذر حفظ اللعبة'), true); return false; }
    toast(tr('أُضيفت اللعبة، ويمكنك لعبها من الخطة'));
    return true;
  };
  const onGameFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!maker) { toast(tr(GAME_ERR.no_maker), true); return; }
    try {
      const text = await file.text();
      if (receive(text, file.name)) { setPaste(''); setShowPaste(false); }
    } catch { toast(tr('تعذر قراءة الملف'), true); }
  };
  const savePasted = () => {
    if (!String(paste || '').trim()) return toast(tr('الصق كود اللعبة أولاً'), true);
    if (receive(paste, '')) { setPaste(''); setShowPaste(false); }
  };

  const steps = [
    tr('انسخ الأمر.'),
    tr('ضعه في ChatGPT في نفس المحادثة التي تحتوي على ملف الخطة وملف الدرس.'),
    tr('ستحصل على أمر احترافي لتصميم الألعاب وتجميعها.'),
    tr('خذ الأمر الناتج وضعه في Claude أو Gemini للحصول على اللعبة.'),
  ];

  return createPortal(
    <div className="hook-step" role="dialog" aria-modal="true" aria-label={tr('تصميم الألعاب')}>
      <div className="hook-wrap">
        <div className="hook-top">
          <button type="button" className="btn sm" onClick={onClose}><Icon name="back" size={16} />{tr('رجوع إلى الخطة')}</button>
          <span className="hook-top-actions"><FullscreenButton /><button type="button" className="btn icon" aria-label={tr('إغلاق')} onClick={onClose}><Icon name="close" size={20} /></button></span>
        </div>

        <div className="hook-title">
          <span className="hook-num">{tr('٨')}</span>
          <div>
            <b>{tr('تصميم الألعاب')}</b>
            <small>{tr('من الخطة وملف الدرس، والأمر كما هو')}</small>
          </div>
        </div>

        <div className="hook-chain" aria-hidden="true">
          <span className="on"><Icon name="check" size={14} />{tr('١ معلومات الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٢ محتوى الدرس')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٣ المحفزات')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٤ فيديو الانتباه')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٥ النشاط التابع')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٦ تصميم العرض')}</span>
          <span className="on"><Icon name="check" size={14} />{tr('٧ برنامج الشرح')}</span>
          <span className="now">{tr('٨ تصميم الألعاب')}</span>
        </div>

        {!ready ? (
          <div className="hook-guide">
            <div className="hook-guide-h"><Icon name="info" size={17} />{tr('لا توجد خطة بعد')}</div>
            <p>{tr('لا توجد خطة بعد: ولّد الخطة أولاً ثم عد إلى هذه الخطوة.')}</p>
          </div>
        ) : (
          <>
            <div className="hook-guide">
              <div className="hook-guide-h"><Icon name="info" size={17} />{tr('الطريقة: أربع خطوات')}</div>
              <ol className="pp-steps">
                {steps.map((s, i) => <li key={NUM[i]}><span>{tr(NUM[i])}</span>{s}</li>)}
              </ol>
              <p className="muted tiny">{tr('الأمر طويل بقصد، فانسخه كاملاً دون اختصار.')}</p>
            </div>

            <div className="hook-box">
              <div className="hook-prompt-h">
                <b>{tr('الأمر (كما أرسلته، دون أي تغيير)')}</b>
                <small className="muted">{tr('انسخه كاملاً، والصقه في المحادثة مع الملفين')}</small>
              </div>
              <pre className="deck-prompt games-prompt" dir="auto" tabIndex={0} aria-label={tr('الأمر الأصلي')}>
                {prompt.split('\n').map((line, i) => (
                  <span key={i} className="gp-line" dir={lineDirection(line)}>{line}</span>
                ))}
              </pre>
              <div className="pp-actions">
                {GAMES_SOURCES.map((s) => (
                  <a key={s.id} className="btn primary" href={s.url} target="_blank" rel="noopener noreferrer"><Icon name={s.icon || 'sparkles'} size={19} />{tr('فتح {app}', { app: tr(s.name) })}</a>
                ))}
                {GAMES_TARGETS.map((s) => (
                  <a key={s.id} className="btn primary" href={s.url} target="_blank" rel="noopener noreferrer"><Icon name={s.icon || 'sparkles'} size={19} />{tr('فتح {app}', { app: tr(s.name) })}</a>
                ))}
                <Button icon="copy" onClick={copyPrompt}>{tr('نسخ الأمر')}</Button>
                <small className="muted tiny">{tr('{n} حرفاً · {lines} سطراً', { n: toAr(meta.chars), lines: toAr(meta.lines) })}</small>
              </div>
            </div>

            <div className="hook-box game-dest">
              <div className="hook-prompt-h">
                <b>{tr('ألعاب الدرس')}</b>
                <small className="muted">{tr('خذ الملف من Claude أو Gemini، وأضفه هنا، ثم العبها من الخطة نفسها')}</small>
              </div>
              <div className="lang-row">
                <b>{tr('من أنشأ اللعبة؟')}</b>
                <div className="chips" role="radiogroup" aria-label={tr('من أنشأ اللعبة؟')}>
                  {MAKERS.map((m) => (
                    <button key={m.id} type="button" role="radio" aria-checked={maker === m.id} className={'chip' + (maker === m.id ? ' on' : '')} onClick={() => setMaker(m.id)}>{tr(m.name)}</button>
                  ))}
                </div>
                <small className="muted tiny">{tr('التطبيق لا يعرف من أنشأ الملف، فتكتبه أنت ويظهر تحت اسم اللعبة')}</small>
              </div>
              <input ref={gameRef} type="file" accept=".html,.htm,text/html" hidden onChange={onGameFile} aria-label={tr('ملف اللعبة')} />
              <div className="pp-actions">
                <Button variant="primary" icon="upload" onClick={() => gameRef.current?.click()}>{tr('أضف ملف اللعبة')}</Button>
                <Button icon="prompt" onClick={() => setShowPaste((v) => !v)}>{tr('أو الصق كود اللعبة')}</Button>
              </div>
              {showPaste && (
                <>
                  <textarea className="textarea hook-text" dir="auto" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={tr('الصق هنا كود HTML كاملاً…')} aria-label={tr('كود اللعبة')} />
                  <div className="pp-actions"><Button icon="save" onClick={savePasted}>{tr('حفظ اللعبة')}</Button></div>
                </>
              )}
              <GameList games={games} onPlay={onPlay} onRemove={onRemoveGame} />
              <small className="muted tiny">{tr('ملف HTML واحد لكل لعبة، حتى ٢ ميجابايت. الألعاب تُحفظ على جهازك وتُلعب بلا إنترنت.')}</small>
            </div>

            <div className="hook-src">
              <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('الدرس')}</b><span className="muted">{[(form && form.lesson) || tr('بدون عنوان'), form && form.subject, form && form.grade].filter(Boolean).join(' — ') + ' · ' + tr('مأخوذ تلقائياً من الخطة وملف الدرس')}</span></div>
              <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('خطة الدرس')}</b><span className="muted">{tr('جاهزة من البرنامج، وتُرفع مع ملف الدرس')}</span></div>
              <div className="hook-src-row"><Icon name={src ? 'check' : 'info'} size={16} /><b>{tr('ملف الدرس')}</b><span className="muted">{src || tr('لم يُرفق ملف، والخطة مبنية على ما أدخلته')}</span></div>
              <div className="hook-src-row"><Icon name="check" size={16} /><b>{tr('أمرك')}</b><span className="muted">{tr('الأمر الأصلي وحده، كما أرسلته')}</span></div>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
