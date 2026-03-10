"use client";

import { useState, useMemo, useEffect } from 'react';
import type { Conversation, Status, Agent } from '@/lib/types';
import { InboxList } from '@/components/inbox/inbox-list';
import { ConversationView } from '@/components/inbox/conversation-view';
import { CannedResponsesPanel } from '@/components/inbox/canned-responses-panel';
import { Button } from "@/components/ui/button";
import Link from 'next/link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { ChevronDown, Globe, User, Info, BookText, MessagesSquare } from "lucide-react";
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogClose,
} from "@/components/ui/dialog";
import { demoConversationsData } from '@/lib/sample-data';
import { useUser, useFirestore, useDoc, useMemoFirebase, updateDocumentNonBlocking } from '@/firebase';
import { doc } from 'firebase/firestore';


type AgentStatus = 'activo' | 'desactivado' | 'lunch' | 'break1' | 'break2' | 'personal_time';

const demoAgents: Agent[] = [
    { id: 'ag-1', name: 'Ana', email: 'ana@sconnect.com', role: 'usuario_normal' },
    { id: 'ag-2', name: 'Luis', email: 'luis@sconnect.com', role: 'usuario_normal' },
    { id: 'ag-3', name: 'María', email: 'maria@sconnect.com', role: 'usuario_normal' },
    { id: 'ag-4', name: 'Admin', email: 'admin@sconnect.com', role: 'admin' },
];

