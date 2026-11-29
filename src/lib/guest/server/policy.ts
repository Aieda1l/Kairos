import 'server-only';
import {hashRateKey,normalizeClientNetwork} from '@/lib/abuse/keys';
import {AbuseSubjectError,RateLimitedError} from '@/lib/abuse/types';
import {D1RateLimitRepository,type RateLimitWriteWindow} from '@/lib/db/d1/repositories/rate-limits';
import * as limits from '../limits';
import {reserveGuestMetadataUnits} from './metadata-budget';
import type {GuestPolicy,GuestRateSubject,GuestServerRuntime} from './types';

export function defaultGuestPolicy():GuestPolicy {
  const budget=(limit:number)=>({limit,windowSeconds:limits.GUEST_BUDGET_WINDOW_SECONDS});
  return {bootstrapNetwork:budget(limits.GUEST_BOOTSTRAP_NETWORK_BUDGET),readNetwork:budget(limits.GUEST_READ_NETWORK_BUDGET),
    readSession:budget(limits.GUEST_READ_SESSION_BUDGET),readGlobal:budget(limits.GUEST_READ_GLOBAL_BUDGET)};
}
export function guestRateKeyParts(subject:GuestRateSubject):string[] {
  switch(subject.class){
    case 'bootstrap-network':case 'read-network':{
      const network=subject.network;
      if(typeof network!=='string')throw new AbuseSubjectError();
      const address=network.startsWith('ipv4:')?network.slice(5):network.startsWith('ipv6:')&&network.endsWith('/64')?network.slice(5,-3):'';
      if(normalizeClientNetwork(address)!==network)throw new AbuseSubjectError();
      return ['guest',subject.class,network];
    }
    case 'read-session':
      // A 32-byte unpadded base64url identifier has exactly two zero pad bits.
      if(typeof subject.sessionId!=='string'||!/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(subject.sessionId))throw new AbuseSubjectError();
      return ['guest',subject.class,subject.sessionId];
    case 'read-global':return ['guest',subject.class];
    default:throw new AbuseSubjectError();
  }
}
async function consume(runtime:GuestServerRuntime,keyParts:string[],budget:GuestPolicy[keyof GuestPolicy],writeWindow:RateLimitWriteWindow,check:()=>void=()=>{}):Promise<void> {
  check();
  const keyHash=await hashRateKey(runtime.hmacKey,keyParts);
  check();
  const decision=await new D1RateLimitRepository(runtime.db).consume({keyHash,userId:null,...budget,writeWindow});
  check();
  if(!decision.allowed)throw new RateLimitedError(decision.retryAfterSeconds);
}
export async function enforceGuestBootstrapAdmission(runtime:GuestServerRuntime,network:string):Promise<void> {
  const keyParts=guestRateKeyParts({class:'bootstrap-network',network});
  const writeWindow=await reserveGuestMetadataUnits(runtime.db,'bootstrap',1);
  await consume(runtime,keyParts,runtime.guestPolicy.bootstrapNetwork,writeWindow);
}
export async function enforceGuestReadAdmission(runtime:GuestServerRuntime,{network,sessionId,check=()=>{}}:{network:string;sessionId:string;check?:()=>void}):Promise<void> {
  const networkKey=guestRateKeyParts({class:'read-network',network});
  const sessionKey=guestRateKeyParts({class:'read-session',sessionId});
  check();
  const writeWindow=await reserveGuestMetadataUnits(runtime.db,'source',3);
  await consume(runtime,networkKey,runtime.guestPolicy.readNetwork,writeWindow,check);
  await consume(runtime,sessionKey,runtime.guestPolicy.readSession,writeWindow,check);
  await consume(runtime,guestRateKeyParts({class:'read-global'}),runtime.guestPolicy.readGlobal,writeWindow,check);
}
export async function enforceGuestApprovalAdmission(runtime:GuestServerRuntime,check:()=>void=()=>{}):Promise<void> {
  check();
  const writeWindow=await reserveGuestMetadataUnits(runtime.db,'source',1);
  await consume(runtime,guestRateKeyParts({class:'read-global'}),runtime.guestPolicy.readGlobal,writeWindow,check);
}
