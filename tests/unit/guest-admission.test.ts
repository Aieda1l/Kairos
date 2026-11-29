import {afterEach,describe,expect,it,vi} from 'vitest';
import {openD1TestDatabase} from '../helpers/d1-test-db';
import {defaultGuestPolicy,enforceGuestReadAdmission,enforceGuestApprovalAdmission,enforceGuestBootstrapAdmission,guestRateKeyParts} from '@/lib/guest/server/policy';
import {resolveGuestServerRuntime} from '@/lib/guest/server/runtime';
import {guestRequestNetwork} from '@/lib/guest/server/request';
import {hashRateKey} from '@/lib/abuse/keys';
import type {D1PreparedStatementLike} from '@/lib/db/d1/types';

const databases:ReturnType<typeof openD1TestDatabase>[]=[];
afterEach(()=>{for(const db of databases.splice(0))db.close();});
function setup(){
  const database=openD1TestDatabase();databases.push(database);
  const fetchImpl=vi.fn<typeof fetch>();
  const env={DB:database.db,KAIROS_GUEST_ENABLED:'true',KAIROS_ABUSE_KEY_V1:Buffer.alloc(32,1).toString('base64url'),KAIROS_APP_URL:'https://kairos.example',KAIROS_ABUSE_TRUSTED_INGRESS:'cloudflare',KAIROS_TURNSTILE_SITE_KEY:'site-key',KAIROS_TURNSTILE_SECRET_KEY:'secret-key'};
  return {...database,env,runtime:resolveGuestServerRuntime(env,fetchImpl),fetchImpl};
}
function freezeDbClock(sqlite:ReturnType<typeof setup>['sqlite']){
  let now=1_800_000_000_000;
  sqlite.function('unixepoch',()=>Math.floor(now/1000));
  sqlite.function('strftime',(format:string,when:string)=>{
    if(when==='now'&&format==='%s')return String(Math.floor(now/1000));
    if(when==='now'&&format==='%f')return `00.${String(now%1000).padStart(3,'0')}`;
    throw new Error('Unexpected DB clock call');
  });
  return {advance:(ms:number)=>{now+=ms;}};
}
const network='ipv4:203.0.113.8',sessionId=Buffer.alloc(32,7).toString('base64url');
describe('anonymous guest admission',()=>{
  it('resolves only literal true, fixed independent budgets, and no account configuration',()=>{
    const {env,runtime}=setup();
    expect(runtime.guestEnabled).toBe(true);
    expect(defaultGuestPolicy()).toEqual({bootstrapNetwork:{limit:10,windowSeconds:600},readNetwork:{limit:60,windowSeconds:600},readSession:{limit:30,windowSeconds:600},readGlobal:{limit:60,windowSeconds:600}});
    expect(resolveGuestServerRuntime({...env,KAIROS_GUEST_ENABLED:'TRUE'}).guestEnabled).toBe(false);
    expect(runtime.fetchImpl).toBeTypeOf('function');
    expect(runtime.policy?.['auth-initiation']).toBeDefined();
  });
  it('honors the ten-event bootstrap network limit across existing admissions without invented users or fetch',async()=>{
    const {runtime,sqlite,fetchImpl}=setup();
    const keyHash=await hashRateKey(runtime.hmacKey,guestRateKeyParts({class:'bootstrap-network',network}));
    const insert=sqlite.prepare(`INSERT INTO abuse_rate_events
      VALUES (?, ?, NULL, unixepoch()*1000, (unixepoch()+3600)*1000)`);
    for(let i=0;i<9;i++)insert.run(`legacy-bootstrap-${i}`,keyHash);
    await enforceGuestBootstrapAdmission(runtime,network);
    await expect(enforceGuestBootstrapAdmission(runtime,network)).rejects.toMatchObject({code:'RATE_LIMITED'});
    expect(sqlite.prepare('SELECT count(*) AS n FROM abuse_rate_events WHERE user_id IS NULL').get()).toEqual({n:10});
    expect(sqlite.prepare('SELECT count(*) AS n FROM users').get()).toEqual({n:0});
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it.each(['network','session','global'] as const)('denies %s in order and retains earlier charges',async denied=>{
    const {runtime,sqlite}=setup();
    runtime.guestPolicy={bootstrapNetwork:{limit:10,windowSeconds:600},readNetwork:{limit:denied==='network'?1:10,windowSeconds:600},readSession:{limit:denied==='session'?1:10,windowSeconds:600},readGlobal:{limit:denied==='global'?1:10,windowSeconds:600}};
    await enforceGuestReadAdmission(runtime,{network,sessionId});
    const upstreamAfterDenial=vi.fn();
    await expect(enforceGuestReadAdmission(runtime,{network,sessionId}).then(upstreamAfterDenial)).rejects.toMatchObject({code:'RATE_LIMITED'});
    expect(upstreamAfterDenial).toHaveBeenCalledTimes(0);
    const count=async(subject:Parameters<typeof guestRateKeyParts>[0])=>sqlite.prepare('SELECT count(*) AS n FROM abuse_rate_events WHERE key_hash=?').get(await hashRateKey(runtime.hmacKey,guestRateKeyParts(subject)));
    expect(await count({class:'read-network',network})).toEqual({n:denied==='network'?1:2});
    expect(await count({class:'read-session',sessionId})).toEqual({n:denied==='global'?2:1});
    expect(await count({class:'read-global'})).toEqual({n:1});
    expect(sqlite.prepare('SELECT count(*) AS n FROM abuse_rate_events WHERE user_id IS NOT NULL').get()).toEqual({n:0});
  });
  it('isolates browse and approval from exhausted distributed bootstrap capacity',async()=>{
    const {runtime,sqlite,fetchImpl}=setup();
    freezeDbClock(sqlite);
    const count=()=>sqlite.prepare('SELECT count(*) AS n FROM abuse_rate_events').get();
    for(let i=1;i<=4;i++)await enforceGuestBootstrapAdmission(runtime,`ipv4:198.51.100.${i}`);
    await expect(enforceGuestBootstrapAdmission(runtime,'ipv4:198.51.100.5')).rejects.toMatchObject({code:'RATE_LIMITED'});
    expect(count()).toEqual({n:4});
    for(let i=0;i<5;i++)await enforceGuestReadAdmission(runtime,{network,sessionId});
    await enforceGuestApprovalAdmission(runtime);
    expect(count()).toEqual({n:20});
    await expect(enforceGuestReadAdmission(runtime,{network,sessionId})).rejects.toMatchObject({code:'RATE_LIMITED'});
    await expect(enforceGuestApprovalAdmission(runtime)).rejects.toMatchObject({code:'RATE_LIMITED'});
    expect(count()).toEqual({n:20});
    expect(fetchImpl).not.toHaveBeenCalled();
  });
  it('charges a full reservation when a downstream global contest denies',async()=>{
    const {runtime,sqlite}=setup();
    freezeDbClock(sqlite);
    const globalBudget=runtime.guestPolicy.readGlobal;
    runtime.guestPolicy.readGlobal={limit:1,windowSeconds:600};
    await enforceGuestReadAdmission(runtime,{network,sessionId});
    await expect(enforceGuestReadAdmission(runtime,{network,sessionId})).rejects.toMatchObject({code:'RATE_LIMITED'});
    runtime.guestPolicy.readGlobal=globalBudget;
    for(let i=0;i<10;i++)await enforceGuestApprovalAdmission(runtime);
    expect(sqlite.prepare('SELECT count(*) AS n FROM abuse_rate_events').get()).toEqual({n:15});
    await expect(enforceGuestApprovalAdmission(runtime)).rejects.toMatchObject({code:'RATE_LIMITED'});
    await expect(enforceGuestReadAdmission(runtime,{network,sessionId})).rejects.toMatchObject({code:'RATE_LIMITED'});
    expect(sqlite.prepare('SELECT count(*) AS n FROM abuse_rate_events').get()).toEqual({n:15});
  });
  it('checks cancellation before making a reservation',async()=>{
    const {runtime,sqlite}=setup();
    freezeDbClock(sqlite);
    for(let i=0;i<15;i++)await enforceGuestApprovalAdmission(runtime);
    const check=()=>{throw new Error('cancelled');};
    await expect(enforceGuestApprovalAdmission(runtime,check)).rejects.toThrow('cancelled');
    await enforceGuestApprovalAdmission(runtime);
    await expect(enforceGuestApprovalAdmission(runtime)).rejects.toMatchObject({code:'RATE_LIMITED'});
    expect(sqlite.prepare('SELECT count(*) AS n FROM abuse_rate_events').get()).toEqual({n:16});
  });
  it.each([1,2,3])('checks reservation expiry at browse contest %i',async contest=>{
    const {runtime,sqlite,db}=setup();
    const time=freezeDbClock(sqlite);
    let writes=0;
    runtime.db={...db,prepare(sql){
      const statement=db.prepare(sql);
      if(!sql.includes('INSERT INTO abuse_rate_events'))return statement;
      const wrap=(bound:D1PreparedStatementLike):D1PreparedStatementLike=>({
        bind:(...values)=>wrap(bound.bind(...values)),first:()=>bound.first(),all:()=>bound.all(),
        run:()=>{
          if(++writes===contest)time.advance(30_000);
          return bound.run();
        },
      });
      return wrap(statement);
    }};
    const upstream=vi.fn();
    await expect(enforceGuestReadAdmission(runtime,{network,sessionId}).then(upstream)).rejects.toMatchObject({code:'ABUSE_STORAGE_UNAVAILABLE'});
    expect(sqlite.prepare('SELECT count(*) AS n FROM abuse_rate_events').get()).toEqual({n:contest-1});
    expect(upstream).not.toHaveBeenCalled();
  });
  it('fails closed on storage failure before upstream work',async()=>{
    const {runtime,sqlite}=setup();sqlite.exec('DROP TABLE abuse_rate_events');
    const upstreamAfterDenial=vi.fn();
    await expect(enforceGuestReadAdmission(runtime,{network,sessionId}).then(upstreamAfterDenial)).rejects.toMatchObject({code:'ABUSE_STORAGE_UNAVAILABLE'});
    expect(upstreamAfterDenial).toHaveBeenCalledTimes(0);
  });
  it('validates internal subjects and separates guest classes from account keys',()=>{
    expect(guestRateKeyParts({class:'read-network',network})).toEqual(['guest','read-network',network]);
    expect(()=>guestRateKeyParts({class:'read-network',network:'203.0.113.8'})).toThrow();
    expect(()=>guestRateKeyParts({class:'read-session',sessionId:'browser-selected'})).toThrow();
  });
  it('uses only trusted ingress, rejects Worker forwarding and selects loopback identity on the server',()=>{
    const {runtime}=setup();
    const headers=new Headers({'cf-connecting-ip':'203.0.113.8','x-forwarded-for':'198.51.100.1'});
    expect(guestRequestNetwork(headers,runtime)).toBe(network);
    headers.set('cf-worker','');expect(()=>guestRequestNetwork(headers,runtime)).toThrow();headers.delete('cf-worker');
    expect(()=>guestRequestNetwork(headers,{...runtime,trustedIngress:'none'})).toThrow();
    expect(guestRequestNetwork(headers,{...runtime,trustedIngress:'loopback',appOrigin:'http://localhost:3000'})).toBe('ipv4:127.0.0.1');
    expect(()=>guestRequestNetwork(headers,{...runtime,trustedIngress:'loopback'})).toThrow();
  });
});
