"use client";
import type {ReactNode} from "react";
import {Modal} from "./modal";
export function Sheet({open,onClose,children}:{open:boolean;onClose:()=>void;children:ReactNode}){return <Modal open={open} onClose={onClose} label="Navigation" variant="sheet">{children}</Modal>;}
