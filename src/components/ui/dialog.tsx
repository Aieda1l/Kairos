"use client";
import {useId,type ReactNode} from "react";
import {Button} from "./button";
import {Modal} from "./modal";
export function Dialog({open,onClose,title,children}:{open:boolean;onClose:()=>void;title:string;children:ReactNode}){
  const titleId=useId();
  return <Modal open={open} onClose={onClose} labelledBy={titleId} variant="dialog"><div className="mb-4 flex items-start justify-between gap-3"><h2 id={titleId} className="text-lg font-semibold">{title}</h2><Button variant="ghost" size="sm" onClick={onClose} aria-label="Close dialog">Close</Button></div>{children}</Modal>;
}
