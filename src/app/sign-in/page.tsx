import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignInForm } from '@/components/sign-in-form';
import { signupsOpen } from '@/lib/accounts';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { text } from '@/lib/text';

export const metadata: Metadata = { title: text.signIn };

export default async function SignInPage() {
  if (await currentUser()) redirect('/');
  return (
    <>
      <h1>{text.signIn}</h1>
      <SignInForm intro={(await signupsOpen(db())) ? text.introOpen : text.introClosed} />
    </>
  );
}
