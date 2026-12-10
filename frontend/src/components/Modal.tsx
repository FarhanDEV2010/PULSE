import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useT } from '../i18n';

export function Modal({ title, children, onClose, wide = false, className = '', eyebrow, headerAction }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean; className?: string; eyebrow?: string; headerAction?: ReactNode }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Native dialogs provide Escape and background inertness. Explicit Tab
    // wrapping below avoids a stop on the scrollable dialog in some browsers.
    // jsdom lacks these methods; its semantic markup is still unit-testable.
    element?.showModal?.();
    element?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    return () => {
      element?.close?.();
      document.body.style.overflow = previousOverflow;
      previous?.focus();
    };
  }, []);
  return <dialog ref={dialog} className={`modal ${wide ? 'modal-wide' : ''} ${className}`} aria-label={t(title)} onKeyDown={event => {
    if (event.key !== 'Tab') return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])')).filter(item => item.tabIndex >= 0 && item.getClientRects().length > 0);
    const first = items[0]; const last = items.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }} onCancel={event => { event.preventDefault(); close.current(); }} onClick={event => { if (event.target === event.currentTarget) close.current(); }}>
    <div className="modal-surface"><div className="modal-head"><div><div className="eyebrow">{eyebrow || t('PULSE WORKSPACE')}</div><h2>{t(title)}</h2></div><div className="modal-head-actions">{headerAction}<button className="icon-button" aria-label={t('Close dialog')} onClick={onClose}><X size={19} /></button></div></div>{children}</div>
  </dialog>;
}
