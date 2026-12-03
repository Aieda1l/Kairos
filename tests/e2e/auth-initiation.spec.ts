import {expect,test,type Page,type BrowserContext} from '@playwright/test';
import {prepareFixtureUser,waitForAppHydration} from './helpers';
async function providerCalls(context:BrowserContext){
  const response=await context.request.get('/api/test-fixtures/auth-transport');
  expect(response.status()).toBe(200);
  const data=await response.json();expect(data.providerCalls).toEqual(expect.any(Number));return data.providerCalls as number;
}
async function expectIdentityGetRejected(context: BrowserContext, provider: string) {
  const response = await context.request.get('/api/auth/signin/' + provider, { maxRedirects: 0 });
  expect(response.status()).toBe(405);
  expect(response.headers().location).toBeUndefined();
  expect((await response.json()).code).toBe('AUTH_INITIATION_REQUIRES_POST');
}
async function controlledWidget(page:Page,mode:'valid'|'invalid'|'missing'|'wrong-host'|'wrong-action'){
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js*',route=>route.fulfill({contentType:'application/javascript',body:
    'window.turnstile={render:function(el,o){const p="google";const m='+JSON.stringify(mode)+';const token=m==="missing"?"":m==="invalid"?"fixture-invalid-"+crypto.randomUUID():"fixture-"+p+"-"+crypto.randomUUID()+(m==="valid"?"":"-"+m);o.callback(token);return p;},reset:function(){},remove:function(){}};'}));
}
for(const provider of ['google','microsoft'] as const){
  const label=provider==='google'?'Continue with Google':'Continue with Microsoft';
  const host=provider==='google'?'accounts.google.com':'login.microsoftonline.com';
  const slug=provider==='google'?'google':'microsoft-entra-id';
  test(provider+' valid challenge reaches controlled identity authorization',async({page,context})=>{
    // Allow the cold route request its full timeout plus the usual browser test budget.
    test.setTimeout(60_000);
    await expectIdentityGetRejected(context, slug);
    const before=await providerCalls(context);
    await controlledWidget(page,'valid');
    let calls=0;await page.route('https://'+host+'/**',route=>{calls++;return route.fulfill({contentType:'text/html',body:'Controlled identity authorization'});});
    await page.goto('/sign-in',{waitUntil:'domcontentloaded'});await waitForAppHydration(page);
    await page.getByRole('button',{name:label,exact:true}).click();
    await expect(page).toHaveURL(new RegExp('^https://'+host.replaceAll('.','\\.')+'/'),{timeout:15000});
    expect(calls).toBe(1);
    expect(await providerCalls(context)).toBeGreaterThan(before);
    const cookie=(await context.cookies('http://127.0.0.1:3000/api/auth/callback')).find(c=>c.name==='kairos.auth-attempt.'+slug);
    expect(cookie).toMatchObject({httpOnly:true,path:'/api/auth/callback'});
  });
  for(const mode of ['missing','invalid','wrong-host','wrong-action'] as const){
    test(provider+' '+mode+' challenge cannot start identity authorization',async({page,context})=>{
      const before=await providerCalls(context);
      await controlledWidget(page,mode);
      let calls=0;await page.route('https://'+host+'/**',route=>{calls++;return route.abort();});
      await page.goto('/sign-in');await waitForAppHydration(page);
      const button=page.getByRole('button',{name:label,exact:true});
      if(mode==='missing'){
        await expect(button).toBeDisabled();
        await button.evaluate(node=>{const button=node as HTMLButtonElement;button.disabled=false;button.form!.requestSubmit(button);});
      }else await button.click();
      await expect(page.getByRole('alert').filter({hasText:'Complete the verification and try again.'})).toBeVisible();
      await expect(page).toHaveURL(/\/sign-in$/);expect(calls).toBe(0);
      expect(await providerCalls(context)).toBe(before);
    });
  }
}
test('direct identity GET and POST routes cannot bypass public initiation',async({context})=>{
  const before=await providerCalls(context);
  for(const provider of ['google','microsoft-entra-id']){
    await expectIdentityGetRejected(context, provider);
    const response = await context.request.post('/api/auth/signin/' + provider, {
      maxRedirects: 0,
      headers: { origin: 'http://127.0.0.1:3000' },
      form: { 'cf-turnstile-response': '' },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).code).toBe('AUTH_CHALLENGE_FAILED');
  }
  expect(await providerCalls(context)).toBe(before);
});

