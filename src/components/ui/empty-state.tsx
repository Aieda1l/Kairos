import type {ReactNode} from "react";
import {Surface} from "./surface";

export function EmptyState({title,description,action}:{title:string;description?:ReactNode;action?:ReactNode}){
  return <Surface className="px-5 py-10 text-center sm:px-8"><h2 className="text-lg font-semibold">{title}</h2>{description&&<div className="mx-auto mt-2 max-w-md text-sm text-[var(--muted)]">{description}</div>}{action&&<div className="mt-5">{action}</div>}</Surface>;
}
