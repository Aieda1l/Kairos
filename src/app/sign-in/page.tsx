import type {Metadata} from "next";
import Link from "next/link";
import {Surface} from "@/components/ui/surface";
import {PageHeading} from "@/components/ui/page-heading";
import {safeReturnTo} from "@/lib/auth/return-to";
import {identitySignInFailureMessage} from '@/lib/recovery/presentation';
import {AuthInitiationForm} from "@/features/auth/auth-initiation-form";
import {redirect} from 'next/navigation';
import {AuthenticationRequiredError,requireUserScope} from '@/lib/auth/user-scope';

export const metadata:Metadata={title:"Sign in to Kairos"};

type SignInPageProps={
  searchParams:Promise<{returnTo?:string|string[];error?:string|string[]}>;
};

function first(value:string|string[]|undefined):string|null{
  if(Array.isArray(value))return value[0]??null;
  return value??null;
}

export default async function SignInPage({searchParams}:SignInPageProps){
  const params=await searchParams;
  const returnTo=safeReturnTo(first(params.returnTo),'/upcoming');
  let signedIn=false;
  try{await requireUserScope();signedIn=true;}catch(error){if(!(error instanceof AuthenticationRequiredError))throw error;}
  if(signedIn)redirect(returnTo);
  const errorCode=first(params.error);
  const errorMessage=identitySignInFailureMessage(errorCode);
  // Public site key only. Server verification never accepts widget success as proof.
  const siteKey=process.env.KAIROS_TURNSTILE_SITE_KEY??"";
  const verificationPreview=process.env.KAIROS_SIGN_IN_VERIFICATION_PREVIEW==="true";
  const description=verificationPreview
    ?"Account sign-in is unavailable in this preview. You can try human verification below."
    :"Choose the account you want to use for your Kairos identity.";

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4 py-16 sm:px-6">
      <Link href="/" className="text-sm underline underline-offset-4">← Kairos</Link>
      <Surface variant="solid" className="mt-8 px-4 py-6 sm:p-8">
      <PageHeading title="Sign in to Kairos" description={description}/>
      {errorMessage&&(
        <p role="alert" className="mt-5 rounded-lg border border-red-400/60 p-4 text-sm">
          {errorMessage}
        </p>
      )}
      <div className="mt-8 space-y-3">
        <AuthInitiationForm siteKey={siteKey} returnTo={returnTo} verificationPreview={verificationPreview}/>
      </div>
      <p className="mt-6 text-sm leading-6 text-[var(--muted)]">Calendar permissions are connected separately after sign-in.</p>
      </Surface>
    </main>
  );
}
