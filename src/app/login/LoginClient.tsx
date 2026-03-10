'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth, useUser, initiateEmailSignIn, initiateEmailSignUp, setDocumentNonBlocking, deleteDocumentNonBlocking, initiateGoogleSignIn } from '@/firebase';
import { getDoc, doc, serverTimestamp, getDocs, query, collection, where } from 'firebase/firestore';
import { useFirestore } from '@/firebase/provider';
import { User, sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';


type PendingInvite = {
    id: string;
    email: string;
    companyId: string;
    companyName: string;
    role: 'usuario_normal';
    createdAt: any;
}

const GoogleIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="24px" height="24px">
      <path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24s8.955,20,20,20s20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z" />
      <path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z" />
      <path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.222,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z" />
      <path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.574l6.19,5.238C39.901,36.627,44,30.638,44,24C44,22.659,43.862,21.35,43.611,20.083z" />
    </svg>
);


export default function LoginClient() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [view, setView] = useState<'login' | 'register' | 'invite' | 'complete-google-signup'>('login');
  const [error, setError] = useState('');
  const router = useRouter();
  const searchParams = useSearchParams();
  const auth = useAuth();
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();

  const [invite, setInvite] = useState<PendingInvite | null>(null);
  const [loadingInvite, setLoadingInvite] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);

  useEffect(() => {
    const inviteId = searchParams.get('inviteId');
    if (inviteId && firestore) {
        setLoadingInvite(true);
        const inviteDocRef = doc(firestore, 'pendingInvites', inviteId);
        getDoc(inviteDocRef).then(docSnap => {
            if (docSnap.exists()) {
                const inviteData = { id: docSnap.id, ...docSnap.data() } as PendingInvite;
                setInvite(inviteData);
                setEmail(inviteData.email);
                setCompanyName(inviteData.companyName);
                setView('invite');
            } else {
                setError('La invitación no es válida o ha expirado.');
            }
            setLoadingInvite(false);
        }).catch(() => {
            setError('Error al verificar la invitación.');
            setLoadingInvite(false);
        });
    } else {
        setLoadingInvite(false);
    }
  }, [searchParams, firestore]);
  

  useEffect(() => {
    if (!isUserLoading && user) {
        router.push('/dashboard');
    }
  }, [user, isUserLoading, router]);

  const handleLogin = () => {
    if (!email || !password) {
      setError('Por favor, completa todos los campos.');
      return;
    }
    setError('');
    
    initiateEmailSignIn(auth, email, password)
        .catch((err) => {
            switch (err.code) {
                case 'auth/invalid-credential':
                case 'auth/user-not-found':
                case 'auth/wrong-password':
                    setError('El correo o la contraseña no son correctos. Por favor, inténtalo de nuevo.');
                    break;
                default:
                    setError('Ocurrió un error inesperado. Por favor, inténtalo más tarde.');
                    break;
            }
        });
  };

  const handleRegister = () => {
    if (!name || !email || !password) {
        setError('Por favor, completa todos los campos.');
        return;
    }
    if (view === 'register' && !companyName) {
        setError('Por favor, introduce el nombre de tu empresa.');
        return;
    }
    if (password.length < 6) {
        setError('La contraseña debe tener al menos 6 caracteres.');
        return;
    }
    setError('');

    initiateEmailSignUp(auth, email, password)
        .then(async (userCredential) => {
            const newUser = userCredential.user;
            await updateProfile(newUser, { displayName: name });

            const userProfileDocRef = doc(firestore, 'users', newUser.uid);

            if (view === 'invite' && invite) {
                // Agent joining a company
                const agentDocRef = doc(firestore, 'customers', invite.companyId, 'agents', newUser.uid);
                const newAgent = {
                    id: newUser.uid,
                    name: name,
                    email: newUser.email,
                    role: 'usuario_normal',
                    accountStatus: 'active',
                    status: 'desactivado',
                    statusSince: serverTimestamp(),
                    activityHistory: [],
                    inviteId: invite.id,
                };
                setDocumentNonBlocking(agentDocRef, newAgent, { merge: true });

                // Create user profile for lookup, including role. The trigger will skip this user.
                setDocumentNonBlocking(userProfileDocRef, { customerId: invite.companyId, role: 'usuario_normal', email: newUser.email }, { merge: true });
                
                sessionStorage.setItem('sconnect_just_registered', 'true');

                // Delete the invite
                const inviteDocRef = doc(firestore, 'pendingInvites', invite.id);
                deleteDocumentNonBlocking(inviteDocRef);

            } else {
                // Admin creating a new company
                const newCustomer = { id: newUser.uid, name: companyName, email: newUser.email, plan: 'PRO' };
                const customerDocRef = doc(firestore, 'customers', newUser.uid);
                setDocumentNonBlocking(customerDocRef, newCustomer, { merge: true });

                const newAgent = { id: newUser.uid, name: name, email: newUser.email, role: 'admin', accountStatus: 'active', status: 'desactivado', statusSince: serverTimestamp(), activityHistory: [] };
                const agentDocRef = doc(firestore, 'customers', newUser.uid, 'agents', newUser.uid);
                setDocumentNonBlocking(agentDocRef, newAgent, { merge: true });
                
                // Create user profile for lookup. The trigger will assign the definitive role.
                setDocumentNonBlocking(userProfileDocRef, { customerId: newUser.uid, email: newUser.email }, { merge: true });

                sessionStorage.setItem('sconnect_just_registered', 'true');
            }
        })
        .catch((err) => {
            switch(err.code) {
                case 'auth/email-already-in-use':
                    setError('Este correo electrónico ya está registrado. Intenta iniciar sesión.');
                    break;
                case 'auth/invalid-email':
                    setError('El formato del correo electrónico no es válido.');
                    break;
                case 'auth/weak-password':
                    setError('La contraseña es demasiado débil. Debe tener al menos 6 caracteres.');
                    break;
                default:
                    setError('Ocurrió un error durante el registro. Inténtalo más tarde.');
                    break;
            }
        });
  };
  
    const handleGoogleSignIn = () => {
    initiateGoogleSignIn(auth)
        .then(async (result) => {
            const user = result.user;
            
            // Check if user profile already exists
            const userProfileDocSnap = await getDoc(doc(firestore, 'users', user.uid));
            if (userProfileDocSnap.exists()) {
                // Existing user, redirect will be handled by the effect hook
                return;
            }
            
            // Check if it's a demo user trying to sign in
            const devDemoDocSnap = await getDoc(doc(firestore, 'roles_dev_demo', user.uid));
            if (devDemoDocSnap.exists()) {
                return; // Existing demo user, handled by layout
            }

            // Check if user is an invited agent
            const invitesQuery = query(collection(firestore, 'pendingInvites'), where('email', '==', user.email));
            const inviteSnapshot = await getDocs(invitesQuery);

            if (!inviteSnapshot.empty) {
                const invite = { id: inviteSnapshot.docs[0].id, ...inviteSnapshot.docs[0].data() } as PendingInvite;
                
                const agentDocRef = doc(firestore, 'customers', invite.companyId, 'agents', user.uid);
                const newAgent = {
                    id: user.uid,
                    name: user.displayName || 'Agente',
                    email: user.email,
                    role: 'usuario_normal',
                    accountStatus: 'active',
                    status: 'desactivado',
                    statusSince: serverTimestamp(),
                    activityHistory: [],
                    inviteId: invite.id,
                };
                setDocumentNonBlocking(agentDocRef, newAgent, { merge: true });

                const userProfileDocRef = doc(firestore, 'users', user.uid);
                setDocumentNonBlocking(userProfileDocRef, { customerId: invite.companyId, role: 'usuario_normal', email: user.email }, { merge: true });

                deleteDocumentNonBlocking(doc(firestore, 'pendingInvites', invite.id));
                sessionStorage.setItem('sconnect_just_registered', 'true');
            } else {
                // New user via Google, needs to complete profile
                setGoogleUser(user);
                setName(user.displayName || '');
                setEmail(user.email || '');
                setView('complete-google-signup');
            }
        })
        .catch((error) => {
            // If the user closes the sign-in popup, it's not a true error.
            // We can just ignore it and do nothing.
            if (error.code === 'auth/popup-closed-by-user') {
                console.log('Google Sign-In popup closed by user.');
                return;
            }
            console.error("Google Sign-In Error:", error);
            setError('No se pudo iniciar sesión con Google. Inténtalo de nuevo.');
        });
    };

    const handleCompleteGoogleRegistration = async () => {
        if (!googleUser) return;
        if (!name.trim()) {
            setError('Por favor, introduce tu nombre.');
            return;
        }

        if (!companyName.trim()) {
            setError('Por favor, introduce el nombre de tu empresa.');
            return;
        }

        await updateProfile(googleUser, { displayName: name });

        const newCustomer = { id: googleUser.uid, name: companyName, email: googleUser.email, plan: 'PRO' };
        setDocumentNonBlocking(doc(firestore, 'customers', googleUser.uid), newCustomer, { merge: true });

        const newAgent = { id: googleUser.uid, name: name, email: googleUser.email, role: 'admin', accountStatus: 'active', status: 'desactivado', statusSince: serverTimestamp(), activityHistory: [] };
        setDocumentNonBlocking(doc(firestore, 'customers', googleUser.uid, 'agents', googleUser.uid), newAgent, { merge: true });
        
        const userProfileDocRef = doc(firestore, 'users', googleUser.uid);
        setDocumentNonBlocking(userProfileDocRef, { customerId: googleUser.uid, email: googleUser.email }, { merge: true });

        setError('');
        sessionStorage.setItem('sconnect_just_registered', 'true');
    };

    const handlePasswordReset = () => {
        if (!email) {
            setError('Por favor, introduce tu correo para restablecer la contraseña.');
            return;
        }
        setError('');
        sendPasswordResetEmail(auth, email)
            .then(() => {
                setError('¡Correo enviado! Revisa tu bandeja de entrada para restablecer tu contraseña.');
            })
            .catch((err) => {
                switch (err.code) {
                    case 'auth/user-not-found':
                        setError('No se encontró ningún usuario con este correo.');
                        break;
                    default:
                        setError('No se pudo enviar el correo de restablecimiento. Inténtalo de nuevo.');
                        break;
                }
            });
    };


  if (loadingInvite || isUserLoading) {
      return (
          <main className="flex min-h-screen items-center justify-center bg-background p-4">
              <p>Cargando...</p>
          </main>
      )
  }
  
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md rounded-2xl shadow-lg animate-in fade-in-0 zoom-in-95 duration-500">
        <CardHeader className="text-center">
            <div className="mx-auto h-28 w-28">
              <img src="/logo/LOGOSC.png" alt="Social Connect Logo" className="h-full w-full object-contain" />
            </div>
           <CardTitle className="mt-4 text-2xl font-bold">SOCIAL CONNECT</CardTitle>
           {view === 'login' && (
              <CardDescription>Una bandeja. Control total. Todas tus conversaciones en un solo lugar.</CardDescription>
           )}
            {view === 'register' && (
                <CardDescription>Crea una cuenta para tu empresa.</CardDescription>
            )}
            {view === 'invite' && (
                <CardDescription>Estás a un paso de unirte a <strong>{companyName}</strong> en Social Connect.</CardDescription>
            )}
            {view === 'complete-google-signup' && (
                <CardDescription>Confirma tus datos y dinos cómo se llama tu empresa.</CardDescription>
            )}
        </CardHeader>
        <CardContent className="space-y-4">
            {view !== 'login' && (
                 <div className="space-y-2">
                    <Label htmlFor="registerName">Tu Nombre Completo</Label>
                    <Input id="registerName" placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
            )}
            {(view === 'register' || view === 'complete-google-signup') && (
                 <div className="space-y-2">
                    <Label htmlFor="companyName">Nombre de tu Empresa</Label>
                    <Input id="companyName" placeholder="Mi Empresa S.A." value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
                </div>
            )}
            {view !== 'complete-google-signup' ? (
                <>
                    <div className="space-y-2">
                        <Label htmlFor="email">Correo</Label>
                        <Input id="email" type="email" placeholder="correo@empresa.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={view === 'invite'} />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="password">Contraseña</Label>
                        <Input id="password" type="password" placeholder="Mínimo 6 caracteres" value={password} onChange={(e) => setPassword(e.target.value)} />
                    </div>
                </>
            ) : (
                <div className="space-y-2">
                    <Label htmlFor="google-email">Correo</Label>
                    <Input id="google-email" type="email" value={email} disabled />
                </div>
            )}

             {error && (
                <Alert variant={error.startsWith('¡Correo enviado!') ? 'default' : 'destructive'}>
                    <AlertDescription className="text-center">{error}</AlertDescription>
                </Alert>
            )}
        </CardContent>
        <CardFooter className="flex flex-col gap-4">
           {view === 'login' && (
                <div className="flex w-full flex-col gap-4">
                    <Button className="w-full rounded-lg" onClick={handleLogin}>Acceder con Correo</Button>
                    <div className="relative w-full">
                        <Separator />
                        <span className="absolute left-1/2 -translate-x-1/2 -top-2.5 bg-card px-2 text-xs text-muted-foreground">O</span>
                    </div>
                    <Button variant="outline" className="w-full rounded-lg" onClick={handleGoogleSignIn}>
                        <GoogleIcon className="mr-2 h-5 w-5" /> Acceder con Google
                    </Button>
                    <div className="flex justify-between items-center text-sm w-full">
                        <Button variant="link" size="sm" className="text-muted-foreground p-0" onClick={() => { setView('register'); setError(''); }}>
                            ¿No tienes cuenta? Regístrate
                        </Button>
                         <Button variant="link" size="sm" className="text-muted-foreground p-0" onClick={handlePasswordReset}>
                            ¿Olvidaste tu contraseña?
                        </Button>
                    </div>
                </div>
           )}
           {view === 'register' && (
             <div className="flex w-full flex-col gap-4">
                <Button className="w-full rounded-lg" onClick={handleRegister}>Registrarme con Correo</Button>
                <div className="relative w-full">
                    <Separator />
                    <span className="absolute left-1/2 -translate-x-1/2 -top-2.5 bg-card px-2 text-xs text-muted-foreground">O</span>
                </div>
                <Button variant="outline" className="w-full rounded-lg" onClick={handleGoogleSignIn}>
                    <GoogleIcon className="mr-2 h-5 w-5" /> Registrarme con Google
                </Button>
                <Button variant="link" size="sm" className="text-muted-foreground" onClick={() => { setView('login'); setError(''); }}>
                    ¿Ya tienes cuenta? Inicia sesión
                </Button>
            </div>
           )}
            {view === 'invite' && (
             <div className="flex w-full flex-col gap-4">
                <Button className="w-full rounded-lg" onClick={handleRegister}>Crear cuenta y unirme</Button>
                <div className="relative w-full">
                    <Separator />
                    <span className="absolute left-1/2 -translate-x-1/2 -top-2.5 bg-card px-2 text-xs text-muted-foreground">O</span>
                </div>
                <Button variant="outline" className="w-full rounded-lg" onClick={handleGoogleSignIn}>
                    <GoogleIcon className="mr-2 h-5 w-5" /> Unirme con Google
                </Button>
             </div>
           )}
           {view === 'complete-google-signup' && (
             <div className="flex w-full gap-4">
                <Button className="w-full rounded-lg" onClick={handleCompleteGoogleRegistration}>Finalizar Registro</Button>
             </div>
           )}
        </CardFooter>
      </Card>
    </main>
  );
}
