import type {ReactNode} from "react";
import {AppSidebar} from "./app-sidebar";
import {MobileNav} from "./mobile-nav";
export function AppShell({children}:{children:ReactNode}){return <div className="min-h-screen lg:flex"><a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--surface)] focus:p-3 focus:text-[var(--foreground)]">Skip to content</a><AppSidebar/><div className="min-w-0 flex-1"><MobileNav/><main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl p-4 sm:p-6 lg:p-8">{children}</main></div></div>;}
