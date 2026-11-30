import {describe,expect,it} from 'vitest';
import {approvedMigrations,verifyReleaseState} from '../../scripts/lib/release-state.mjs';

const active='fedcba98-7654-3210-fedc-ba9876543210';
const candidate='01234567-89ab-cdef-0123-456789abcdef';
const sha='1'.repeat(40);
const database='22222222-2222-2222-2222-222222222222';
const env={
  CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_D1_DATABASE_ID:database,CLOUDFLARE_API_TOKEN:'synthetic',
  KAIROS_EXPECTED_ACTIVE_VERSION:active,KAIROS_VERSION_ID:candidate,GITHUB_REF:'refs/heads/main',GITHUB_SHA:sha,
};

const plain=(name:string,text:string)=>({name,type:'plain_text',text});
const flag=(text:string)=>plain('KAIROS_GUEST_ENABLED',text);
const requiredSecrets=['AUTH_SECRET','AUTH_GOOGLE_ID','AUTH_GOOGLE_SECRET','AUTH_MICROSOFT_ENTRA_ID_ID',
  'AUTH_MICROSOFT_ENTRA_ID_SECRET','GOOGLE_CALENDAR_CLIENT_ID','GOOGLE_CALENDAR_CLIENT_SECRET',
  'MICROSOFT_CALENDAR_CLIENT_ID','MICROSOFT_CALENDAR_CLIENT_SECRET','MICROSOFT_CALENDAR_TENANT',
  'KAIROS_CREDENTIAL_KEY_V1','KAIROS_TURNSTILE_SITE_KEY','KAIROS_TURNSTILE_SECRET_KEY','KAIROS_ABUSE_KEY_V1'];
const candidateBindings=[...requiredSecrets.map(name=>({name,type:'secret_text'})),
  {name:'DB',type:'d1',id:database},plain('AUTH_URL','https://mykairos.me'),plain('KAIROS_APP_URL','https://mykairos.me'),
  plain('KAIROS_ABUSE_TRUSTED_INGRESS','cloudflare'),plain('KAIROS_RELEASE_ID',sha)];

function cloud(activeFlags:unknown[],stagedFlags:unknown[]=[]){
  const called:string[]=[];
  const fetchImpl:typeof fetch=async value=>{
    const path=new URL(String(value)).pathname;
    called.push(path);
    const respond=(result:unknown)=>Response.json({success:true,result});
    if(path.endsWith('/deployments'))return respond({deployments:[{versions:[{version_id:active,percentage:100}]}]});
    if(path.endsWith('/script-settings'))return respond({logpush:false});
    if(path.endsWith('/workers/subdomain'))return respond({subdomain:'account'});
    if(path.endsWith('/query'))return respond([{success:true,results:approvedMigrations.map(name=>({name})),meta:{rows_written:0}}]);
    if(path.endsWith('/versions/'+active))return respond({id:active,resources:{bindings:activeFlags}});
    if(path.endsWith('/versions/'+candidate))return respond({id:candidate,resources:{
      bindings:[...candidateBindings,...stagedFlags],script_runtime:{compatibility_date:'2026-10-06',compatibility_flags:['nodejs_compat']},
    }});
    throw new Error('unexpected network path');
  };
  return {fetchImpl,called};
}

describe('production release guest setting',()=>{
  it.each([['true',[flag('true')]],['false',[flag('false')]],['false',[]]] as const)(
    'reports %s from the exact active production version',async(guestEnabled,flags)=>{
      const {fetchImpl,called}=cloud([...flags]);
      await expect(verifyReleaseState({phase:'baseline',env,fetchImpl})).resolves.toEqual({
        workersSubdomain:'account',guestEnabled,
      });
      expect(called.some(path=>path.endsWith('/versions/'+active))).toBe(true);
    },
  );

  it.each([[flag('TRUE')],[flag('true'),flag('false')],[{name:'KAIROS_GUEST_ENABLED',type:'secret_text'}]])(
    'rejects an ambiguous active flag',async(...flags)=>{
      const {fetchImpl}=cloud(flags);
      await expect(verifyReleaseState({phase:'baseline',env,fetchImpl})).rejects.toThrow('Release state rejected.');
    },
  );

  it.each(['staged','migrated'])('requires flag parity in %s verification',async phase=>{
    for(const enabled of ['true','false']){
      await expect(verifyReleaseState({phase,env,fetchImpl:cloud([flag(enabled)],[flag(enabled)]).fetchImpl}))
        .resolves.toMatchObject({guestEnabled:enabled});
      for(const staged of [[],[flag(enabled==='true'?'false':'true')]]){
        await expect(verifyReleaseState({phase,env,fetchImpl:cloud([flag(enabled)],staged).fetchImpl}))
          .rejects.toThrow('Release state rejected.');
      }
    }
  });
});