test('interactive verification fills the form when it fits and stays above both sign-in buttons',async({page})=>{
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js*',route=>route.fulfill({contentType:'application/javascript',body:`
    window.turnstile={render:function(el,o){
      const frame=document.createElement('iframe');frame.title='Controlled verification '+o.action;
      frame.style.cssText='border:0;'+(o.size==='flexible'?'width:100%;min-width:300px;height:65px':'width:150px;height:140px');
      this.frame=frame;
      el.append(frame);o.callback('fixture-'+'google'+'-'+crypto.randomUUID());
      return o.action;
    },reset:function(){},remove:function(){this.frame.remove();}};
  `}));
  await page.setViewportSize({width:320,height:900});
  await page.goto('/sign-in');await waitForAppHydration(page);
  const frame=page.getByRole('group',{name:'Human verification'}).locator('iframe');
  for(const [width,height] of [[320,140],[375,65],[768,65],[1440,65],[320,140]]){
    await page.setViewportSize({width,height:900});
    await expect(frame).toHaveJSProperty('offsetHeight',height);
    for(const provider of ['Google','Microsoft']){
      const button=page.getByRole('button',{name:'Continue with '+provider,exact:true});
      await expect(button).toBeEnabled();
      const widgetBounds=await frame.boundingBox(),buttonBounds=await button.boundingBox();
      expect(widgetBounds).not.toBeNull();expect(buttonBounds).not.toBeNull();
      expect(widgetBounds!.width).toBeCloseTo(height===140?150:buttonBounds!.width);
      expect(widgetBounds!.y+widgetBounds!.height+8).toBeLessThanOrEqual(buttonBounds!.y);
      expect(widgetBounds!.x).toBeGreaterThanOrEqual(0);
      expect(widgetBounds!.x+widgetBounds!.width).toBeLessThanOrEqual(width);
      expect(await button.evaluate(el=>{const b=el.getBoundingClientRect();return el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));})).toBe(true);
    }
  }
});

test('one verification serves both identity buttons',async({page})=>{
  await controlledWidget(page,'valid');
  await page.goto('/sign-in');await waitForAppHydration(page);
  await expect(page.locator('form')).toHaveCount(1);
  await expect(page.getByRole('button',{name:'Continue with Google',exact:true})).toBeEnabled();
  await expect(page.getByRole('button',{name:'Continue with Microsoft',exact:true})).toBeEnabled();
});

test('retry resets a failed widget and restores both sign-in buttons', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js*', route => route.fulfill({
    contentType: 'application/javascript',
    body: `
      window.turnstile = {
        render(_element, options) {
          this.options = options;
          options['error-callback']();
          return 'controlled-widget';
        },
        reset(id) {
          if (id === 'controlled-widget') this.options.callback('fixture-google-' + crypto.randomUUID());
        },
        remove() {},
      };
    `,
  }));
  await page.goto('/sign-in?returnTo=%2Fsources');
  await waitForAppHydration(page);

  const google = page.getByRole('button', { name: 'Continue with Google' });
  const microsoft = page.getByRole('button', { name: 'Continue with Microsoft' });
  await expect(page.getByRole('status')).toHaveText(/verification failed/i);
  await expect(google).toBeDisabled();
  await expect(microsoft).toBeDisabled();
  await page.getByRole('button', { name: 'Retry verification' }).press('Enter');
  await expect(google).toBeEnabled();
  await expect(microsoft).toBeEnabled();
  await expect(page.locator('input[name="returnTo"]')).toHaveValue('/sources');
});

for (const failure of ['a blocked script request', 'an unavailable widget API'] as const) {
  test(`retry reloads sign-in after ${failure} and keeps the return path`, async ({ page }) => {
    let serveWidget = false;
    let failedScriptRequests = 0;
    let successfulScriptRequests = 0;
    await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js*', route => {
      if (!serveWidget) {
        failedScriptRequests += 1;
        if (failure === 'a blocked script request') return route.abort();
        return route.fulfill({ contentType: 'application/javascript', body: '' });
      }
      successfulScriptRequests += 1;
      return route.fulfill({
        contentType: 'application/javascript',
        body: `
          window.turnstile = {
            render(_element, options) {
              options.callback('fixture-google-' + crypto.randomUUID());
              return 'controlled-widget';
            },
            reset() {},
            remove() {},
          };
        `,
      });
    });
    await page.goto('/sign-in?returnTo=%2Fsources');
    await waitForAppHydration(page);

    const token = page.locator('input[name="cf-turnstile-response"]');
    await expect(page.getByRole('status')).toHaveText(/could not load human verification/i);
    expect(failedScriptRequests).toBeGreaterThan(0);
    await expect(token).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Continue with Microsoft' })).toBeDisabled();
    const signInUrl = page.url();
    const reload = page.waitForEvent('request', request => request.isNavigationRequest() && request.url() === signInUrl);
    serveWidget = true;
    await page.getByRole('button', { name: 'Retry verification' }).click();
    await reload;
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Continue with Microsoft' })).toBeEnabled();
    await expect(token).toHaveValue(/^fixture-google-/);
    await expect(page.locator('input[name="returnTo"]')).toHaveValue('/sources');
    expect(successfulScriptRequests).toBeGreaterThan(0);
  });
}

test('Open Kairos reuses the session in a new tab',async({context,page})=>{
  await prepareFixtureUser(context);
  await page.goto('/');
  await expect(page.getByRole('link',{name:'Open Kairos',exact:true})).toHaveAttribute('href','/upcoming');
  const next=await context.newPage();
  await next.goto('/');await next.getByRole('link',{name:'Open Kairos',exact:true}).click();
  await expect(next).toHaveURL('http://127.0.0.1:3000/upcoming');
});

test('an existing session bypasses sign-in and retains the safe return path',async({context,page})=>{
  await prepareFixtureUser(context);
  await page.goto('/sign-in?returnTo=/sources');
  await expect(page).toHaveURL('http://127.0.0.1:3000/sources');
});


test('narrow sign-in reserves verification space and retains the requested return path',async({page})=>{
  await page.setViewportSize({width:375,height:667});
  await controlledWidget(page,'missing');
  await page.goto('/sign-in?returnTo=%2Fsources');await waitForAppHydration(page);
  await expect(page.getByLabel('Human verification')).toBeVisible();
  await expect(page.getByRole('button',{name:'Continue with Google'})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Continue with Microsoft'})).toBeDisabled();
  await expect(page.locator('input[name="returnTo"]')).toHaveValue('/sources');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
