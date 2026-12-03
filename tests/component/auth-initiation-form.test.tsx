// @vitest-environment jsdom
import {act,cleanup,render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {AuthInitiationForm} from '@/features/auth/auth-initiation-form';
import type {AuthActionState,IdentityProvider} from '@/lib/auth/initiation';
const script = vi.hoisted(() => ({ fail: false }));
vi.mock('next/script', () => ({
  default: ({ onReady, onError }: { onReady: () => void; onError?: () => void }) => {
    queueMicrotask(() => (script.fail ? onError?.() : onReady()));
    return null;
  },
}));
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();script.fail=false;});
describe('shared managed auth initiation widget',()=>{
  it.each(['google','microsoft-entra-id'] as const)('uses one solved token for the selected %s button and resets after rejection',async provider=>{
    let options:Record<string,unknown>={};const reset=vi.fn(),renderWidget=vi.fn((_element,settings)=>{options=settings;return 'widget';});
    vi.stubGlobal('turnstile',{render:renderWidget,reset,remove:vi.fn()});
    const action=vi.fn<(provider:IdentityProvider,data:FormData)=>Promise<AuthActionState>>().mockResolvedValue({code:'AUTH_CHALLENGE_FAILED',message:'Try verification again.'});
    render(<AuthInitiationForm siteKey="fixture-site" returnTo="/sources" action={action}/>);
    for(const button of screen.getAllByRole('button'))expect(button).toBeDisabled();
    await waitFor(()=>expect(options.action).toBe('auth_sign_in'));
    expect(options.appearance).toBe('interaction-only');
    expect(renderWidget).toHaveBeenCalledTimes(1);
    expect(renderWidget.mock.calls[0][0]).toBe(screen.getByRole('group',{name:'Human verification'}));
    act(()=>(options.callback as (value:string)=>void)('fixture-token'));
    for(const button of screen.getAllByRole('button'))expect(button).toBeEnabled();
    await userEvent.setup().click(screen.getByRole('button',{name:provider==='google'?'Continue with Google':'Continue with Microsoft'}));
    await screen.findByRole('alert');
    expect(action).toHaveBeenCalledTimes(1);expect(action.mock.calls[0][0]).toBe(provider);
    const data=action.mock.calls[0][1];expect(data.get('cf-turnstile-response')).toBe('fixture-token');expect(data.get('returnTo')).toBe('/sources');
    expect(reset).toHaveBeenCalledWith('widget');
    for(const button of screen.getAllByRole('button'))expect(button).toBeDisabled();
  });
  it('shows the widget in the verification preview while keeping sign-in disabled after verification',async()=>{
    vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue(new DOMRect(0,0,398,0));
    let options:Record<string,unknown>={};
    vi.stubGlobal('turnstile',{render:vi.fn((_element,settings)=>{options=settings;return 'widget';}),reset:vi.fn(),remove:vi.fn()});
    render(<AuthInitiationForm siteKey="fixture-site" returnTo="/sources" verificationPreview/>);
    await waitFor(()=>expect(options.appearance).toBe('always'));
    expect(options.size).toBe('flexible');
    act(()=>(options.callback as (value:string)=>void)('fixture-token'));
    expect(screen.getByRole('status')).toHaveTextContent(/^Verification complete\.$/);
    expect(screen.getByRole('button',{name:'Continue with Google'})).toBeDisabled();
    expect(screen.getByRole('button',{name:'Continue with Microsoft'})).toBeDisabled();
  });

  it('expires the shared token for both providers',async()=>{
    let options:Record<string,unknown>={};const reset=vi.fn();
    vi.stubGlobal('turnstile',{render:vi.fn((_element,settings)=>{options=settings;return 'widget';}),reset,remove:vi.fn()});
    render(<AuthInitiationForm siteKey="fixture-site" returnTo="/sources"/>);
    await waitFor(()=>expect(options.action).toBe('auth_sign_in'));
    act(()=>(options.callback as (value:string)=>void)('fixture-token'));
    act(()=>(options['expired-callback'] as ()=>void)());
    expect(reset).toHaveBeenCalledWith('widget');
    for(const button of screen.getAllByRole('button'))expect(button).toBeDisabled();
  });

  it('offers an accessible retry after a widget error and requires a fresh token', async () => {
    let options: Record<string, unknown> = {};
    const reset = vi.fn();
    vi.stubGlobal('turnstile', {
      render: vi.fn((_element, settings) => { options = settings; return 'widget'; }),
      reset,
      remove: vi.fn(),
    });

    render(<AuthInitiationForm siteKey="fixture-site" returnTo="/sources" />);
    await waitFor(() => expect(options.action).toBe('auth_sign_in'));
    act(() => (options.callback as (value: string) => void)('first-token'));
    act(() => (options['error-callback'] as () => void)());

    expect(screen.getByRole('status')).toHaveTextContent(/verification failed/i);
    const google = screen.getByRole('button', { name: 'Continue with Google' });
    const microsoft = screen.getByRole('button', { name: 'Continue with Microsoft' });
    expect(google).toBeDisabled();
    expect(microsoft).toBeDisabled();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Retry verification' }));
    expect(reset).toHaveBeenCalledOnce();
    expect(reset).toHaveBeenCalledWith('widget');
    expect(google).toBeDisabled();
    expect(microsoft).toBeDisabled();
    act(() => (options.callback as (value: string) => void)('fresh-token'));
    expect(google).toBeEnabled();
    expect(microsoft).toBeEnabled();
  });

  it.each(['script load', 'widget initialization'] as const)(
    'offers an accessible retry after failed %s',
    async failure => {
      if (failure === 'script load') script.fail = true;
      render(<AuthInitiationForm siteKey="fixture-site" returnTo="/sources" />);

      await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/could not load human verification/i));
      expect(screen.getByRole('button', { name: 'Retry verification' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Continue with Microsoft' })).toBeDisabled();
    },
  );
});
it('shows an unavailable state when the public widget configuration is blank',()=>{
  render(<AuthInitiationForm siteKey="  " returnTo="/sources"/>);
  expect(screen.getByRole('status')).toHaveTextContent(/verification is unavailable/i);
  expect(screen.queryByRole('group',{name:'Human verification'})).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Continue with Google'})).toBeDisabled();
});
