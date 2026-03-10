'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@/firebase';

export default function SaasAdminRedirectPage() {
  const router = useRouter();
  const { role, isUserLoading } = useUser();

  useEffect(() => {
    if (!isUserLoading) {
      if (role === 'owner') {
        router.replace('/admin');
      } else {
        router.replace('/dashboard');
      }
    }
  }, [isUserLoading, role, router]);

  return (
    <div className="flex items-center justify-center h-full">
        <p>Redireccionando...</p>
    </div>
  );
}
