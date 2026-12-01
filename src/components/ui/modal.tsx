"use client";
import {useEffect,useRef,type ReactNode} from "react";

const focusable = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({open,onClose,labelledBy,label,variant,children}:{open:boolean;onClose:()=>void;labelledBy?:string;label?:string;variant:"dialog"|"sheet";children:ReactNode}) {
  const dialogRef=useRef<HTMLDialogElement>(null);
  const onCloseRef=useRef(onClose);
  onCloseRef.current=onClose;
  useEffect(()=>{
    const dialog=dialogRef.current;
    if(!open||!dialog)return;
    const trigger=document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    dialog.querySelector<HTMLElement>(focusable)?.focus();
    return ()=>{
      if(dialog.open)dialog.close();
      queueMicrotask(()=>{
        if(document.querySelector("dialog[open]"))return;
        if(trigger?.isConnected && trigger.getClientRects().length>0){trigger.focus();if(document.activeElement===trigger)return;}
        const main=document.querySelector<HTMLElement>("main");
        if(main){if(!main.hasAttribute("tabindex"))main.setAttribute("tabindex","-1");main.focus();}
      });
    };
  },[open]);
  if(!open)return null;
  return <dialog ref={dialogRef} aria-labelledby={labelledBy} aria-label={label} onCancel={event=>{event.preventDefault();onCloseRef.current();}} onMouseDown={event=>{
    if(event.target!==event.currentTarget)return;
    const bounds=event.currentTarget.getBoundingClientRect();
    const outside=event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom;
    if(outside){event.preventDefault();onCloseRef.current();}
  }} onKeyDown={event=>{
    if(event.key!=="Tab")return;
    const items=Array.from(event.currentTarget.querySelectorAll<HTMLElement>(focusable)).filter(item=>item.getClientRects().length>0);
    if(!items.length){event.preventDefault();return;}
    const first=items[0],last=items[items.length-1];
    if(event.shiftKey && document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first.focus();}
  }} className={variant==="dialog" ? "fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--foreground)] shadow-2xl backdrop:bg-black/45" : "fixed inset-y-0 left-0 m-0 h-full max-h-none w-[min(86vw,20rem)] max-w-none overflow-y-auto border-0 bg-[var(--surface)] p-4 text-[var(--foreground)] shadow-xl backdrop:bg-black/45"}>{children}</dialog>;
}
