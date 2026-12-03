"use client";

import Script from "next/script";
import {useActionState,useCallback,useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import type {AuthActionState,IdentityProvider} from "@/lib/auth/initiation";
import {submitPublicSignIn} from './submit-public-sign-in';
import {PUBLIC_AUTH_CHALLENGE_ACTION} from '@/lib/auth/challenge-action';

type Turnstile={render:(element:HTMLElement,options:Record<string,unknown>)=>string;reset:(id:string)=>void;remove:(id:string)=>void};
function widget():Turnstile|undefined{return (window as unknown as {turnstile?:Turnstile}).turnstile;}

export function AuthInitiationForm({siteKey,returnTo,action,verificationPreview=false}:{
  siteKey:string;returnTo:string;verificationPreview?:boolean;
  action?:(provider:IdentityProvider,data:FormData)=>Promise<AuthActionState>;
}){
  const element=useRef<HTMLDivElement>(null),id=useRef<string|null>(null);
  const [ready,setReady]=useState(false),[token,setToken]=useState("");
  const [failure, setFailure] = useState<'load' | 'widget' | null>(null);
  const configured=siteKey.trim().length>0;
  const refresh=useCallback(()=>{setToken("");if(id.current)widget()?.reset(id.current);},[]);
  const handleLoadError = useCallback(() => {
    setToken('');
    setFailure('load');
  }, []);
  const handleReady = useCallback(() => {
    if (typeof widget()?.render === 'function') setReady(true);
    else handleLoadError();
  }, [handleLoadError]);

  function retryVerification() {
    const api = widget();
    if (failure === 'widget' && id.current && api) {
      try {
        setFailure(null);
        api.reset(id.current);
        return;
      } catch {
        // Reload when the existing widget can no longer be reset.
      }
    }
    window.location.reload();
  }

  const [state,submit,pending]=useActionState(async(_previous:AuthActionState|null,data:FormData)=>{
    if(verificationPreview)return {code:'PREVIEW_SIGN_IN_UNAVAILABLE',message:'Account sign-in is unavailable in this preview.'};
    const providers=data.getAll('provider'),provider=providers[0];
    if(providers.length!==1||(provider!=='google'&&provider!=='microsoft-entra-id'))return {code:'AUTH_PROVIDER_INVALID',message:'Choose a sign-in provider and try again.'};
    try{return await (action?action(provider,data):submitPublicSignIn(provider,data,{fetch:(...args)=>window.fetch(...args),navigate:url=>window.location.assign(url),origin:window.location.origin}));}finally{refresh();}
  },null);
  useEffect(()=>{
    const api = widget();
    const container = element.current;
    if (!configured || !ready || !container || !api) return;

    let currentSize: 'compact' | 'flexible' | undefined;
    let active = true;
    let resizeFrame: number | undefined;

    const removeWidget = () => {
      if (!id.current) return;
      api.remove(id.current);
      id.current = null;
    };

    const renderWidget = () => {
      // Cloudflare's horizontal widget requires at least 300 CSS pixels.
      const size = container.getBoundingClientRect().width >= 300 ? 'flexible' : 'compact';
      if (size === currentSize) return;
      if (currentSize) {
        removeWidget();
        setToken('');
        setFailure(null);
      }
      currentSize = size;

      try {
        id.current = api.render(container, {
          sitekey: siteKey,
          action: PUBLIC_AUTH_CHALLENGE_ACTION,
          appearance: verificationPreview ? 'always' : 'interaction-only',
          size,
          'response-field': false,
          callback: (value: string) => { setFailure(null); setToken(value); },
          'expired-callback': refresh,
          'error-callback': () => { setToken(''); setFailure('widget'); },
          'timeout-callback': refresh,
        }) || null;
      } catch {
        // A failed render leaves no widget to reset.
      }
      if (!id.current) {
        queueMicrotask(() => {
          if (active && !id.current) handleLoadError();
        });
      }
    };

    renderWidget();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      if (resizeFrame !== undefined) return;
      // Replacing the iframe changes the observed container's height.
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = undefined;
        renderWidget();
      });
    });
    observer?.observe(container);
    return () => {
      active = false;
      observer?.disconnect();
      if (resizeFrame !== undefined) cancelAnimationFrame(resizeFrame);
      removeWidget();
    };
  },[configured,ready,refresh,siteKey,handleLoadError,verificationPreview]);

  let status = verificationPreview ? 'Complete the verification check.' : 'Complete verification to continue.';
  if (!configured) status = 'Human verification is unavailable. Please try again later.';
  else if (failure === 'load') status = 'Could not load human verification.';
  else if (failure === 'widget') status = 'Verification failed. Please try again.';
  else if (token) status = verificationPreview ? 'Verification complete.' : 'Verification complete. Choose either sign-in provider.';
  const signInDisabled=verificationPreview||!token||pending;

  return <form action={submit} className="@container space-y-3">
    {configured&&<Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={handleReady} onError={handleLoadError}/>}
    {!verificationPreview&&<input type="hidden" name="cf-turnstile-response" value={token}/>}
    <input type="hidden" name="returnTo" value={returnTo}/>
    {configured&&<div ref={element} role="group" aria-label="Human verification" className="relative min-h-[140px] w-full @min-[300px]:min-h-[65px] [&_iframe]:mx-auto [&_iframe]:block"/>}
    <p role="status" className={failure ? 'text-sm text-[var(--danger)]' : 'text-sm text-[var(--muted)]'}>{status}</p>
    {failure&&<Button className="w-full" type="button" variant="secondary" onClick={retryVerification}>Retry verification</Button>}
    {state&&<p role="alert" className="text-sm text-[var(--danger)]">{state.message}</p>}
    <Button className="w-full" type="submit" name="provider" value="google" disabled={signInDisabled}>Continue with Google</Button>
    <Button className="w-full" type="submit" name="provider" value="microsoft-entra-id" variant="secondary" disabled={signInDisabled}>Continue with Microsoft</Button>
    {pending&&<p role="status" className="text-sm">Signing in…</p>}
  </form>;
}