export function InboxLayout() {
  const { toast } = useToast();
  const [hasMounted, setHasMounted] = useState(false);
  const { user } = useUser();
  const firestore = useFirestore();

  const agentStatusOptions: { value: AgentStatus, label: string }[] = [
    { value: 'activo', label: 'Activo' },
    { value: 'desactivado', label: 'Inactivo' },
    { value: 'lunch', label: 'Almuerzo' },
    { value: 'break1', label: 'Break 1' },
    { value: 'break2', label: 'Break 2' },
    { value: 'personal_time', label: 'Tiempo Personal' },
  ];

  const statusColors: { [key in AgentStatus]: string } = {
      activo: 'bg-green-500',
      desactivado: 'bg-gray-500',
      lunch: 'bg-yellow-500',
      break1: 'bg-orange-500',
      break2: 'bg-orange-500',
      personal_time: 'bg-purple-500',
  };

  const customerDocRef = useMemoFirebase(() => user ? doc(firestore, 'customers', user.uid) : null, [user, firestore]);
  const { data: customerData, isLoading: customerLoading } = useDoc(customerDocRef);
  
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [agentStatus, setAgentStatus] = useState<AgentStatus>('activo');
  const [supervisorView, setSupervisorView] = useState<'global' | 'mine'>('mine');
  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('open');
  const [isCannedResponsesOpen, setIsCannedResponsesOpen] = useState(true);
    const [isInboxLoading, setIsInboxLoading] = useState(false);
    const [inboxError, setInboxError] = useState<string | null>(null);
    const [inboxMeta, setInboxMeta] = useState<{
        enterpriseResolved: boolean;
        connectedChannelsCount: number;
    } | null>(null);

  const isSupervisor = true;
  const showSupervisorToggle = true;
  const [currentAgentName, setCurrentAgentName] = useState('Admin');
  const [currentUserRole, setCurrentUserRole] = useState('Admin');
  
  useEffect(() => { 
    setHasMounted(true);
    setCurrentAgentName(localStorage.getItem('sconnect_user_name') || 'Admin');
    setCurrentUserRole(localStorage.getItem('sconnect_role') || 'admin');
  }, []);

  const isDemoMode = customerData?.demoModeEnabled;

  useEffect(() => {
    if (customerLoading) return;

    if (isDemoMode) {
      setConversations(demoConversationsData);
    } else {
            setConversations([]);
    }
  }, [isDemoMode, customerLoading]);

    useEffect(() => {
        if (customerLoading || isDemoMode || !user?.uid) {
            return;
        }

        const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:8080';
        const target = new URL('/api/inbox/conversations', backendUrl);
        target.searchParams.set('enterpriseId', user.uid);
        target.searchParams.set('sync', 'true');

        let cancelled = false;
        setIsInboxLoading(true);
        setInboxError(null);
        setInboxMeta(null);

        fetch(target.toString())
            .then(async (response) => {
                if (!response.ok) {
                    const body = await response.text();
                    throw new Error(body || 'Failed to load inbox conversations');
                }
                return response.json() as Promise<{
                    conversations?: Array<{
                        id: string;
                        channel: 'facebook' | 'instagram';
                        status: 'open' | 'pending' | 'closed';
                        customerName: string;
                        createdAt: string;
                        agentName?: string | null;
                        messages: Array<{
                            id: string;
                            direction: 'inbound' | 'outbound';
                            senderKind: 'contact' | 'agent' | 'system';
                            senderId: string;
                            content: string;
                            sentAt: string;
                        }>;
                    }>;
                    meta?: {
                        enterpriseResolved?: boolean;
                        connectedChannelsCount?: number;
                    };
                }>;
            })
            .then((payload) => {
                if (cancelled) {
                    return;
                }

                setInboxMeta({
                    enterpriseResolved: payload.meta?.enterpriseResolved ?? true,
                    connectedChannelsCount: payload.meta?.connectedChannelsCount ?? 0,
                });

                const mapped: Conversation[] = (payload.conversations ?? []).map((item) => {
                    const sortedMessages = [...item.messages].sort(
                        (a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime(),
                    );
                    const lastMessage = sortedMessages[sortedMessages.length - 1];

                    return {
                        id: item.id,
                        customerName: item.customerName,
                        customerAvatarId: 'avatar-robot',
                        channel: item.channel === 'facebook' ? 'Facebook' : 'Instagram',
                        status: item.status,
                        tags: [],
                        lastMessage: lastMessage?.content ?? '',
                        timestamp: lastMessage?.sentAt ?? item.createdAt,
                        createdAt: item.createdAt,
                        agentName: item.agentName ?? '',
                        messages: sortedMessages.map((message) => ({
                            id: message.id,
                            content: message.content,
                            timestamp: message.sentAt,
                            sender:
                                message.direction === 'inbound'
                                    ? 'customer'
                                    : message.senderKind === 'agent'
                                        ? 'Agent'
                                        : 'system',
                            type: 'message',
                            status: message.direction === 'outbound' ? 'sent' : undefined,
                        })),
                    };
                });

                setConversations(mapped);
            })
            .catch((error: unknown) => {
                if (cancelled) {
                    return;
                }
                setConversations([]);
                setInboxError(error instanceof Error ? error.message : 'Could not load inbox data');
                setInboxMeta(null);
            })
            .finally(() => {
                if (!cancelled) {
                    setIsInboxLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [customerLoading, isDemoMode, user?.uid]);

  useEffect(() => {
    if (conversations.length > 0) {
        const openConversations = conversations.filter(c => c.status === 'open');
        setSelectedConversation(openConversations.length > 0 ? openConversations[0] : conversations[0]);
    } else {
        setSelectedConversation(null);
    }
  }, [conversations]);

  const handleUpdateConversation = (updatedConv: Conversation) => {
    setConversations(prev => prev.map(c => c.id === updatedConv.id ? updatedConv : c));
    if (selectedConversation && selectedConversation.id === updatedConv.id) {
        setSelectedConversation(updatedConv);
    }
  };

  const handleDeleteConversation = (conversationId: string) => {
    setConversations(prev => prev.filter(c => c.id !== conversationId));
    if (selectedConversation?.id === conversationId) setSelectedConversation(null);
    toast({ variant: 'destructive', title: 'Conversación eliminada (demo)' });
  };

  const handleBulkUpdate = (ids: string[], action: { type: 'status', value: Status } | { type: 'assign', value: string } | { type: 'addTag', value: string } | { type: 'delete' }) => {
    if (action.type === 'delete') {
      setConversations(prev => prev.filter(c => !ids.includes(c.id)));
      toast({ title: `${ids.length} conversaciones eliminadas (demo).` });
      return;
    }
    
    setConversations(prev => prev.map(c => {
      if (ids.includes(c.id)) {
        switch(action.type) {
          case 'status': return { ...c, status: action.value };
          case 'assign': return { ...c, agentName: action.value.toUpperCase() };
          case 'addTag':
            if (!c.tags.map(t => t.toLowerCase()).includes(action.value.toLowerCase())) {
              return { ...c, tags: [...c.tags, action.value] };
            }
        }
      }
      return c;
    }));
    toast({ title: 'Acción masiva completada (demo)', description: `${ids.length} conversaciones han sido actualizadas.` });
  };
  
  const conversationsForView = useMemo(() => {
    if (!conversations) return [];

    let filteredByView = conversations;
    if (isSupervisor && supervisorView === 'mine') {
      filteredByView = conversations.filter(c => c.agentName === currentAgentName.toUpperCase() || !c.agentName || c.agentName === '');
    }

    if (statusFilter !== 'all') {
      return filteredByView.filter((c) => c.status === statusFilter);
    }
    
    return filteredByView;
  }, [conversations, statusFilter, supervisorView, isSupervisor, currentAgentName]);

  
  useEffect(() => {
      if (selectedConversation && !conversationsForView.find(c => c.id === selectedConversation.id)) {
          setSelectedConversation(conversationsForView[0] || null);
      } else if (!selectedConversation && conversationsForView.length > 0) {
          setSelectedConversation(conversationsForView[0]);
      }
  }, [conversationsForView, selectedConversation]);

  const handleActivateDemoMode = () => {
    if (!customerDocRef) return;
    updateDocumentNonBlocking(customerDocRef, { demoModeEnabled: true });
    toast({
      title: 'Modo Demo Activado',
      description: 'Ahora verás datos de ejemplo en la aplicación.',
    });
  };

  const isLoading = !hasMounted || customerLoading;

  if (isLoading) {
    return (
        <div className="flex flex-col h-full gap-6">
            <div className="flex items-center shrink-0">
                <div className='flex-1'>
                    <h1 className="text-xl font-bold tracking-tight">Bandeja de Entrada</h1>
                    <Skeleton className="h-4 w-32 mt-1" />
                </div>
                <div className="flex-1 flex items-center justify-center gap-4">
                    <Skeleton className="h-9 w-48 rounded-md" />
                </div>
                <div className='flex-1 flex justify-end'>
                    <Skeleton className="h-9 w-32 rounded-md" />
                </div>
            </div>
             <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] lg:grid-cols-[380px_1fr] gap-6 flex-1 min-h-0">
                <Card className="flex flex-col overflow-hidden">
                    <div className="p-4 border-b"><Skeleton className="h-10 w-full" /></div>
                    <div className="p-4 space-y-4">
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-24 w-full" />
                    </div>
                </Card>
                <Card className="flex flex-col items-center justify-center">
                    <Skeleton className="h-32 w-64" />
                </Card>
            </div>
        </div>
    );
  }

    const showMissingEnterpriseMessage = inboxMeta?.enterpriseResolved === false;
    const showConnectedNoMessagesMessage =
        (inboxMeta?.connectedChannelsCount ?? 0) > 0 && !showMissingEnterpriseMessage;

    if (!isDemoMode && !isInboxLoading && conversations.length === 0) {
     return (
      <div className="flex h-full items-center justify-center text-center">
          <Card className="w-full max-w-lg p-8">
            <CardHeader>
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                <MessagesSquare className="h-8 w-8 text-muted-foreground" />
              </div>
              <CardTitle>Tu Bandeja de Entrada está vacía</CardTitle>
              <CardDescription>
                                {inboxError
                                    ? 'No se pudo cargar la bandeja desde el backend. Verifica que el backend esté activo y vuelve a intentar.'
                                    : showMissingEnterpriseMessage
                                        ? 'No pudimos vincular tu usuario con una empresa en la base de datos. Repite la conexión de Facebook desde la pantalla de conexión.'
                                        : showConnectedNoMessagesMessage
                                            ? 'Tu canal está conectado, pero aún no encontramos conversaciones con mensajes. Envía un DM nuevo a tu página y vuelve a cargar esta vista.'
                                            : 'Conecta tus canales de comunicación para empezar a recibir mensajes o activa el modo de demostración para explorar la plataforma.'}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center gap-4">
              <Button asChild>
                <Link href="/settings">Conectar un Canal</Link>
              </Button>
              <Button variant="secondary" onClick={handleActivateDemoMode}>Ver Demo</Button>
            </CardContent>
          </Card>
      </div>
     )
  }

  return (
    <div className="flex flex-col h-full gap-6">
        <div className="flex items-center shrink-0">
            <div className='flex-1'>
                <h1 className="text-xl font-bold tracking-tight">Bandeja de Entrada</h1>
                <p className="text-xs text-muted-foreground font-medium uppercase">
                    {currentUserRole.replace('_', ' ')}: {currentAgentName || '...'}
                </p>
            </div>

            <div className="flex-1 flex items-center justify-center gap-2">
               {showSupervisorToggle && (
                    <>
                        <Tabs value={supervisorView} onValueChange={(value) => setSupervisorView(value as 'global' | 'mine')} className="w-auto">
                            <TabsList className="grid w-full grid-cols-2 rounded-full">
                                <TabsTrigger value="global" className="rounded-full gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                                    <Globe className="h-4 w-4" />
                                    Global
                                </TabsTrigger>
                                <TabsTrigger value="mine" className="rounded-full gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                                    <User className="h-4 w-4" />
                                    Mis Chats
                                </TabsTrigger>
                            </TabsList>
                        </Tabs>
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button variant="ghost" size="icon">
                                    <Info className="h-4 w-4" />
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-md">
                                <DialogHeader>
                                    <DialogTitle>Guía de Vistas</DialogTitle>
                                    <DialogDescription>
                                        Entiende las dos vistas de supervisor disponibles para ti.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4 py-4">
                                    <div className="flex items-start gap-4">
                                        <div className="p-2 bg-primary/10 rounded-full">
                                            <Globe className="h-5 w-5 text-primary" />
                                        </div>
                                        <div>
                                            <h3 className="font-semibold">Vista Global</h3>
                                            <p className="text-sm text-muted-foreground">
                                                Ve todas las conversaciones de todos los agentes en tu empresa. Ideal para supervisar y monitorear.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-4">
                                        <div className="p-2 bg-accent rounded-full">
                                            <User className="h-5 w-5 text-accent-foreground" />
                                        </div>
                                        <div>
                                            <h3 className="font-semibold">Vista Mis Chats</h3>
                                            <p className="text-sm text-muted-foreground">
                                                Funciona como la vista de un agente normal. Verás solo tus conversaciones asignadas y las que están sin asignar.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                <DialogFooter>
                                    <DialogClose asChild>
                                        <Button>Entendido</Button>
                                    </DialogClose>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </>
                )}
            </div>
            
            <div className='flex-1 flex justify-end items-center gap-2'>
                 { (supervisorView === 'mine' || !isSupervisor) &&
                    <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="outline" className="w-48 justify-start">
                            <span className={cn("h-2 w-2 rounded-full mr-2", statusColors[agentStatus])}></span>
                            <span className="capitalize flex-1 text-left">
                                {agentStatusOptions.find(s => s.value === agentStatus)?.label}
                            </span>
                        <ChevronDown className="ml-2 h-4 w-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuLabel>Definir mi estado</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {agentStatusOptions.map((option) => (
                        <DropdownMenuItem key={option.value} onClick={() => setAgentStatus(option.value)}>
                                <span className={cn("h-2 w-2 rounded-full mr-2", statusColors[option.value])}></span>
                                {option.label}
                        </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                    </DropdownMenu>
                 }
                 <Button variant="outline" size="icon" onClick={() => setIsCannedResponsesOpen(!isCannedResponsesOpen)} data-state={isCannedResponsesOpen ? 'open' : 'closed'} className="data-[state=open]:bg-accent">
                    <BookText className="h-4 w-4" />
                </Button>
            </div>
        </div>
        <div className={cn(
            "grid grid-cols-1 md:grid-cols-[380px_1fr] gap-6 flex-1 min-h-0 transition-all duration-300",
            isCannedResponsesOpen && "md:grid-cols-[380px_1fr_340px]"
        )}>
            <Card className="flex flex-col overflow-hidden">
                <InboxList
                    conversations={conversationsForView}
                    selectedConversation={selectedConversation}
                    onSelectConversation={setSelectedConversation}
                    statusFilter={statusFilter}
                    onStatusFilterChange={setStatusFilter}
                    onBulkUpdate={handleBulkUpdate}
                    agents={demoAgents}
                />
            </Card>
            <Card className="flex flex-col overflow-hidden">
                <ConversationView 
                    key={selectedConversation?.id || 'no-convo'} 
                    conversation={selectedConversation}
                    onDeleteConversation={handleDeleteConversation}
                    onUpdateConversation={handleUpdateConversation}
                    isMonitoring={isSupervisor && supervisorView === 'global'}
                    agents={demoAgents}
                    collectionName={null}
                />
            </Card>
             {isCannedResponsesOpen && (
                <Card className="hidden md:flex flex-col overflow-hidden">
                    <CannedResponsesPanel />
                </Card>
            )}
        </div>
    </div>
  );
}
