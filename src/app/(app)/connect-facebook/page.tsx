'use client';

import { Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useUser } from '@/firebase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

function ConnectFacebookPageContent() {
  const { user } = useUser();
  const searchParams = useSearchParams();

  const backendUrl = useMemo(() => {
    return process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:8080';
  }, []);

  const status = searchParams.get('status');
  const message = searchParams.get('message');
  const reason = searchParams.get('reason');

  const isNoPageFallback = status === 'error' && reason === 'NO_FACEBOOK_PAGE';

  const handleConnect = () => {
    if (!user?.uid) {
      return;
    }

    const target = new URL('/api/auth/facebook/start', backendUrl);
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
          <CardTitle>Connect Facebook</CardTitle>
          <CardDescription>
            Start by connecting your Facebook account. We will use this as the base for Messenger first.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {status === 'success' && (
            <Alert>
              <AlertTitle>Facebook connected</AlertTitle>
              <AlertDescription>{message ?? 'Your Facebook connection is now active.'}</AlertDescription>
            </Alert>
          )}

          {status === 'error' && (
            <Alert variant="destructive">
              <AlertTitle>Connection failed</AlertTitle>
              <AlertDescription>{message ?? 'There was a problem connecting Facebook.'}</AlertDescription>
            </Alert>
          )}

          {isNoPageFallback && (
            <Alert>
              <AlertTitle>Action required: create a Facebook Page</AlertTitle>
              <AlertDescription>
                Messenger API works only through Facebook Pages. Create a Page first, then reconnect.
                {' '}
                <a
                  href="https://www.facebook.com/pages/create/"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  Create Page
                </a>
              </AlertDescription>
            </Alert>
          )}

          <Button onClick={handleConnect} disabled={!user?.uid}>
            Connect with Facebook
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ConnectFacebookPage() {
  return (
    <Suspense fallback={null}>
      <ConnectFacebookPageContent />
    </Suspense>
  );
}
