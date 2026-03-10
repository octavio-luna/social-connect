'use client';

import { Suspense, useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ShieldCheck, User, BarChart2, Users, MessageSquare, Star, Crown, Mail, ShieldOff, KeyRound, RefreshCw, Send, Headset, DollarSign, FileText, Trash2, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from '@/hooks/use-toast';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useUser, useFirestore, useCollection, useMemoFirebase, deleteDocumentNonBlocking } from '@/firebase';
import { collection, DocumentData, doc } from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Agent } from '@/lib/types';

type Message = {
  id: string;
  text: string;
  senderId: 'user' | 'support';
  timestamp: string;
};

type Customer = {
  id: string;
  companyName: string;
  contactEmail: string;
  plan: 'BASIC' | 'PRO' | 'BUSINESS';
  status: 'Activo' | 'Prueba' | 'Cancelado';
  joined: string;
  usage: {
    conversations: number;
    totalConversations: number;
    agents: number;
    totalAgents: number;
  };
  csat: number;
  supportConversation?: Message[];
};


type CustomerPlan = Customer['plan'];
type CustomerStatus = Customer['status'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isValidCustomerPlan = (value: string): value is CustomerPlan =>
  value === 'BASIC' || value === 'PRO' || value === 'BUSINESS';

const isValidStatus = (value: string): value is CustomerStatus =>
  value === 'Activo' || value === 'Prueba' || value === 'Cancelado';

const normalizeStatus = (value: unknown): CustomerStatus => {
  if (typeof value === 'string' && isValidStatus(value)) {
    return value;
  }
  return 'Activo';
};

const normalizePlan = (value: unknown): CustomerPlan => {
  if (typeof value === 'string') {
    const normalized = value.toUpperCase();
    if (isValidCustomerPlan(normalized)) {
      return normalized;
    }
  }
  return 'PRO';
};


type ConversationMessageCandidate = {
  id: string;
  text: string;
  senderId: Message['senderId'];
  timestamp: string;
};

const isConversationMessageCandidate = (value: unknown): value is ConversationMessageCandidate => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.text === 'string' &&
    (value.senderId === 'user' || value.senderId === 'support') &&
    typeof value.timestamp === 'string'
  );
};

const normalizeSupportConversation = (value: unknown): Message[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(isConversationMessageCandidate).map((item) => ({
    id: item.id,
    text: item.text,
    senderId: item.senderId,
    timestamp: item.timestamp,
  }));
};

const normalizeCustomer = (rawCustomer: unknown): Customer => {
  const customer = isRecord(rawCustomer) ? rawCustomer : {};

  const plan = normalizePlan(customer.plan);
  const totalConversations = plan === 'BASIC' ? 1000 : plan === 'PRO' ? 3000 : 6000;
  const totalAgents = plan === 'BASIC' ? 1 : plan === 'PRO' ? 3 : 5;
  const conversations = Math.floor(Math.random() * totalConversations * 0.9);

  const id = typeof customer.id === 'string' ? customer.id : '';
  const companyName = typeof customer.name === 'string' ? customer.name : 'Sin nombre';
  const contactEmail = typeof customer.email === 'string' ? customer.email : 'sin-email@example.com';

  const chatKey = `sconnect_support_chat_${contactEmail}`;
  const storedConversationJSON = localStorage.getItem(chatKey);

  let supportConversation: Message[] = [];
  if (storedConversationJSON) {
    try {
      const parsed = JSON.parse(storedConversationJSON) as unknown;
      supportConversation = normalizeSupportConversation(parsed);
    } catch (error) {
      console.error(`Failed to parse support conversation for ${companyName}`, error);
    }
  }

  return {
    id,
    companyName,
    contactEmail,
    plan,
    status: normalizeStatus(customer.status),
    joined: typeof customer.joined === 'string' ? customer.joined : '2024-07-01',
    usage: {
      conversations,
      totalConversations,
      agents: totalAgents,
      totalAgents,
    },
    csat: typeof customer.csat === 'number' ? customer.csat : 4.8,
    supportConversation,
  };
};

function AdminPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const firestore = useFirestore();
  const { toast } = useToast();
  const { role, isUserLoading } = useUser();

  const isOwner = role === 'owner';
  const defaultTab = searchParams.get('tab') || 'customers';

  const customersCollectionRef = useMemoFirebase(() => 
    isOwner ? collection(firestore, 'customers') : null
  , [firestore, isOwner]);
  const { data: customersFromDb, isLoading: isLoadingCustomers } = useCollection<DocumentData>(customersCollectionRef);
  
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const agentsCollectionRef = useMemoFirebase(() => 
    (selectedCustomer && isOwner) ? collection(firestore, 'customers', selectedCustomer.id, 'agents') : null, 
    [selectedCustomer, firestore, isOwner]
  );
  const { data: selectedCustomerAgents, isLoading: isLoadingAgents } = useCollection<Agent>(agentsCollectionRef);

  const [supportReply, setSupportReply] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const [supportConversations, setSupportConversations] = useState<Customer[]>([]);
  const [selectedSupportChat, setSelectedSupportChat] = useState<Customer | null>(null);
  const [globalMetricsOpen, setGlobalMetricsOpen] = useState(false);

  const [customerForDeletion, setCustomerForDeletion] = useState<Customer | null>(null);
  const [deleteAlertOpen, setDeleteAlertOpen] = useState(false);
  const [deleteStep, setDeleteStep] = useState(1);
  const [confirmationInput, setConfirmationInput] = useState('');

    // Merged useEffect to process Firestore data with safe normalization.
    useEffect(() => {
        if (customersFromDb) {
            const transformedCustomers: Customer[] = customersFromDb.map((dbCustomer) => normalizeCustomer(dbCustomer));

            setCustomers(transformedCustomers);
            
            const allSupportConvos = transformedCustomers.filter((customer) =>
              customer.supportConversation !== undefined && customer.supportConversation.length > 0,
            );
            setSupportConversations(allSupportConvos);
        }
    }, [customersFromDb]);

    // This effect runs only when support conversations are updated, to set the initial chat.
    useEffect(() => {
        if (supportConversations.length > 0 && !selectedSupportChat) {
            setSelectedSupportChat(supportConversations[0]);
        }
    }, [supportConversations, selectedSupportChat]);

  useEffect(() => {
    if (selectedSupportChat) {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedSupportChat]);


  const handleAdminAction = (title: string, description: string, variant: 'default' | 'destructive' = 'default') => {
    toast({
        title: title,
        description: description,
        variant,
    });
  };

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
  };
  
  const handleSendSupportReply = (customer: Customer | null) => {
    if (!supportReply.trim() || !customer) return;

    const newMessage: Message = {
        id: `sup-${customer.id}-${Date.now()}`,
        text: supportReply,
        senderId: 'support',
        timestamp: 'Ahora',
    };
    
    const updatedConvo = [...(customer.supportConversation || []), newMessage];

    const chatKey = `sconnect_support_chat_${customer.contactEmail}`;
    localStorage.setItem(chatKey, JSON.stringify(updatedConvo));

    const updatedCustomer = { ...customer, supportConversation: updatedConvo };

    if (selectedSupportChat && selectedSupportChat.id === customer.id) {
        setSelectedSupportChat(updatedCustomer);
    }
    setSupportConversations(prev => prev.map(c => c.id === customer.id ? updatedCustomer : c));
    
    setSupportReply('');
  };

  const handleConfirmDelete = () => {
    if (!customerForDeletion || !firestore) return;

    // Simulate email notifications
    handleAdminAction('Notificación enviada', `Se ha enviado un correo a socialcaregt@gmail.com sobre la eliminación de ${customerForDeletion.companyName}.`);
    handleAdminAction('Notificación enviada', `Se ha enviado un correo al cliente ${customerForDeletion.contactEmail} notificando la eliminación de su cuenta.`);
    
    // Delete customer document from Firestore
    const customerDocRef = doc(firestore, 'customers', customerForDeletion.id);
    deleteDocumentNonBlocking(customerDocRef);
    
    // Close all dialogs
    setDeleteAlertOpen(false);
    setSelectedCustomer(null);

    // Final toast
    toast({
        variant: 'destructive',
        title: 'Cuenta Eliminada',
        description: `La cuenta de ${customerForDeletion.companyName} ha sido eliminada permanentemente.`,
    });

    // Reset state
    setCustomerForDeletion(null);
    setConfirmationInput('');
    setDeleteStep(1);
  };

  // Calculate metrics
  const planPrices = { 'BASIC': 25, 'PRO': 49, 'BUSINESS': 79 };
  const totalCustomers = customers.length;
  const trialCustomers = customers.filter(c => c.status === 'Prueba').length;
  const activeCustomers = customers.filter(c => c.status === 'Activo');
  const paidCustomers = activeCustomers.length;
  const estimatedRevenue = activeCustomers.reduce((acc, customer) => acc + (planPrices[customer.plan] || 0), 0);
  const newCustomersThisMonth = customers.length; // Placeholder
  const planDistribution = activeCustomers.reduce((acc, customer) => { acc[customer.plan] = (acc[customer.plan] || 0) + 1; return acc; }, {} as Record<'BASIC' | 'PRO' | 'BUSINESS', number>);
  const planChartData = [ { name: 'Basic', value: planDistribution.BASIC || 0 }, { name: 'Pro', value: planDistribution.PRO || 0 }, { name: 'Business', value: planDistribution.BUSINESS || 0 } ];

  if (isUserLoading) {
    return (
        <div className="flex items-center justify-center h-full">
            <p>Verificando permisos...</p>
        </div>
    );
  }

  // Only owners can access this page.
  if (role !== 'owner') {
    return (
      <div className="flex flex-col h-full items-center justify-center text-center">
        <Card className="w-full max-w-md p-8">
            <CardHeader>
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
                    <ShieldAlert className="h-8 w-8 text-destructive" />
                </div>
                <CardTitle>Acceso Denegado</CardTitle>
                <CardDescription>
                    Esta sección está reservada para el propietario de la plataforma.
                </CardDescription>
            </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AlertDialog open={deleteAlertOpen} onOpenChange={(isOpen) => { 
        if (!isOpen) { 
            setDeleteStep(1); 
            setConfirmationInput(''); 
            setCustomerForDeletion(null); 
        } 
        setDeleteAlertOpen(isOpen); 
      }}>
        <AlertDialogContent>
            {deleteStep === 1 && (
                <>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                        <AlertDialogDescription>
                           Esta es la primera de dos confirmaciones. Al continuar, procederás a la pantalla final de eliminación para la cuenta de <span className="font-bold">{customerForDeletion?.companyName}</span>.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={() => setDeleteStep(2)}>
                            Continuar
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </>
            )}
            {deleteStep === 2 && (
                 <>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Confirmación Final e Irreversible</AlertDialogTitle>
                        <AlertDialogDescription>
                           Esta acción no se puede deshacer. Esto eliminará permanentemente la cuenta y borrará todos sus datos. Para confirmar, escribe <span className="font-bold text-destructive">{customerForDeletion?.companyName}</span> abajo.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="py-4">
                        <Input 
                            id="confirm-delete-input" 
                            value={confirmationInput} 
                            onChange={(e) => setConfirmationInput(e.target.value)} 
                            placeholder={customerForDeletion?.companyName}
                        />
                    </div>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setDeleteStep(1)}>Atrás</AlertDialogCancel>
                        <AlertDialogAction
                            disabled={confirmationInput !== customerForDeletion?.companyName}
                            onClick={handleConfirmDelete}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                           Entiendo, eliminar esta cuenta
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </>
            )}
        </AlertDialogContent>
    </AlertDialog>
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <ShieldCheck className="h-7 w-7 text-primary" />
            Panel de Administración
          </h1>
          <p className="text-muted-foreground">
            Una vista general de todos los clientes y la bandeja de soporte de Social Connect.
          </p>
        </div>
        <Dialog open={globalMetricsOpen} onOpenChange={setGlobalMetricsOpen}>
            <DialogTrigger asChild>
                <Button variant="outline">
                    <BarChart2 className="mr-2 h-4 w-4" />
                    Ver Métricas Globales
                </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Métricas Globales - Resumen Mensual</DialogTitle>
                    <DialogDescription>
                        Una vista general del rendimiento del negocio para el mes actual.
                    </DialogDescription>
                </DialogHeader>
                <ScrollArea className="max-h-[70vh] pr-6">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-6">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Ingresos Estimados</CardTitle>
                                <DollarSign className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">${estimatedRevenue.toFixed(2)}</div>
                                <p className="text-xs text-muted-foreground">Basado en clientes activos</p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Nuevos Clientes (Mes)</CardTitle>
                                <Users className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">+{newCustomersThisMonth}</div>
                                <p className="text-xs text-muted-foreground">Total de clientes: {totalCustomers}</p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Clientes en Prueba</CardTitle>
                                <FileText className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{trialCustomers}</div>
                                <p className="text-xs text-muted-foreground">de {totalCustomers} totales</p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Clientes Activos</CardTitle>
                                <Crown className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{paidCustomers}</div>
                                <p className="text-xs text-muted-foreground">con plan de pago</p>
                            </CardContent>
                        </Card>
                    </div>
                    <Card>
                        <CardHeader>
                            <CardTitle>Distribución de Planes (Clientes Activos)</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ResponsiveContainer width="100%" height={250}>
                                <BarChart data={planChartData}>
                                    <XAxis dataKey="name" stroke="#888888" fontSize={12} tickLine={false} axisLine={false}/>
                                    <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                                    <Tooltip
                                        contentStyle={{
                                            background: "hsl(var(--background))",
                                            border: "1px solid hsl(var(--border))",
                                            borderRadius: "var(--radius)"
                                        }}
                                    />
                                    <Bar dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                </ScrollArea>
                <DialogFooter className="mt-4 border-t pt-4">
                    <DialogClose asChild>
                        <Button variant="outline">Cerrar</Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
      </div>
      
       <Tabs defaultValue={defaultTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="customers">Gestión de Clientes</TabsTrigger>
          <TabsTrigger value="support-inbox">Bandeja de Soporte</TabsTrigger>
        </TabsList>
        <TabsContent value="customers">
            <Dialog onOpenChange={(isOpen) => !isOpen && setSelectedCustomer(null)}>
              <Card>
                <CardHeader>
                  <CardTitle>Clientes Registrados</CardTitle>
                  <CardDescription>
                    Esta es una lista de todas las empresas suscritas a tus planes, obtenida en tiempo real.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Empresa</TableHead>
                        <TableHead>Plan Contratado</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead>Fecha de Registro</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isLoadingCustomers ? (
                        Array.from({length: 3}).map((_, index) => (
                           <TableRow key={index}>
                            <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                            <TableCell><Skeleton className="h-6 w-20 rounded-full" /></TableCell>
                            <TableCell><Skeleton className="h-6 w-20 rounded-full" /></TableCell>
                            <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                            <TableCell className="text-right"><Skeleton className="h-8 w-28 ml-auto" /></TableCell>
                           </TableRow>
                        ))
                      ) : (
                        customers.map((customer) => (
                          <TableRow key={customer.id}>
                            <TableCell className="font-medium">{customer.companyName}</TableCell>
                            <TableCell>
                              <Badge 
                                variant={
                                  customer.plan === 'PRO' ? 'default' : 
                                  customer.plan === 'BUSINESS' ? 'secondary' : 'outline'
                                }
                                className={
                                  customer.plan === 'PRO' ? 'bg-blue-600 hover:bg-blue-700' :
                                  customer.plan === 'BUSINESS' ? 'bg-purple-600 hover:bg-purple-700 text-white' : ''
                                }
                              >
                                {customer.plan}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={cn(
                                  'capitalize',
                                  customer.status === 'Activo' && 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/50 dark:text-green-300',
                                  customer.status === 'Prueba' && 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/50 dark:text-yellow-300',
                                  customer.status === 'Cancelado' && 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/50 dark:text-red-300'
                                )}
                              >
                                {customer.status}
                              </Badge>
                            </TableCell>
                            <TableCell>{new Date(customer.joined).toLocaleDateString('es-ES', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' })}</TableCell>
                            <TableCell className="text-right">
                              <DialogTrigger asChild>
                                  <Button variant="ghost" size="sm" onClick={() => handleSelectCustomer(customer)}>
                                    <User className="mr-2 h-4 w-4" />
                                    Ver Cliente
                                  </Button>
                              </DialogTrigger>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {selectedCustomer && (
                <DialogContent className="max-w-4xl">
                  <DialogHeader>
                    <DialogTitle>{selectedCustomer.companyName}</DialogTitle>
                    <DialogDescription>
                      Plan: {selectedCustomer.plan} | Estado: {selectedCustomer.status} | Cliente desde el {new Date(selectedCustomer.joined).toLocaleDateString('es-ES', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' })}
                    </DialogDescription>
                  </DialogHeader>
                  
                  <Tabs defaultValue="overview" className="mt-4">
                      <TabsList className="grid w-full grid-cols-3">
                          <TabsTrigger value="overview">Resumen</TabsTrigger>
                          <TabsTrigger value="agents">Agentes</TabsTrigger>
                          <TabsTrigger value="actions">Acciones</TabsTrigger>
                      </TabsList>
                      <TabsContent value="overview" className="mt-6">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <Card>
                                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                      <CardTitle className="text-sm font-medium">Consumo de Conversaciones</CardTitle>
                                      <MessageSquare className="h-4 w-4 text-muted-foreground" />
                                  </CardHeader>
                                  <CardContent>
                                      <div className="text-2xl font-bold">{selectedCustomer.usage.conversations}</div>
                                      <p className="text-xs text-muted-foreground">de {selectedCustomer.usage.totalConversations} incluidas en el plan</p>
                                      <Progress value={(selectedCustomer.usage.conversations / selectedCustomer.usage.totalConversations) * 100} className="mt-2 h-2" />
                                  </CardContent>
                              </Card>
                              <Card>
                                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                      <CardTitle className="text-sm font-medium">Agentes Activos</CardTitle>
                                      <Users className="h-4 w-4 text-muted-foreground" />
                                  </CardHeader>
                                  <CardContent>
                                      <div className="text-2xl font-bold">{selectedCustomerAgents?.length || 0}</div>
                                      <p className="text-xs text-muted-foreground">de {selectedCustomer.usage.totalAgents} licencias disponibles</p>
                                      <Progress value={((selectedCustomerAgents?.length || 0) / selectedCustomer.usage.totalAgents) * 100} className="mt-2 h-2" />
                                  </CardContent>
                              </Card>
                              <Card>
                                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                      <CardTitle className="text-sm font-medium">Satisfacción (CSAT)</CardTitle>
                                      <Star className="h-4 w-4 text-muted-foreground" />
                                  </CardHeader>
                                  <CardContent>
                                      <div className="text-2xl font-bold flex items-center">{selectedCustomer.csat} <Star className="h-5 w-5 ml-1 text-yellow-400 fill-yellow-400" /></div>
                                      <p className="text-xs text-muted-foreground">Basado en las últimas 100 conversaciones</p>
                                  </CardContent>
                              </Card>
                          </div>
                      </TabsContent>
                      <TabsContent value="agents" className="mt-6">
                          <Table>
                              <TableHeader>
                                  <TableRow>
                                      <TableHead>Nombre</TableHead>
                                      <TableHead>Email</TableHead>
                                      <TableHead>Último Login</TableHead>
                                  </TableRow>
                              </TableHeader>
                              <TableBody>
                                  {isLoadingAgents ? (
                                    <TableRow>
                                        <TableCell colSpan={3} className="text-center">Cargando...</TableCell>
                                    </TableRow>
                                  ) : (selectedCustomerAgents && selectedCustomerAgents.length > 0) ? (
                                      selectedCustomerAgents.map(agent => (
                                          <TableRow key={agent.id}>
                                              <TableCell className="font-medium">{agent.name}</TableCell>
                                              <TableCell>{agent.email}</TableCell>
                                              <TableCell>Hace 2 horas</TableCell>
                                          </TableRow>
                                      ))
                                  ) : (
                                      <TableRow>
                                          <TableCell colSpan={3} className="text-center text-muted-foreground">No hay agentes activos para este cliente.</TableCell>
                                      </TableRow>
                                  )}
                              </TableBody>
                          </Table>
                      </TabsContent>
                      <TabsContent value="actions" className="mt-6">
                          <Card className="border-destructive/50">
                              <CardHeader>
                                  <CardTitle className="text-destructive">Zona Peligrosa</CardTitle>
                                  <CardDescription>Estas acciones tienen un impacto directo en la cuenta del cliente. Úsalas con precaución.</CardDescription>
                              </CardHeader>
                              <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                  <Button variant="outline" onClick={() => handleAdminAction('Panel Reiniciado', `Se ha enviado una señal de reinicio al panel de ${selectedCustomer.companyName}.`)}>
                                      <RefreshCw className="mr-2 h-4 w-4" />
                                      Reiniciar panel de cliente
                                  </Button>
                                  <Button variant="outline" onClick={() => handleAdminAction('Email Enviado', `Se ha enviado un enlace para resetear la contraseña a los administradores de ${selectedCustomer.companyName}.`)}>
                                      <KeyRound className="mr-2 h-4 w-4" />
                                      Enviar reseteo de contraseña
                                  </Button>
                                  <Button variant="outline" onClick={() => handleAdminAction('Acceso Personificado', `Ahora estás navegando como un usuario de ${selectedCustomer.companyName}.`)}>
                                      <Crown className="mr-2 h-4 w-4" />
                                      Personificar usuario
                                  </Button>
                                  <Button variant="destructive" onClick={() => handleAdminAction('Cuenta Suspendida', `La cuenta de ${selectedCustomer.companyName} ha sido suspendida.`, 'destructive')}>
                                      <ShieldOff className="mr-2 h-4 w-4" />
                                      Suspender cuenta
                                  </Button>
                                  <Button variant="destructive" onClick={() => { setCustomerForDeletion(selectedCustomer); setDeleteAlertOpen(true); }}>
                                      <Trash2 className="mr-2 h-4 w-4" />
                                      Eliminar cuenta
                                  </Button>
                              </CardContent>
                          </Card>
                      </TabsContent>
                  </Tabs>

                  <DialogFooter className="mt-4">
                      <DialogClose asChild>
                          <Button variant="outline">Cerrar</Button>
                      </DialogClose>
                  </DialogFooter>
                </DialogContent>
              )}
            </Dialog>
        </TabsContent>
        <TabsContent value="support-inbox">
            <Card className="flex flex-col h-[calc(100vh-280px)]">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Headset /> Bandeja de Soporte</CardTitle>
                    <CardDescription>Visualiza y responde a todas las conversaciones de soporte desde un solo lugar.</CardDescription>
                </CardHeader>
                <CardContent className="p-0 flex-1 min-h-0">
                    <div className="grid grid-cols-1 md:grid-cols-[340px_1fr] h-full border-t">
                        <div className="flex flex-col border-r">
                            <ScrollArea className="flex-1">
                                <div className="p-2 space-y-1">
                                    {supportConversations.map(convo => {
                                        const lastMessage = convo.supportConversation?.[convo.supportConversation.length - 1];
                                        return (
                                            <button 
                                                key={convo.id} 
                                                className={cn(
                                                    "w-full text-left p-3 rounded-lg border-2 transition-colors",
                                                    selectedSupportChat?.id === convo.id ? "bg-accent border-primary" : "border-transparent hover:bg-accent/50"
                                                )}
                                                onClick={() => setSelectedSupportChat(convo)}
                                            >
                                                <div className="flex items-start gap-3">
                                                    <Avatar className="h-10 w-10 border">
                                                        <AvatarFallback>{convo.companyName.charAt(0)}</AvatarFallback>
                                                    </Avatar>
                                                    <div className="flex-1">
                                                        <p className="font-semibold text-sm">{convo.companyName}</p>
                                                        <p className="text-xs text-muted-foreground line-clamp-1">{lastMessage?.text}</p>
                                                    </div>
                                                </div>
                                            </button>
                                        )
                                    })}
                                </div>
                            </ScrollArea>
                        </div>
                         <div className="flex flex-col">
                            {selectedSupportChat ? (
                                <>
                                <div className="p-4 border-b flex items-center gap-3">
                                    <Avatar className="h-10 w-10 border">
                                        <AvatarFallback>{selectedSupportChat.companyName.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                    <div>
                                        <h3 className="font-semibold">{selectedSupportChat.companyName}</h3>
                                        <p className="text-xs text-muted-foreground">{selectedSupportChat.contactEmail}</p>
                                    </div>
                                </div>
                                <ScrollArea className="flex-1 bg-muted/20 p-4">
                                     <div className="space-y-4">
                                        {selectedSupportChat.supportConversation?.map((msg) => {
                                            const isSupportMessage = msg.senderId === 'support';
                                            return (
                                                <div key={msg.id} className={cn("flex items-end gap-2", isSupportMessage && "justify-end")}>
                                                    {!isSupportMessage && (
                                                        <Avatar className="h-8 w-8 border">
                                                            <AvatarFallback>{selectedSupportChat.companyName.charAt(0)}</AvatarFallback>
                                                        </Avatar>
                                                    )}
                                                    <div className={cn("max-w-md rounded-lg px-3 py-2 text-sm", isSupportMessage ? 'bg-primary text-primary-foreground' : 'bg-background border')}>
                                                        <p className="whitespace-pre-wrap">{msg.text}</p>
                                                        <p className={cn("text-xs mt-1", isSupportMessage ? 'text-primary-foreground/70' : 'text-muted-foreground')}>{msg.timestamp}</p>
                                                    </div>
                                                    {isSupportMessage && (
                                                        <Avatar className="h-8 w-8 border">
                                                            <AvatarImage src={PlaceHolderImages.find(p => p.id === 'user-avatar')?.imageUrl} />
                                                            <AvatarFallback>A</AvatarFallback>
                                                        </Avatar>
                                                    )}
                                                </div>
                                            )
                                        })}
                                        {!selectedSupportChat.supportConversation?.length && (
                                            <div className="text-center text-muted-foreground py-8">No hay mensajes en este chat.</div>
                                        )}
                                        <div ref={messagesEndRef} />
                                    </div>
                                </ScrollArea>
                                <div className="p-4 border-t">
                                     <div className="relative">
                                      <Textarea 
                                          placeholder={`Enviar un mensaje a ${selectedSupportChat.companyName}...`}
                                          className="pr-16" 
                                          value={supportReply}
                                          onChange={(e) => setSupportReply(e.target.value)}
                                          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendSupportReply(selectedSupportChat); } }}
                                      />
                                      <Button size="icon" className="absolute right-3 top-1/2 -translate-y-1/2" onClick={() => handleSendSupportReply(selectedSupportChat)} disabled={!supportReply.trim()}>
                                          <Send className="h-4 w-4" />
                                      </Button>
                                  </div>
                                </div>
                                </>
                            ) : (
                                <div className="flex-1 flex items-center justify-center text-muted-foreground">
                                    <div className="text-center">
                                        <Headset className="h-12 w-12 mx-auto mb-4" />
                                        <p className="font-semibold">Selecciona una conversación</p>
                                        <p className="text-sm">para ver el historial y responder.</p>
                                    </div>
                                </div>
                            )}
                         </div>
                    </div>
                </CardContent>
            </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}


export default function AdminPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-full"><p>Cargando panel...</p></div>}>
      <AdminPageContent />
    </Suspense>
  );
}
