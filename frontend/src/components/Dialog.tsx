import {useEffect,useRef,type ReactNode} from 'react';

export function Dialog({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ref.current?.showModal(); const d=ref.current; return ()=>d?.close()},[]);
  return <dialog ref={ref} className="modal" aria-label={title} onCancel={onClose} onClick={e=>{if(e.target===ref.current)onClose()}}><div className="modal-head"><h2>{title}</h2><button aria-label="Close dialog" className="icon-button" onClick={onClose}>×</button></div>{children}</dialog>
}
