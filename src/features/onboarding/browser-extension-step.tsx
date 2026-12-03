"use client";
import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Alert} from '@/components/ui/alert';
import {CHROME_WEB_STORE_LISTING_URL,type FirefoxDistribution} from '@/lib/extension-distribution';
import {pingKairosExtension} from '@/features/submission-status/extension-bridge';
export function BrowserExtensionStep({distribution}:{distribution:FirefoxDistribution}){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  async function check(){setBusy(true);try{const info=await pingKairosExtension();setMessage(`Kairos Bridge detected. Canvas tab ${info.canvasTabDetected?'open':'not open'}. Gradescope tab ${info.gradescopeTabDetected?'open':'not detected'}.`);}catch{setMessage('Kairos Bridge not detected. You can continue or skip this step.');}finally{setBusy(false);}}
  return <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"><h2 className="text-lg font-semibold">Browser extension</h2>
    <p className="mt-2 text-sm text-[var(--muted)]">Kairos Bridge uses signed-in tabs in Chrome 120+ or Firefox {distribution.minimumVersion}+ to read Canvas submission status and Gradescope coursework. Canvas calendar feeds and Ed work without the extension.</p>
    <div className="mt-3 flex flex-wrap gap-x-5">
      <a className="inline-flex min-h-11 items-center underline" href={CHROME_WEB_STORE_LISTING_URL} target="_blank" rel="noreferrer">Install from the Chrome Web Store</a>
      {distribution.state==='available'&&distribution.installUrl&&<a className="inline-flex min-h-11 items-center underline" href={distribution.installUrl} target="_blank" rel="noreferrer">Install from Mozilla Add-ons</a>}
    </div>
    <Button className="mt-4" variant="secondary" disabled={busy} onClick={()=>void check()}>{busy?'Checking…':'Check extension'}</Button>{message&&<Alert className="mt-4">{message}</Alert>}
  </section>;
}
