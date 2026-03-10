'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Terminal, CalendarCheck, Clock, AlertCircle, CheckCircle, Trash2, LogIn, LogOut, MessageSquare, Send, Coffee, UserCheck, MoreHorizontal, UserPlus, Users, Shield } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useUser, useFirestore, useCollection, useDoc, useMemoFirebase, updateDocumentNonBlocking, addDocumentNonBlocking, deleteDocumentNonBlocking, setDocumentNonBlocking } from '@/firebase';
import { collection, doc, query, where, serverTimestamp } from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';
import type { Agent, AgentStatus, ActivityLog, Schedule, PendingInvite } from '@/lib/types';


const PLAN_LIMITS: { [key: string]: number } = {
    BASIC: 1,
    GROWTH: 3,
    PRO: 5,
};

const WEEK_DAYS = [
    { id: 'L', label: 'L' }, { id: 'M', label: 'M' }, { id: 'X', label: 'X' },
    { id: 'J', label: 'J' }, { id: 'V', label: 'V' }, { id: 'S', label: 'S' }, { id: 'D', label: 'D' }
];

const timeSlots = Array.from({ length: 48 }, (_, i) => {
    const hours = Math.floor(i / 2);
    const minutes = (i % 2) * 30;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
});

export default function AgentsPage() {
    const { user, role, isUserLoading } = useUser();
    const firestore = useFirestore();
    
    const statusConfig: Record<AgentStatus, { label: string; dotClassName: string }> = {
        activo: { label: 'Activo', dotClassName: 'bg-green-500' },
        desactivado: { label: 'Inactivo', dotClassName: 'bg-gray-500' },
        lunch: { label: 'Almuerzo', dotClassName: 'bg-yellow-500' },
        break1: { label: 'Break 1', dotClassName: 'bg-orange-500' },
        break2: { label: 'Break 2', dotClassName: 'bg-orange-500' },
        personal_time: { label: 'Tiempo Personal', dotClassName: 'bg-purple-500' },
    };

    const userProfileDocRef = useMemoFirebase(() => user ? doc(firestore, 'users', user.uid) : null, [user, firestore]);
    const { data: userProfile, isLoading: isUserProfileLoading } = useDoc<{ customerId: string }>(userProfileDocRef);

    const customerDocRef = useMemoFirebase(() => userProfile?.customerId ? doc(firestore, 'customers', userProfile.customerId) : null, [userProfile]);
    const { data: customerData } = useDoc(customerDocRef);

    const agentsCollectionRef = useMemoFirebase(() => {
        if (!userProfile?.customerId || role !== 'admin') return null;
        return collection(firestore, 'customers', userProfile.customerId, 'agents');
    }, [userProfile, role, firestore]);
    const { data: agents, isLoading: isLoadingAgents } = useCollection<Agent>(agentsCollectionRef);

    const pendingInvitesQuery = useMemoFirebase(() => {
        if (!userProfile?.customerId || role !== 'admin') return null;
        return query(collection(firestore, 'pendingInvites'), where('companyId', '==', userProfile.customerId));
    }, [userProfile, role, firestore]);
    const { data: pendingInvites, isLoading: isLoadingInvites } = useCollection<PendingInvite>(pendingInvitesQuery);

    const [limitReached, setLimitReached] = useState(false);
    const [agentLimit, setAgentLimit] = useState(PLAN_LIMITS.GROWTH);
    const [inviteEmail, setInviteEmail] = useState('');
    
    const [currentTime, setCurrentTime] = useState(new Date());
    const [historyAgent, setHistoryAgent] = useState<Agent | null>(null);
    const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
    const [schedules, setSchedules] = useState<Record<string, Schedule>>({});
    const [editingSchedules, setEditingSchedules] = useState<Record<string, Schedule>>({});
    const { toast } = useToast();
    
    const [agentToDelete, setAgentToDelete] = useState<Agent | null>(null);
    const [deleteAlertOpen, setDeleteAlertOpen] = useState(false);

    useEffect(() => {
        document.title = 'Agentes | Social Connect';
    }, []);

    useEffect(() => {
        if (customerData) {
            const planUpper = (customerData.plan || 'GROWTH').toUpperCase();
            const extraAgents = customerData.extraAgents || 0;
            const limit = (PLAN_LIMITS[planUpper as keyof typeof PLAN_LIMITS] || Infinity) + extraAgents;
            setAgentLimit(limit);
        }
    }, [customerData]);

    useEffect(() => {
        if (agents && agents.length > 0) {
            const agentSchedules = agents.reduce((acc, agent) => {
                if (agent.schedule) {
                    acc[agent.id] = agent.schedule;
                }
                return acc;
            }, {} as Record<string, Schedule>);
            setSchedules(agentSchedules);
        }
    }, [agents]);

    useEffect(() => {
        const activeAgentsCount = (agents || []).filter(a => a.accountStatus !== 'inactive').length;
        setLimitReached(activeAgentsCount >= agentLimit);
    }, [agents, agentLimit]);

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);
    
    const handleInvite = () => {
        if (!inviteEmail || !inviteEmail.includes('@')) {
            toast({ variant: 'destructive', title: 'Email inválido' });
            return;
        }
        if (limitReached) {
            toast({ variant: 'destructive', title: 'Límite de agentes alcanzado' });
            return;
        }
        if (!userProfile?.customerId || !customerData || !firestore) {
            toast({ variant: 'destructive', title: 'Error de autenticación' });
            return;
        }
        
        const invitesCollection = collection(firestore, 'pendingInvites');
        addDocumentNonBlocking(invitesCollection, {
            email: inviteEmail.toLowerCase(),
            companyId: userProfile.customerId,
            companyName: customerData.name,
            role: 'agent',
            createdAt: serverTimestamp()
        });

        setInviteEmail('');
        toast({ title: 'Invitación Enviada', description: `${inviteEmail} ha sido invitado a unirse.` });
    };

    const handleCancelInvite = (inviteId: string) => {
        if (!firestore) return;
        const inviteDocRef = doc(firestore, 'pendingInvites', inviteId);
        deleteDocumentNonBlocking(inviteDocRef);
        toast({ variant: 'destructive', title: 'Invitación cancelada' });
    };

    const handleScheduleDialogOpen = () => {
        setEditingSchedules(JSON.parse(JSON.stringify(schedules)));
        setScheduleDialogOpen(true);
    };

    const handleSaveSchedules = () => {
        if (!agentsCollectionRef) return;
        
        Object.keys(editingSchedules).forEach(agentId => {
            const agentDocRef = doc(agentsCollectionRef, agentId);
            const scheduleData = editingSchedules[agentId];
            updateDocumentNonBlocking(agentDocRef, { schedule: scheduleData });
        });

        setScheduleDialogOpen(false);
        toast({ title: 'Horarios guardados', description: 'Los horarios de los agentes han sido actualizados.' });
    };
    
    const handleScheduleChange = (agentId: string, field: keyof Schedule, value: any) => {
        setEditingSchedules(prev => {
            const newSchedules = { ...prev };
            if (!newSchedules[agentId]) {
                newSchedules[agentId] = { days: [], startTime: '09:00', endTime: '17:00' };
            }
            (newSchedules[agentId] as any)[field] = value;
            return newSchedules;
        });
    };

    const handleDayToggle = (agentId: string, day: string) => {
        setEditingSchedules(prev => {
            const agentSchedule = prev[agentId] || { days: [], startTime: '09:00', endTime: '17:00' };
            const currentDays = agentSchedule.days || [];
            const newDays = currentDays.includes(day) ? currentDays.filter(d => d !== day) : [...currentDays, day];
            return { ...prev, [agentId]: { ...agentSchedule, days: newDays } };
        });
    };

    const formatDuration = (ms: number) => {
        if (ms < 0) ms = 0;
        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
        const minutes = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
        const seconds = (totalSeconds % 60).toString().padStart(2, '0');
        return `${hours}:${minutes}:${seconds}`;
    };
    
    const handleStatusChange = (agentId: string, newStatus: AgentStatus) => {
        if (!agentsCollectionRef) return;
        
        const agentDocRef = doc(agentsCollectionRef, agentId);
        const newHistoryEntry = {
            activity: `Estado cambiado a ${statusConfig[newStatus].label}`,
            timestamp: new Date()
        };

        const currentAgent = (agents || []).find(a => a.id === agentId);
        if (!currentAgent) return;
        
        const sanitizedHistory = (currentAgent.activityHistory || []).map(log => {
            if (log.timestamp && typeof log.timestamp.toDate === 'function' && !('nanoseconds' in log.timestamp)) {
                return { ...log, timestamp: log.timestamp.toDate() };
            }
            return log;
        });

        const updatedData = {
            status: newStatus,
            statusSince: serverTimestamp(),
            activityHistory: [newHistoryEntry, ...sanitizedHistory.filter(item => item.activity.toLowerCase().includes('estado cambiado') || item.activity.toLowerCase().includes('sesión'))]
        };
        
        updateDocumentNonBlocking(agentDocRef, updatedData);
    };
    
    const handleDeleteAgent = () => {
        if (!agentToDelete || !userProfile?.customerId || !firestore) {
            toast({ variant: 'destructive', title: 'Error', description: 'No se pudo eliminar el agente.' });
            return;
        };
        
        const agentDocRef = doc(firestore, 'customers', userProfile.customerId, 'agents', agentToDelete.id);
        deleteDocumentNonBlocking(agentDocRef);
        
        toast({
            variant: 'destructive',
            title: 'Agente Eliminado',
            description: `${agentToDelete.name} ha sido eliminado del equipo.`,
        });

        setDeleteAlertOpen(false);
        setAgentToDelete(null);
    };
    
    const handleReactivateAgent = (agentId: string) => {
        if (!agentsCollectionRef) return;
        if (limitReached) {
            toast({
                variant: 'destructive',
                title: 'Límite de Agentes Alcanzado',
                description: 'Mejora tu plan o compra más licencias para reactivar a este agente.'
            });
            return;
        }
        const agentDocRef = doc(agentsCollectionRef, agentId);
        updateDocumentNonBlocking(agentDocRef, { accountStatus: 'active' });
        toast({ title: 'Agente Reactivado', description: 'El agente ha recuperado el acceso a la plataforma.' });
    };

    const getAgentStatusSince = (agent: Agent) => {
        if (agent.statusSince && typeof agent.statusSince.toDate === 'function') {
            return agent.statusSince.toDate();
        }
        return new Date();
    }
    
    const getActivityLogTimestamp = (log: ActivityLog) => {
        if (log.timestamp && typeof log.timestamp.toDate === 'function') {
            return log.timestamp.toDate();
        }
        return new Date();
    }

    const getActivityIcon = (activity: string) => {
        const lowerActivity = activity.toLowerCase();
        if (lowerActivity.includes('sesión iniciada') || lowerActivity.includes('activo')) return <UserCheck className="h-5 w-5 text-green-500" />;
        if (lowerActivity.includes('almuerzo') || lowerActivity.includes('break')) return <Coffee className="h-5 w-5 text-orange-500" />;
        if (lowerActivity.includes('sesión cerrada') || lowerActivity.includes('inactivo')) return <LogOut className="h-5 w-5 text-red-500" />;
        return <Clock className="h-5 w-5 text-muted-foreground" />;
    };
    
    const activeAgentsCount = (agents || []).filter(a => a.accountStatus !== 'inactive').length;

    if (isUserLoading || isUserProfileLoading) {
        return (
            <div className="flex flex-col gap-6">
                <div className="flex items-center justify-between">
                    <div className="space-y-1">
                        <h1 className="text-2xl font-bold tracking-tight">Gestión de Agentes</h1>
                        <p className="text-muted-foreground">
                            Gestiona tu equipo, horarios y supervisa la actividad.
                        </p>
                    </div>
                     <Skeleton className="h-10 w-48" />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2">
                        <Card>
                            <CardHeader>
                                <CardTitle><Skeleton className="h-6 w-40" /></CardTitle>
                                <CardDescription><Skeleton className="h-4 w-64" /></CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Skeleton className="h-48 w-full" />
                            </CardContent>
                        </Card>
                    </div>
                    <Card>
                        <CardHeader>
                             <CardTitle><Skeleton className="h-6 w-32" /></CardTitle>
                             <CardDescription><Skeleton className="h-4 w-48" /></CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4">
                            <Skeleton className="h-10 w-full" />
                             <Skeleton className="h-10 w-full" />
                        </CardContent>
                    </Card>
                </div>
            </div>
        );
    }

    if (role === 'owner') {
        return (
            <div className="flex h-full items-center justify-center">
                <Card className="w-full max-w-lg p-8 text-center">
                    <CardHeader>
                        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                            <Shield className="h-8 w-8 text-primary" />
                        </div>
                        <CardTitle>Vista de Propietario</CardTitle>
                        <CardDescription>
                            Esta página es para que los administradores de empresas gestionen a sus propios agentes.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <p className="mb-4 text-muted-foreground">Como propietario de la plataforma, puedes supervisar a todos los clientes y sus equipos desde el Panel de Administración general.</p>
                        <Button asChild>
                            <Link href="/admin">Ir al Panel de Administración</Link>
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6">
            <AlertDialog open={deleteAlertOpen} onOpenChange={setDeleteAlertOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás seguro de que quieres eliminar a este agente?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción no se puede deshacer. Se eliminará permanentemente a <span className="font-bold">{agentToDelete?.name}</span> del equipo y se revocará su acceso.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setAgentToDelete(null)}>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteAgent} className="bg-destructive hover:bg-destructive/90">
                            Sí, eliminar agente
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <div className="flex items-center justify-between">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold tracking-tight">Gestión de Agentes</h1>
                    <p className="text-muted-foreground">
                        Gestiona tu equipo, horarios y supervisa la actividad.
                    </p>
                </div>
                 <Button onClick={handleScheduleDialogOpen}>
                    <CalendarCheck className="mr-2 h-4 w-4" />
                    Configurar Horarios
                </Button>
            </div>
             {limitReached && (
                 <Alert variant="destructive" className="border-orange-500/50 text-orange-700 dark:text-orange-400 [&>svg]:text-orange-700 dark:[&>svg]:text-orange-400">
                    <Terminal className="h-4 w-4" />
                    <AlertTitle>Límite de Agentes Activos Alcanzado</AlertTitle>
                    <AlertDescription>
                        Has alcanzado el límite de {agentLimit} agentes activos para tu plan. Puedes desactivar un agente o <Link href="/settings" className="font-semibold underline">compra más licencias</Link>.
                    </AlertDescription>
                </Alert>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Equipo ({activeAgentsCount}/{agentLimit})</CardTitle>
                            <CardDescription>Supervisa el estado y la actividad de tus agentes.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="border rounded-lg">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Agente</TableHead>
                                            <TableHead>Puntualidad</TableHead>
                                            <TableHead>Estado</TableHead>
                                            <TableHead>Duración</TableHead>
                                            <TableHead className="text-right">Acciones</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {isLoadingAgents ? (
                                            Array.from({ length: 3 }).map((_, index) => (
                                                <TableRow key={index}>
                                                    <TableCell><Skeleton className="h-10 w-48" /></TableCell>
                                                    <TableCell><Skeleton className="h-6 w-24" /></TableCell>
                                                    <TableCell><Skeleton className="h-9 w-48" /></TableCell>
                                                    <TableCell><Skeleton className="h-5 w-20" /></TableCell>
                                                    <TableCell className="text-right"><Skeleton className="h-9 w-10 ml-auto" /></TableCell>
                                                </TableRow>
                                            ))
                                        ) : (agents || []).length === 0 ? (
                                             <TableRow>
                                                <TableCell colSpan={5} className="h-48 text-center">
                                                    <div className="flex flex-col items-center gap-4">
                                                        <div className="p-3 bg-muted rounded-full border-2 border-dashed">
                                                             <Users className="h-8 w-8 text-muted-foreground" />
                                                        </div>
                                                        <div className="space-y-1">
                                                            <p className="font-semibold">Aún no tienes un equipo</p>
                                                            <p className="text-muted-foreground text-sm">Invita a tu primer agente para empezar a colaborar.</p>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            (agents || []).map((agent) => (
                                                <TableRow key={agent.id} className={cn(agent.accountStatus === 'inactive' && 'opacity-50 bg-muted/30')}>
                                                    <TableCell>
                                                        <div className="font-medium">{agent.name}</div>
                                                        <div className="flex items-center gap-2">
                                                            <div className="text-sm text-muted-foreground">{agent.email}</div>
                                                            {agent.accountStatus === 'inactive' && (
                                                                <Badge variant="outline" className="text-xs border-dashed border-destructive/50 text-destructive">Inactivo</Badge>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        {agent.punctuality ? (
                                                            <div className='flex items-center gap-2'>
                                                                {agent.punctuality.status === 'on-time' && <CheckCircle className="h-4 w-4 text-green-500" />}
                                                                {agent.punctuality.status === 'late' && <AlertCircle className="h-4 w-4 text-red-500" />}
                                                                {agent.punctuality.status === 'off-day' && <Clock className="h-4 w-4 text-muted-foreground" />}
                                                                {agent.punctuality.status === 'pending-action' && <Clock className="h-4 w-4 text-yellow-500" />}
                                                                <div className="text-xs">
                                                                    {agent.punctuality.status === 'on-time' && <span className='font-medium text-green-600'>A tiempo</span>}
                                                                    {agent.punctuality.status === 'late' && <span className='font-medium text-red-600'>Tarde</span>}
                                                                    {agent.punctuality.status === 'off-day' && <span className='text-muted-foreground'>Día libre</span>}
                                                                    {agent.punctuality.status === 'pending-action' && <span className='font-medium text-yellow-600'>Pendiente</span>}
                                                                    {agent.punctuality.loginDiffMinutes !== undefined && <p className="text-muted-foreground">{agent.punctuality.loginDiffMinutes > 0 ? `+${agent.punctuality.loginDiffMinutes} min` : `${agent.punctuality.loginDiffMinutes} min`}</p>}
                                                                </div>
                                                            </div>
                                                        ) : <span className="text-xs text-muted-foreground">Sin horario</span>}
                                                    </TableCell>
                                                    <TableCell>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button variant="outline" size="sm" className="w-48 justify-start capitalize" disabled={!agent.status || agent.accountStatus === 'inactive'}>
                                                                    {agent.status ? <>
                                                                        <span className={cn("h-2 w-2 rounded-full mr-2", statusConfig[agent.status]?.dotClassName)}></span>
                                                                        {statusConfig[agent.status]?.label || agent.status}
                                                                    </> : <Skeleton className="w-24 h-5" />}
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent>
                                                                {(Object.keys(statusConfig) as AgentStatus[]).map(status => (
                                                                    <DropdownMenuItem key={status} onSelect={() => handleStatusChange(agent.id, status)}>
                                                                        <span className={cn("h-2 w-2 rounded-full mr-2", statusConfig[status].dotClassName)}></span>
                                                                        {statusConfig[status].label}
                                                                    </DropdownMenuItem>
                                                                ))}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </TableCell>
                                                    <TableCell>
                                                        {agent.statusSince ?
                                                            <span className="font-mono text-sm">{formatDuration(currentTime.getTime() - getAgentStatusSince(agent).getTime())}</span>
                                                            : <Skeleton className="w-20 h-5" />
                                                        }
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                                                    <MoreHorizontal className="h-4 w-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                {agent.accountStatus === 'inactive' ? (
                                                                    <DropdownMenuItem onSelect={() => handleReactivateAgent(agent.id)} disabled={limitReached}>
                                                                        <CheckCircle className="mr-2 h-4 w-4" />
                                                                        Reactivar Agente
                                                                    </DropdownMenuItem>
                                                                ) : (
                                                                    <>
                                                                        <DropdownMenuItem onSelect={() => setHistoryAgent(agent)}>
                                                                            <Clock className="mr-2 h-4 w-4" />
                                                                            Ver Actividad
                                                                        </DropdownMenuItem>
                                                                        <DropdownMenuSeparator />
                                                                        <DropdownMenuItem
                                                                            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                                                                            onSelect={() => {
                                                                                setAgentToDelete(agent);
                                                                                setDeleteAlertOpen(true);
                                                                            }}
                                                                        >
                                                                            <Trash2 className="mr-2 h-4 w-4" />
                                                                            Eliminar Agente
                                                                        </DropdownMenuItem>
                                                                    </>
                                                                )}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </div>
                
                <Card>
                    <CardHeader>
                        <CardTitle>Invitar Agentes</CardTitle>
                        <CardDescription>
                            Envía una invitación a nuevos miembros para que se unan a tu equipo.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="inviteEmail">Correo del Agente</Label>
                            <Input type="email" id="inviteEmail" placeholder="agente@empresa.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} disabled={limitReached} />
                        </div>
                        <Button className="w-full" onClick={handleInvite} disabled={limitReached}><UserPlus className="mr-2 h-4 w-4" /> Enviar Invitación</Button>
                        <div className="mt-2">
                            <h4 className="font-medium text-sm mb-2">Invitaciones Pendientes ({(pendingInvites || []).length})</h4>
                            {isLoadingInvites ? (
                                <div className="space-y-2">
                                    <Skeleton className="h-10 w-full" />
                                    <Skeleton className="h-10 w-full" />
                                </div>
                            ) : (pendingInvites || []).length > 0 ? (
                                <div className="space-y-2">
                                    {(pendingInvites || []).map(invite => (
                                        <div key={invite.id} className="flex items-center justify-between text-sm p-2 bg-muted rounded-md">
                                            <span>{invite.email}</span>
                                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleCancelInvite(invite.id)}>
                                                <Trash2 className="h-4 w-4 text-destructive" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center text-xs text-muted-foreground border-dashed border-2 rounded-lg p-6">
                                    No hay invitaciones pendientes.
                                </div>
                            )}
                        </div>
                         <p className="text-xs text-muted-foreground text-center">
                            <strong>Nota:</strong> Los agentes recibirán un correo con un enlace para registrarse.
                        </p>
                    </CardContent>
                </Card>
            </div>
            <Dialog open={!!historyAgent} onOpenChange={(isOpen) => !isOpen && setHistoryAgent(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Historial de Actividad: {historyAgent?.name}</DialogTitle>
                        <DialogDescription>Un registro detallado de la actividad del agente durante su turno.</DialogDescription>
                    </DialogHeader>
                    <div className="max-h-96 overflow-y-auto mt-4 pr-4">
                        <ul className="space-y-4">
                            {(historyAgent?.activityHistory || []).map((log, index) => (
                            <li key={index} className="flex items-start gap-4">
                                <div className="flex flex-col items-center">
                                    {getActivityIcon(log.activity)}
                                    {index < (historyAgent?.activityHistory || []).length - 1 && <div className="w-px h-8 bg-border mt-1"></div>}
                                </div>
                                <div>
                                    <p className="font-medium">{log.activity}</p>
                                    <p className="text-sm text-muted-foreground">{format(getActivityLogTimestamp(log), "d 'de' LLL, yyyy 'a las' HH:mm:ss")}</p>
                                </div>
                            </li> 
                            ))}
                        </ul>
                    </div>
                    <DialogFooter><DialogClose asChild><Button variant="outline">Cerrar</Button></DialogClose></DialogFooter>
                </DialogContent>
            </Dialog>

             <Dialog open={scheduleDialogOpen} onOpenChange={setScheduleDialogOpen}>
                <DialogContent className="max-w-4xl">
                    <DialogHeader>
                        <DialogTitle>Configuración de Horarios</DialogTitle>
                        <DialogDescription>
                            Define los días y horas de trabajo para cada agente para el monitoreo de puntualidad.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="max-h-[60vh] overflow-y-auto pr-4 mt-4">
                        <div className="space-y-6">
                            {(agents || []).map(agent => (
                                <div key={agent.id} className="p-4 border rounded-lg">
                                    <div className="flex items-center gap-4 mb-4">
                                         <Avatar>
                                            <AvatarImage src={PlaceHolderImages.find(p => p.id === (agent.name === 'Ana' ? 'avatar-elena' : agent.name === 'Luis' ? 'avatar-john-smith' : 'avatar-sophia'))?.imageUrl} />
                                            <AvatarFallback>{agent.name ? agent.name.charAt(0) : '?'}</AvatarFallback>
                                        </Avatar>
                                        <h4 className="font-semibold">{agent.name || 'Agente Desconocido'}</h4>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div className="md:col-span-1 space-y-2">
                                            <Label>Días Laborales</Label>
                                            <div className="flex flex-wrap gap-2">
                                                {WEEK_DAYS.map(day => (
                                                    <div key={day.id} className="flex items-center space-x-2">
                                                        <Checkbox id={`${agent.id}-${day.id}`} checked={editingSchedules[agent.id]?.days?.includes(day.id) || false} onCheckedChange={() => handleDayToggle(agent.id, day.id)} />
                                                        <label htmlFor={`${agent.id}-${day.id}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">{day.label}</label>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Hora de Inicio</Label>
                                            <Select value={editingSchedules[agent.id]?.startTime || '09:00'} onValueChange={(value) => handleScheduleChange(agent.id, 'startTime', value)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{timeSlots.map(time => <SelectItem key={time} value={time}>{time}</SelectItem>)}</SelectContent></Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Hora de Fin</Label>
                                            <Select value={editingSchedules[agent.id]?.endTime || '17:00'} onValueChange={(value) => handleScheduleChange(agent.id, 'endTime', value)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{timeSlots.map(time => <SelectItem key={time} value={time}>{time}</SelectItem>)}</SelectContent></Select>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <DialogFooter className="mt-4">
                        <Button variant="outline" onClick={() => setScheduleDialogOpen(false)}>Cancelar</Button>
                        <Button onClick={handleSaveSchedules}>Guardar Horarios</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
