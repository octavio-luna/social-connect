'use client';

import { Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useUser } from '@/firebase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

function ConnectInstagramPageContent() {
  const { user } = useUser();
  const searchParams = useSearchParams();

  const backendUrl = useMemo(() => {
    return process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:8080';
  }, []);

  const status = searchParams.get('status');
  const message = searchParams.get('message');
  const reason = searchParams.get('reason');

  const isNoInstagramBusinessFallback =
    status === 'error' && reason === 'NO_INSTAGRAM_BUSINESS_ACCOUNT';

  const handleConnect = () => {
    if (!user?.uid) {
      return;
    }

    const target = new URL('/api/auth/instagram/start', backendUrl);
    target.searchParams.set('enterpriseId', user.uid);
    if (user.email) {
      target.searchParams.set('ownerEmail', user.email);
    }
    if (user.displayName) {
      target.searchParams.set('ownerDisplayName', user.displayName);
    }
    window.location.href = target.toString();
  };

  return (
    <div className="max-w-xl">
      <Card>
        <CardHeader>
          <CardTitle>Connect Instagram</CardTitle>
          <CardDescription>
            Connect your Instagram Business account (linked to a Facebook Page) to continue with channel onboarding.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {status === 'success' && (
            <Alert>
              <AlertTitle>Instagram connected</AlertTitle>
              <AlertDescription>{message ?? 'Your Instagram connection is now active.'}</AlertDescription>
            </Alert>
          )}

          {status === 'error' && (
            <Alert variant="destructive">
              <AlertTitle>Connection failed</AlertTitle>
              <AlertDescription>{message ?? 'There was a problem connecting Instagram.'}</AlertDescription>
            </Alert>
          )}

          {isNoInstagramBusinessFallback && (
            <Alert>
              <AlertTitle>Action required: switch to Instagram Professional</AlertTitle>
              <AlertDescription>
                Instagram messaging API requires a Professional account linked to a Facebook Page.
                {' '}
                <a
                  href="https://help.instagram.com/2358103564437429"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  How to switch and link accounts
                </a>
              </AlertDescription>
            </Alert>
          )}

          <Button onClick={handleConnect} disabled={!user?.uid}>
            Connect with Instagram
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ConnectInstagramPage() {
  return (
    <Suspense fallback={null}>
      <ConnectInstagramPageContent />
    </Suspense>
  );
}
