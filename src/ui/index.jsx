import React, { useEffect, useState } from 'react';
import Icon from './Icon.jsx';
import { useTheme } from '../state/theme.jsx';

export const cx = (...a) => a.filter(Boolean).join(' ');

export function Card({ className, children, ...p }) { return <section className={cx('glass card', className)} {...p}>{children}</section>; }

export function SectionTitle({ n, icon, children }) {
  return <div className="section-title">{n ? <span className="num">{n}</span> : icon ? <Icon name={icon} size={19} /> : null}{children}</div>;
}

export function Field({ label, children, className }) { return <div className={cx('field', className)}>{label && <label>{label}</label>}{children}</div>; }
export const Input = React.forwardRef((p, ref) => <input ref={ref} className="input" {...p} />);
export function PasswordInput({ label = 'كلمة المرور', ...p }) {
  const [show, setShow] = React.useState(false);
  return (
    <div className="pw-wrap">
      <input className="input" {...p} type={show ? 'text' : 'password'} />
      <button type="button" className="pw-eye" aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} aria-pressed={show} title={show ? 'إخفاء' : 'إظهار'} onClick={() => setShow((v) => !v)}><Icon name={show ? 'eyeoff' : 'eye'} size={19} /></button>
    </div>
  );
}
export const Textarea = (p) => <textarea className="textarea" {...p} />;
export function Select({ children, ...p }) { return <div className="select"><select {...p}>{children}</select><Icon name="chevron" size={17} /></div>; }

export function Button({ variant, size, icon, children, className, ...p }) {
  return <button type="button" className={cx('btn', variant, size, className)} {...p}>{icon && <Icon name={icon} size={size === 'sm' ? 16 : 19} />}{children}</button>;
}
export function IconButton({ icon, label, className, ...p }) {
  return <button type="button" className={cx('btn icon', className)} aria-label={label} title={label} {...p}><Icon name={icon} size={20} /></button>;
}
export function Chip({ on, icon, children, ...p }) {
  return <button type="button" aria-pressed={!!on} className={cx('chip', on && 'on')} {...p}>{icon && <Icon name={icon} size={17} />}{children}</button>;
}
export function Badge({ tone, icon, children }) { return <span className={cx('badge', tone)}>{icon && <Icon name={icon} size={13} strokeWidth={2.4} />}{children}</span>; }
export function Notice({ icon = 'info', children }) { return <div className="notice"><Icon name={icon} size={18} />{<div>{children}</div>}</div>; }
export function Empty({ icon, children }) { return <div className="empty"><div className="ic-wrap"><Icon name={icon} size={30} /></div>{children}</div>; }
export function Spinner() { return <span className="spinner" aria-label="loading" />; }

export function Modal({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="glass modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ marginBottom: 14 }}><h3 className="grow" style={{ fontSize: 18 }}>{title}</h3><IconButton icon="close" label="إغلاق" onClick={onClose} /></div>
        {children}
      </div>
    </div>
  );
}

export function Logo({ size = 52 }) {
  return <div className="logo" style={{ width: size, height: size }}><img src="/avatar.jpg" alt="إسماعيل مصطفى" width="480" height="480" decoding="async" /></div>;
}

export function ThemeToggle({ className }) {
  const { theme, toggle } = useTheme();
  return <IconButton className={className} icon={theme === 'night' ? 'sun' : 'moon'} label={theme === 'night' ? 'الوضع النهاري' : 'الوضع الليلي'} onClick={toggle} />;
}

export function Glows() { return <div className="glows"><div className="glow g1" /><div className="glow g2" /><div className="glow g3" /></div>; }

/* زر خروج مع تأكيد قبل تنفيذ الخروج */
export function LogoutButton({ onConfirm, className, children, icon = true, ...p }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-label="تسجيل الخروج" title="تسجيل الخروج" {...p}>
        {icon && <Icon name="logout" size={20} />}{children}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="تسجيل الخروج">
        <div className="stack">
          <p>هل أنت متأكد من الخروج؟</p>
          <div className="row">
            <Button variant="danger" icon="logout" onClick={() => { setOpen(false); onConfirm(); }}>نعم، خروج</Button>
            <Button onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
