import { Suspense } from 'react';
import LoginClient from './LoginClient';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';

function LoginPageFallback() {
    return (
        <main className="flex min-h-screen items-center justify-center bg-background p-4">
            <Card className="w-full max-w-md">
                <CardHeader className="text-center">
                    <div className="mx-auto h-28 w-28">
                        <img src="/logo/LOGOSC.png" alt="Social Connect Logo" className="h-full w-full object-contain" />
                    </div>
                    <CardTitle className="mt-4 text-2xl font-bold">SOCIAL CONNECT</CardTitle>
                    <CardDescription>Una bandeja. Control total. Todas tus conversaciones en un solo lugar.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="email">Correo</Label>
                        <Skeleton className="h-10 w-full" />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="password">Contraseña</Label>
                        <Skeleton className="h-10 w-full" />
                    </div>
                </CardContent>
                <CardFooter className="flex flex-col gap-4">
                    <Skeleton className="h-10 w-full rounded-full" />
                    <div className="relative w-full">
                        <Separator />
                        <span className="absolute left-1/2 -translate-x-1/2 -top-2.5 bg-card px-2 text-xs text-muted-foreground">O</span>
                    </div>
                    <Skeleton className="h-10 w-full rounded-full" />
                </CardFooter>
            </Card>
        </main>
    )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginPageFallback />}>
      <LoginClient />
    </Suspense>
  );
}
