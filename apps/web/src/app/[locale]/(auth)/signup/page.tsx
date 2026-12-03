import { redirect } from 'next/navigation';
import { SignupForm } from '@/components/auth-forms';
import { getMe } from '@/lib/server';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (await getMe()) redirect(`/${locale}`);
  return <SignupForm />;
}
