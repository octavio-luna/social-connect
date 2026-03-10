'use client';

import {
  useState,
  useEffect
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Camera, CheckCircle, Clock, Download, Facebook, Mail, MessageSquare, Star, Tag, Trophy, Users, ChevronDown,
  CalendarCheck, Check, AlertCircle, Rocket, X, DollarSign, AlertTriangle,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegendContent } from '@/components/ui/chart';
import { Bar, BarChart, Cell, PieChart, Pie, Tooltip, LineChart, Line, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from '@/components/ui/separator';
import { WhatsAppIcon } from '@/components/icons';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { useUser, useFirestore, useDoc, useMemoFirebase, getFunctions, httpsCallable } from '@/firebase';
import { doc } from 'firebase/firestore';


const conversationsByChannel = [
  { channel: 'WhatsApp', value: 275, fill: 'var(--color-whatsapp)' },
  { channel: 'Facebook', value: 120, fill: 'var(--color-facebook)' },
  { channel: 'Instagram', value: 80, fill: 'var(--color-instagram)' },
  { channel: 'Email', value: 50, fill: 'var(--color-email)' },
];

const dailyConversationsByChannel = [
  { channel: 'WhatsApp', value: 50, fill: 'var(--color-whatsapp)' },
  { channel: 'Facebook', value: 25, fill: 'var(--color-facebook)' },
  { channel: 'Instagram', value: 30, fill: 'var(--color-instagram)' },
  { channel: 'Email', value: 15, fill: 'var(--color-email)' },
];

const chartConfig = {
  value: { label: 'Conversaciones' },
  whatsapp: { label: 'WhatsApp', color: 'hsl(var(--chart-1))' },
  facebook: { label: 'Facebook', color: 'hsl(var(--chart-2))' },
  instagram: { label: 'Instagram', color: 'hsl(var(--chart-3))' },
  email: { label: 'Email', color: 'hsl(var(--chart-4))' },
};

const recentActivities = [
    { id: 'act-1', customerName: 'Carlos Pérez', customerAvatarId: 'avatar-carlos', channel: 'WhatsApp', summary: 'Ha enviado un nuevo mensaje.', time: 'Hace 2 minutos' },
    { id: 'act-2', customerName: 'Laura Fernández', customerAvatarId: 'avatar-elena', channel: 'Facebook', summary: 'La conversación fue asignada a LUIS.', time: 'Hace 15 minutos' },
    { id: 'act-3', customerName: 'Juan Gomez', customerAvatarId: 'avatar-john-smith', channel: 'Instagram', summary: 'Se ha cerrado la conversación.', time: 'Hace 1 hora' },
    { id: 'act-4', customerName: 'Marta Solis', customerAvatarId: 'avatar-anika', channel: 'Email', summary: 'Se ha creado un ticket de soporte.', time: 'Hace 3 horas' },
    { id: 'act-5', customerName: 'David Chen', customerAvatarId: 'avatar-david', channel: 'WhatsApp', summary: 'Ha calificado la conversación con 5 estrellas.', time: 'Hace 5 horas' },
]

const agentLeaderboard = [
    { rank: 1, name: 'Ana', closed: 28, csat: 4.9, avatarId: 'avatar-elena' },
    { rank: 2, name: 'Luis', closed: 22, csat: 4.7, avatarId: 'avatar-john-smith' },
    { rank: 3, name: 'María', closed: 19, csat: 4.8, avatarId: 'avatar-sophia' },
]

const agentPerformance = [
    { name: 'Ana', avgResponse: 3.2 },
    { name: 'Luis', avgResponse: 4.1 },
    { name: 'María', avgResponse: 2.8 },
]

const dailyCsatData = [
  { day: 'Lun', Ana: 4.8, Luis: 4.6, María: 4.9 },
  { day: 'Mar', Ana: 4.9, Luis: 4.7, María: 4.8 },
  { day: 'Mié', Ana: 4.7, Luis: 4.8, María: 4.9 },
  { day: 'Jue', Ana: 5.0, Luis: 4.6, María: 4.7 },
  { day: 'Vie', Ana: 4.9, Luis: 4.9, María: 4.8 },
  { day: 'Sáb', Ana: 4.8, Luis: 4.7, María: 5.0 },
  { day: 'Dom', Ana: 4.9, Luis: 4.8, María: 4.9 },
];

const todayCsatByAgent = [
  { name: 'Ana', score: 4.9, reviews: 15, avatarId: 'avatar-elena' },
  { name: 'Luis', score: 4.7, reviews: 12, avatarId: 'avatar-john-smith' },
  { name: 'María', score: 5.0, reviews: 18, avatarId: 'avatar-sophia' },
];

const csatChartConfig = {
  Ana: { label: "Ana", color: "hsl(var(--chart-1))" },
  Luis: { label: "Luis", color: "hsl(var(--chart-2))" },
  María: { label: "María", color: "hsl(var(--chart-3))" },
};

const dailyTagsData = [
    { name: 'venta', count: 45 },
    { name: 'soporte', count: 25 },
    { name: 'urgente', count: 15 },
    { name: 'queja', count: 8 },
    { name: 'seguimiento', count: 5 },
];

const weeklyTagsData = [
    { name: 'venta', count: 315 },
    { name: 'soporte', count: 175 },
    { name: 'urgente', count: 105 },
    { name: 'queja', count: 56 },
    { name: 'seguimiento', count: 35 },
    { name: 'vip', count: 20 },
    { name: 'técnico', count: 15 },
];

const tagColors: { [key: string]: string } = {
    'venta': 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/50 dark:text-blue-300 dark:border-blue-800',
    'soporte': 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/50 dark:text-green-300 dark:border-green-800',
    'urgente': 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/50 dark:text-red-300 dark:border-red-800',
    'vip': 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/50 dark:text-purple-300 dark:border-purple-800',
    'seguimiento': 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/50 dark:text-yellow-300 dark:border-yellow-800',
    'prioridad alta': 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/50 dark:text-orange-300 dark:border-orange-800',
    'queja': 'bg-pink-100 text-pink-800 border-pink-200 dark:bg-pink-900/50 dark:text-pink-300 dark:border-pink-800',
    'técnico': 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-900/50 dark:text-indigo-300 dark:border-indigo-800'
};

const PLAN_CREDIT_LIMITS = {
    BASIC: { total: 1000, wa: 400 },
    GROWTH: { total: 3000, wa: 1000 },
    PRO: { total: 6000, wa: 2000 },
};

export default function DashboardPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user } = useUser();
  const firestore = useFirestore();

  const customerDocRef = useMemoFirebase(() => user ? doc(firestore, 'customers', user.uid) : null, [user, firestore]);
  const { data: customerData } = useDoc(customerDocRef);
  
  const [csat, setCsat] = useState({ score: 4.8, count: 152 });
  const [savedTargetResponseTime, setSavedTargetResponseTime] = useState(5);
  const [targetResponseTimeInput, setTargetResponseTimeInput] = useState('5');
  
  // Credit state from DB
  const [currentPlan, setCurrentPlan] = useState('PRO');
  const [totalCreditsAvailable, setTotalCreditsAvailable] = useState(0);
  const [totalCreditsMonthly, setTotalCreditsMonthly] = useState(0);
  const [waCreditsUsed, setWaCreditsUsed] = useState(0);
  const [waCap, setWaCap] = useState(0);
  
  // Dialog states
  const [creditPurchaseDialogOpen, setCreditPurchaseDialogOpen] = useState(false);
  const [waBoostPurchaseDialogOpen, setWaBoostPurchaseDialogOpen] = useState(false);
  const [selectedCreditPack, setSelectedCreditPack] = useState('1000');
  const [selectedWaBoost, setSelectedWaBoost] = useState('500');


    const initialWorkload = agentLeaderboard.map(agent => {
        let assigned = 0;
        // This is mock data for demonstration
        if (agent.name === 'Ana') assigned = 8;
        if (agent.name === 'Luis') assigned = 5;
        if (agent.name === 'María') assigned = 12;
        return {
            ...agent,
            assigned,
            capacity: 10,
        }
    });
    const [agentWorkload, setAgentWorkload] = useState(initialWorkload);

    const handleCapacityChange = (agentName: string, newCapacity: number) => {
        if (isNaN(newCapacity) || newCapacity < 0) return;
        setAgentWorkload(prevWorkload => 
            prevWorkload.map(agent => 
            agent.name === agentName ? { ...agent, capacity: newCapacity } : agent
            )
        );
        toast({
            title: "Capacidad Actualizada",
            description: `El límite de chats para ${agentName} es ahora ${newCapacity}.`
        });
    };

     useEffect(() => {
        if (customerData) {
            const plan = (customerData.plan || 'PRO').toUpperCase();
            setCurrentPlan(plan);
            
            const totalMonthly = customerData.totalCreditsMonthly || PLAN_CREDIT_LIMITS[plan as keyof typeof PLAN_CREDIT_LIMITS]?.total || 0;
            const waCapMonthly = customerData.waCapMonthly || PLAN_CREDIT_LIMITS[plan as keyof typeof PLAN_CREDIT_LIMITS]?.wa || 0;
            const waUsed = customerData.waCreditsUsedMonth || 0;
            const totalAvailable = customerData.totalCreditsAvailable || 0;

            setTotalCreditsMonthly(totalMonthly);
            setWaCap(waCapMonthly);
            setWaCreditsUsed(waUsed);
            setTotalCreditsAvailable(totalAvailable);
        }

        // CSAT Logic (remains simulated for now)
        const ratingsJSON = localStorage.getItem('sc_csat_ratings');
        if (ratingsJSON) {
            const ratings = JSON.parse(ratingsJSON);
            if (ratings.length > 0) {
                const baseRatings = Array.from({ length: 152 }, () => 4.8);
                const allRatings = [...baseRatings, ...ratings];
                const totalScore = allRatings.reduce((acc: number, val: number) => acc + val, 0);
                const average = totalScore / allRatings.length;
                setCsat({ score: average, count: allRatings.length });
            }
        }

        // Target response time logic (remains simulated for now)
        const savedTime = localStorage.getItem('sc_target_response_time');
        if (savedTime) {
            const timeNum = parseInt(savedTime, 10);
            if(!isNaN(timeNum)) {
                setSavedTargetResponseTime(timeNum);
                setTargetResponseTimeInput(savedTime);
            }
        }

    }, [customerData]);
    
    // Derived credit states
    const waUsagePercentage = waCap > 0 ? (waCreditsUsed / waCap) * 100 : 0;
    const totalCreditsPercentage = totalCreditsMonthly > 0 ? ((totalCreditsAvailable / totalCreditsMonthly) * 100) : 0;
    const waCapReached = waUsagePercentage >= 100;
    
    const creditColorClass = totalCreditsPercentage > 60 ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400'
                       : totalCreditsPercentage > 30 ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400'
                       : 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400';

    const handleSaveTargetTime = () => {
        const time = parseInt(targetResponseTimeInput, 10);
        if (isNaN(time) || time <= 0) {
            toast({
                variant: "destructive",
                title: "Valor no válido",
                description: "Por favor, introduce un número positivo de minutos.",
            });
            return;
        }
        localStorage.setItem('sc_target_response_time', time.toString());
        setSavedTargetResponseTime(time);
        toast({
            title: "Objetivo Guardado",
            description: `El nuevo tiempo de respuesta objetivo es ${time} minutos.`,
        });
    };
    
    const handleExport = () => {
        toast({
            title: "Exportación iniciada",
            description: "Se está generando tu archivo CSV. La descarga comenzará en breve.",
        });
    };

    const handleAddonPurchase = async (type: 'credits' | 'wa_boost', pack: string) => {
        if (!user) {
            toast({ variant: 'destructive', title: 'Error', description: 'Debes iniciar sesión para comprar.' });
            return;
        }
        try {
            const functions = getFunctions();
            const purchaseAddonCallable = httpsCallable(functions, 'purchaseAddon');
            await purchaseAddonCallable({ type, pack });
            
            toast({
                title: '¡Compra Exitosa!',
                description: `Tu add-on ha sido añadido a tu cuenta.`,
            });
        } catch (error: any) {
            console.error("Addon Purchase Error:", error);
            toast({
                variant: 'destructive',
                title: 'Error en la compra',
                description: error.message || 'No se pudo completar la compra.',
            });
        } finally {
            setCreditPurchaseDialogOpen(false);
            setWaBoostPurchaseDialogOpen(false);
        }
    };

    const channelIcons: { [key: string]: React.ElementType } = {
        WhatsApp: WhatsAppIcon,
        Facebook: Facebook,
        Instagram: Camera,
        Email: Mail
    };

    const isDemoMode = customerData?.demoModeEnabled;
    const isAnyIntegrationConnected = customerData?.integrations && Object.values(customerData.integrations).some(Boolean);
    const showData = isDemoMode || isAnyIntegrationConnected;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
                <p className="text-muted-foreground">
                  Una vista general de las métricas y actividad de tus canales.
                </p>
            </div>
            <Button onClick={() => router.push('/agents')}>
                <Users className="mr-2 h-4 w-4" />
                Gestionar Agentes
            </Button>
        </div>
        
      {!isAnyIntegrationConnected && (
        <Alert>
          <Rocket className="h-4 w-4" />
          <AlertTitle>¡Bienvenido a Social Connect!</AlertTitle>
          <AlertDescription>
            Aún no has conectado ningún canal.{' '}
            <Button variant="link" className="p-0 h-auto" asChild>
              <Link href="/settings">Conecta una integración</Link>
            </Button>{' '}
            para empezar a ver tus métricas reales.
          </AlertDescription>
        </Alert>
      )}

      <div className={cn("grid gap-6 md:grid-cols-2", currentPlan === 'BASIC' ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
        <Dialog>
            <DialogTrigger asChild>
                <Card className="cursor-pointer shadow-md hover:shadow-lg transition-shadow">
                  <CardContent className="flex flex-col items-center justify-center p-6 gap-2">
                    <div className={cn("p-3 rounded-full mb-2", showData ? creditColorClass : 'bg-muted')}>
                        <DollarSign className={cn(showData ? '' : 'text-muted-foreground')} />
                    </div>
                    <p className="text-3xl font-bold">{showData ? totalCreditsAvailable : '—'}</p>
                    <p className="text-sm font-medium text-muted-foreground">Créditos Totales</p>
                    {showData && (
                        <div className="w-full pt-2">
                            <Progress value={totalCreditsPercentage} className={cn("h-2", 
                                totalCreditsPercentage > 60 ? '[&>div]:bg-green-600' : 
                                totalCreditsPercentage > 30 ? '[&>div]:bg-yellow-500' : 
                                '[&>div]:bg-red-600'
                            )} />
                            <p className="text-xs text-muted-foreground text-center mt-1">{totalCreditsPercentage.toFixed(0)}% disponible de {totalCreditsMonthly}</p>
                        </div>
                    )}
                  </CardContent>
                </Card>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Resumen de Créditos</DialogTitle>
                    <DialogDescription>
                        Visualiza tu consumo y recarga cuando lo necesites.
                    </DialogDescription>
                </DialogHeader>
                
                {waCapReached && (
                    <Alert variant="destructive" className="mt-4">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>Límite de WhatsApp alcanzado</AlertTitle>
                        <AlertDescription>
                        Aún puedes usar Instagram y Facebook. Para continuar en WhatsApp, compra un WhatsApp Boost.
                        </AlertDescription>
                    </Alert>
                )}

                <div className="my-4 space-y-6">
                    <div>
                        <div className="flex justify-between items-center mb-1 text-sm">
                            <h4 className="font-semibold">Créditos Totales Disponibles</h4>
                            <p><span className="font-bold text-base">{showData ? totalCreditsAvailable : '—'}</span> / {showData ? totalCreditsMonthly: '—'}</p>
                        </div>
                        <Progress value={showData ? totalCreditsPercentage : 0} />
                    </div>

                    <div>
                        <div className="flex justify-between items-center mb-1 text-sm">
                            <h4 className="font-semibold flex items-center gap-2">
                                <WhatsAppIcon className="h-5 w-5 text-channel-whatsapp"/> 
                                <span>Consumo de WhatsApp <span className="text-muted-foreground">(límite mensual)</span></span>
                            </h4>
                            <p><span className="font-bold text-base">{showData ? waCreditsUsed : '—'}</span> / {showData ? waCap : '—'}</p>
                        </div>
                        <Progress value={showData ? waUsagePercentage : 0} className="[&>div]:bg-channel-whatsapp" />
                        <p className="text-xs text-muted-foreground mt-1.5">Este es el máximo de créditos de tu plan que puedes usar en WhatsApp cada mes. Los créditos de WhatsApp forman parte de tus créditos totales del plan.</p>
                    </div>
                </div>
                
                <Separator />

                <div className="grid grid-cols-2 gap-4 pt-2">
                    <Dialog open={creditPurchaseDialogOpen} onOpenChange={setCreditPurchaseDialogOpen}>
                        <DialogTrigger asChild>
                            <Button variant="secondary" className="w-full">Comprar más créditos</Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[425px]">
                            <DialogHeader>
                                <DialogTitle>Elige tu paquete de créditos</DialogTitle>
                                <DialogDescription>Los créditos se añadirán a tu cuenta inmediatamente.</DialogDescription>
                            </DialogHeader>
                            <RadioGroup defaultValue={selectedCreditPack} onValueChange={setSelectedCreditPack} className="my-6 space-y-3">
                                <Label className={cn("flex items-center justify-between rounded-lg border p-4 cursor-pointer transition-all", selectedCreditPack === '3000' && "border-primary ring-2 ring-primary")}><div className="flex items-center gap-3"><Star className="h-5 w-5 text-yellow-400 fill-yellow-400" /><span className="font-bold">3000 créditos</span></div><span className="font-bold text-lg">$49</span><RadioGroupItem value="3000" id="pack3000" className="sr-only" /></Label>
                                <Label className={cn("flex items-center justify-between rounded-lg border p-4 cursor-pointer transition-all", selectedCreditPack === '1000' && "border-primary ring-2 ring-primary")}><span className="font-bold">1000 créditos</span><span className="font-bold text-lg">$20</span><RadioGroupItem value="1000" id="pack1000" className="sr-only" /></Label>
                                <Label className={cn("flex items-center justify-between rounded-lg border p-4 cursor-pointer transition-all", selectedCreditPack === '500' && "border-primary ring-2 ring-primary")}><span className="font-bold">500 créditos</span><span className="font-bold text-lg">$12</span><RadioGroupItem value="500" id="pack500" className="sr-only" /></Label>
                            </RadioGroup>
                            <p className="text-xs text-muted-foreground text-center -mt-2">
                                Esta es una compra única. Los créditos no utilizados no se transfieren al siguiente ciclo de facturación.
                            </p>
                            <p className="text-xs text-muted-foreground text-center mt-4 px-4">Puedes solicitar un reembolso completo dentro de las 24 horas, siempre y cuando no se hayan utilizado los créditos.</p>
                            <DialogFooter>
                                <DialogClose asChild><Button variant="outline">Cancelar</Button></DialogClose>
                                <Button onClick={() => handleAddonPurchase('credits', selectedCreditPack)}>Comprar ahora</Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                    
                    <Dialog open={waBoostPurchaseDialogOpen} onOpenChange={setWaBoostPurchaseDialogOpen}>
                        <DialogTrigger asChild>
                            <Button className="w-full bg-channel-whatsapp hover:bg-channel-whatsapp/90 text-white">Comprar WhatsApp Boost</Button>
                        </DialogTrigger>
                         <DialogContent className="sm:max-w-[425px]">
                            <DialogHeader>
                                <DialogTitle>WhatsApp Boost</DialogTitle>
                                <DialogDescription>Aumenta tu límite de créditos de WhatsApp para este mes.</DialogDescription>
                            </DialogHeader>
                            <RadioGroup defaultValue={selectedWaBoost} onValueChange={setSelectedWaBoost} className="my-6 space-y-3">
                                <Label className={cn("flex items-center justify-between rounded-lg border p-4 cursor-pointer transition-all", selectedWaBoost === '1000' && "border-primary ring-2 ring-primary")}><span className="font-bold">+1000 créditos WA</span><span className="font-bold text-lg">$20</span><RadioGroupItem value="1000" id="waboost1000" className="sr-only" /></Label>
                                <Label className={cn("flex items-center justify-between rounded-lg border p-4 cursor-pointer transition-all", selectedWaBoost === '500' && "border-primary ring-2 ring-primary")}><span className="font-bold">+500 créditos WA</span><span className="font-bold text-lg">$12</span><RadioGroupItem value="500" id="waboost500" className="sr-only" /></Label>
                            </RadioGroup>
                            <p className="text-xs text-muted-foreground text-center -mt-2">
                                Este es un cargo único que solo aplica para el ciclo de facturación actual.
                            </p>
                            <p className="text-xs text-muted-foreground text-center mt-4 px-4">Puedes solicitar un reembolso completo dentro de las 24 horas, siempre y cuando no se hayan utilizado los créditos del boost.</p>
                            <DialogFooter>
                                <DialogClose asChild><Button variant="outline">Cancelar</Button></DialogClose>
                                <Button onClick={() => handleAddonPurchase('wa_boost', selectedWaBoost)}>Comprar Boost</Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>
                 <p className="text-xs text-muted-foreground mt-2 text-center">WhatsApp consume más créditos (1.0) por interacción que Instagram/Facebook (0.5) debido a los costos del canal.</p>
            </DialogContent>
        </Dialog>
        
        {currentPlan !== 'BASIC' && (
          <Dialog>
              <DialogTrigger asChild>
                  <Card className="cursor-pointer shadow-md hover:shadow-lg transition-shadow">
                      <CardContent className="flex flex-col items-center justify-center p-6 gap-1">
                          <div className="p-3 rounded-full bg-orange-100 dark:bg-orange-900/30 mb-2">
                              <Clock className="h-8 w-8 text-orange-600 dark:text-orange-400" />
                          </div>
                          <p className="text-3xl font-bold">{showData ? '2m 15s' : '—'}</p>
                          <p className="text-sm font-medium text-muted-foreground">Tiempo de Respuesta</p>
                      </CardContent>
                  </Card>
              </DialogTrigger>
              <DialogContent>
                  <DialogHeader>
                      <DialogTitle>Objetivo de Tiempo de Respuesta</DialogTitle>
                      <DialogDescription>
                          Define el objetivo de tiempo de respuesta (en minutos) y supervisa el rendimiento de los agentes.
                      </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-6 my-4">
                      <div className="p-4 bg-muted/50 rounded-lg">
                          <h4 className="font-semibold text-sm mb-3 text-center">Definir Objetivo Global</h4>
                          <div className="flex items-center justify-center gap-2">
                              <Label htmlFor="target-time" className="font-bold whitespace-nowrap">
                                  Tiempo Objetivo:
                              </Label>
                              <Input
                                  id="target-time"
                                  type="number"
                                  className="w-20"
                                  value={targetResponseTimeInput}
                                  onChange={(e) => setTargetResponseTimeInput(e.target.value)}
                              />
                              <span className="text-sm text-muted-foreground">minutos</span>
                              <Button onClick={handleSaveTargetTime}>Guardar</Button>
                          </div>
                      </div>

                      <div>
                          <h4 className="font-semibold text-sm mb-3">Rendimiento de Agentes (vs. {savedTargetResponseTime} min)</h4>
                           {!showData ? (
                                <p className="text-sm text-muted-foreground text-center py-4">Conecta un canal para ver el rendimiento de los agentes.</p>
                           ) : (
                              <div className="space-y-3">
                                  {agentPerformance.map(agent => {
                                      let statusColor = 'bg-gray-400';
                                      let statusText = 'N/A';
                                      if (savedTargetResponseTime > 0) {
                                          if (agent.avgResponse <= savedTargetResponseTime) {
                                              statusColor = 'bg-green-500';
                                              statusText = 'Dentro del objetivo';
                                          } else if (agent.avgResponse <= savedTargetResponseTime * 1.25) {
                                              statusColor = 'bg-yellow-500';
                                              statusText = 'Cerca del objetivo';
                                          } else {
                                              statusColor = 'bg-red-500';
                                              statusText = 'Fuera del objetivo';
                                          }
                                      }
                                      
                                      return (
                                          <div key={agent.name} className="flex items-center justify-between p-2 rounded-md hover:bg-muted/50">
                                              <span className="font-medium text-sm">{agent.name}</span>
                                              <div className="flex items-center gap-2">
                                                  <span className={cn("h-2.5 w-2.5 rounded-full", statusColor)} title={statusText}></span>
                                                  <span className="text-sm font-mono text-muted-foreground w-16 text-right">{agent.avgResponse.toFixed(1)} min</span>
                                              </div>
                                          </div>
                                      )
                                  })}
                              </div>
                           )}
                      </div>
                  </div>
                  <DialogFooter>
                      <p className="text-xs text-muted-foreground text-center w-full">El tiempo promedio de respuesta de los agentes es un dato simulado para esta demostración.</p>
                  </DialogFooter>
              </DialogContent>
          </Dialog>
        )}

         <Dialog>
            <DialogTrigger asChild>
                <Card className="cursor-pointer shadow-md hover:shadow-lg transition-shadow">
                    <CardContent className="flex flex-col items-center justify-center p-6 gap-1">
                        <div className="p-3 rounded-full bg-yellow-100 dark:bg-yellow-900/30 mb-2">
                            <Star className="h-8 w-8 text-yellow-500 fill-yellow-500" />
                        </div>
                        <p className="text-3xl font-bold">{showData ? `${csat.score.toFixed(1)}/5` : '—'}</p>
                        <p className="text-sm font-medium text-muted-foreground">Satisfacción (CSAT)</p>
                    </CardContent>
                </Card>
            </DialogTrigger>
            <DialogContent className="max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Análisis de Satisfacción (CSAT)</DialogTitle>
                    <DialogDescription>
                        Explora el rendimiento de satisfacción del cliente por agente y a lo largo del tiempo.
                    </DialogDescription>
                </DialogHeader>
                {!showData ? (
                    <div className="text-center py-12 text-muted-foreground">Conecta un canal para ver las métricas de CSAT.</div>
                ) : (
                    <Tabs defaultValue="daily" className="mt-2">
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="daily">Evolución por Día</TabsTrigger>
                            <TabsTrigger value="today">Rendimiento de Hoy</TabsTrigger>
                        </TabsList>
                        <TabsContent value="daily" className="mt-4">
                            <Card>
                                <CardHeader>
                                    <CardTitle>CSAT Últimos 7 Días</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <ChartContainer config={csatChartConfig} className="h-[300px] w-full">
                                        <LineChart data={dailyCsatData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                            <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
                                            <YAxis type="number" domain={[4, 5]} tickLine={false} axisLine={false} tickMargin={8} />
                                            <Tooltip content={<ChartTooltipContent indicator="dot" />} />
                                            <Legend content={<ChartLegendContent />} />
                                            <Line type="monotone" dataKey="Ana" stroke="var(--color-Ana)" strokeWidth={2} dot={true} />
                                            <Line type="monotone" dataKey="Luis" stroke="var(--color-Luis)" strokeWidth={2} dot={true} />
                                            <Line type="monotone" dataKey="María" stroke="var(--color-María)" strokeWidth={2} dot={true} />
                                        </LineChart>
                                    </ChartContainer>
                                </CardContent>
                            </Card>
                        </TabsContent>
                        <TabsContent value="today" className="mt-4">
                             <Card>
                                <CardHeader>
                                    <CardTitle>CSAT por Agente (Hoy)</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {todayCsatByAgent.map(agent => {
                                         const avatar = PlaceHolderImages.find(p => p.id === agent.avatarId);
                                         return (
                                            <div key={agent.name} className="flex items-center gap-4 p-2 rounded-lg hover:bg-muted/50">
                                                <Avatar className="h-10 w-10 border">
                                                    {avatar && <AvatarImage src={avatar.imageUrl} alt={agent.name} />}
                                                    <AvatarFallback>{agent.name.charAt(0)}</AvatarFallback>
                                                </Avatar>
                                                <div className="flex-1">
                                                    <p className="font-semibold">{agent.name}</p>
                                                    <p className="text-sm text-muted-foreground">{agent.reviews} reseñas hoy</p>
                                                </div>
                                                <div className="flex items-center gap-1 text-lg font-bold text-yellow-500">
                                                    <Star className="h-5 w-5 fill-current" />
                                                    <span>{agent.score.toFixed(1)}</span>
                                                </div>
                                            </div>
                                         )
                                    })}
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>
                )}
                <DialogFooter className="pt-4">
                     <Button variant="outline" onClick={handleExport}>
                        <Download className="mr-2 h-4 w-4" />
                        Exportar a CSV
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>


        <Dialog>
            <DialogTrigger asChild>
                <Card className="cursor-pointer shadow-md hover:shadow-lg transition-shadow">
                    <CardContent className="flex flex-col items-center justify-center p-6 gap-1">
                        <div className="p-3 rounded-full bg-green-100 dark:bg-green-900/30 mb-2">
                            <CheckCircle className="h-8 w-8 text-green-600 dark:text-green-400" />
                        </div>
                        <p className="text-3xl font-bold">{showData ? '+45' : '—'}</p>
                        <p className="text-sm font-medium text-muted-foreground">Resueltas Hoy</p>
                    </CardContent>
                </Card>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Resumen de Actividad</DialogTitle>
                    <DialogDescription>
                        Un vistazo rápido a la actividad de conversaciones del día y de la semana.
                    </DialogDescription>
                </DialogHeader>
                {!showData ? (
                    <div className="text-center py-12 text-muted-foreground">Conecta un canal para ver la actividad.</div>
                ) : (
                    <Tabs defaultValue="today" className="mt-4">
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="today">Resumen del Día</TabsTrigger>
                            <TabsTrigger value="weekly">Resumen Semanal</TabsTrigger>
                        </TabsList>
                        <TabsContent value="today" className="mt-4">
                            <div className="grid gap-4">
                                <div className="flex items-center justify-between rounded-lg border p-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-primary/10 rounded-full">
                                            <MessageSquare className="h-6 w-6 text-primary" />
                                        </div>
                                        <span className="font-semibold">Interacciones Totales</span>
                                    </div>
                                    <span className="font-bold text-lg">85</span>
                                </div>
                                <div className="flex items-center justify-between rounded-lg border p-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-orange-100 dark:bg-orange-900/30 rounded-full">
                                            <Clock className="h-6 w-6 text-orange-600 dark:text-orange-400" />
                                        </div>
                                        <span className="font-semibold">En Espera</span>
                                    </div>
                                    <span className="font-bold text-lg">5</span>
                                </div>
                                <div className="flex items-center justify-between rounded-lg border p-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-full">
                                            <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
                                        </div>
                                        <span className="font-semibold">Cerradas</span>
                                    </div>
                                    <span className="font-bold text-lg">45</span>
                                </div>
                                <div className="flex items-center justify-between rounded-lg border p-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-full">
                                            <Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                                        </div>
                                        <span className="font-semibold">Asignadas</span>
                                    </div>
                                    <span className="font-bold text-lg">60</span>
                                </div>
                                <div className="flex items-center justify-between rounded-lg border p-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-full">
                                            <Users className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
                                        </div>
                                        <span className="font-semibold">Nuevos Clientes</span>
                                    </div>
                                    <span className="font-bold text-lg">12</span>
                                </div>
                            </div>
                        </TabsContent>
                        <TabsContent value="weekly" className="mt-4">
                            <div className="grid gap-4">
                                 <div className="flex items-center justify-between rounded-lg border p-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-primary/10 rounded-full">
                                            <MessageSquare className="h-6 w-6 text-primary" />
                                        </div>
                                        <span className="font-semibold">Interacciones (Semana)</span>
                                    </div>
                                    <span className="font-bold text-lg">595</span>
                                </div>
                                 <div className="flex items-center justify-between rounded-lg border p-3">
                                    <div className="flex items-center gap-3">
                                         <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-full">
                                            <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400" />
                                        </div>
                                        <span className="font-semibold">Cerradas (Semana)</span>
                                    </div>
                                    <span className="font-bold text-lg">315</span>
                                </div>
                                <div className="flex items-center justify-between rounded-lg border p-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-full">
                                            <Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                                        </div>
                                        <span className="font-semibold">Asignadas (Semana)</span>
                                    </div>
                                    <span className="font-bold text-lg">420</span>
                                </div>
                                 <div className="flex items-center justify-between rounded-lg border p-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-yellow-100 dark:bg-yellow-900/30 rounded-full">
                                            <Users className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
                                        </div>
                                        <span className="font-semibold">Nuevos Clientes (Semana)</span>
                                    </div>
                                    <span className="font-bold text-lg">42</span>
                                </div>
                            </div>
                            <p className="text-xs text-muted-foreground text-center mt-4">El resumen semanal se reinicia cada domingo a la medianoche.</p>
                        </TabsContent>
                    </Tabs>
                )}
                <DialogFooter className="pt-4">
                    <Button variant="outline" onClick={handleExport}>
                        <Download className="mr-2 h-4 w-4" />
                        Exportar Resumen
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Dialog>
            <DialogTrigger asChild>
                <Card className="lg:col-span-1 cursor-pointer shadow-md hover:shadow-lg transition-shadow">
                    <CardHeader>
                        <CardTitle>Conversaciones por Canal</CardTitle>
                        <CardDescription>Un desglose de los canales de donde provienen tus conversaciones.</CardDescription>
                    </CardHeader>
                    <CardContent>
                       { !showData ? (
                            <div className="h-[250px] flex items-center justify-center text-muted-foreground text-sm">Conecta un canal para ver el desglose.</div>
                        ) : (
                            <ChartContainer
                            config={chartConfig}
                            className="h-[250px] w-full"
                            >
                            <BarChart data={conversationsByChannel} margin={{ top: 5, right: 20, left: -10, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="channel" tickLine={false} axisLine={false} tickMargin={8} />
                                <YAxis tickLine={false} axisLine={false} tickMargin={8} />
                                <ChartTooltip
                                cursor={false}
                                content={<ChartTooltipContent indicator="dot" />}
                                />
                                <Bar dataKey="value" radius={8}>
                                    {conversationsByChannel.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.fill} />
                                    ))}
                                </Bar>
                            </BarChart>
                            </ChartContainer>
                        )}
                    </CardContent>
                </Card>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Detalle por Canal</DialogTitle>
                    <DialogDescription>
                        Revisa el volumen de conversaciones por cada canal, tanto diario como semanal.
                    </DialogDescription>
                </DialogHeader>
                <Tabs defaultValue="today" className="mt-4">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="today">Resumen del Día</TabsTrigger>
                        <TabsTrigger value="weekly">Resumen Semanal</TabsTrigger>
                    </TabsList>
                    <TabsContent value="today" className="mt-4">
                        <div className="space-y-4">
                            {dailyConversationsByChannel.map((channelData) => {
                                const Icon = channelIcons[channelData.channel];
                                const colorClass = `text-channel-${channelData.channel.toLowerCase()}`;
                                const bgColorClass = `bg-channel-${channelData.channel.toLowerCase()}/10`;
                                return (
                                    <div key={channelData.channel} className="flex items-center justify-between rounded-lg border p-3">
                                        <div className="flex items-center gap-3">
                                            <div className={cn("p-2 rounded-full", bgColorClass)}>
                                                <Icon className={cn("h-6 w-6", colorClass)} />
                                            </div>
                                            <span className="font-semibold">{channelData.channel}</span>
                                        </div>
                                        <span className="font-bold text-lg">{channelData.value}</span>
                                    </div>
                                )
                            })}
                        </div>
                    </TabsContent>
                    <TabsContent value="weekly" className="mt-4">
                        <div className="space-y-4">
                            {conversationsByChannel.map((channelData) => {
                                 const Icon = channelIcons[channelData.channel];
                                 const colorClass = `text-channel-${channelData.channel.toLowerCase()}`;
                                 const bgColorClass = `bg-channel-${channelData.channel.toLowerCase()}/10`;
                                 return (
                                     <div key={channelData.channel} className="flex items-center justify-between rounded-lg border p-3">
                                         <div className="flex items-center gap-3">
                                             <div className={cn("p-2 rounded-full", bgColorClass)}>
                                                 <Icon className={cn("h-6 w-6", colorClass)} />
                                             </div>
                                             <span className="font-semibold">{channelData.channel}</span>
                                         </div>
                                         <span className="font-bold text-lg">{channelData.value}</span>
                                     </div>
                                 )
                            })}
                        </div>
                    </TabsContent>
                </Tabs>
                <DialogFooter className="pt-4">
                    <Button variant="outline" onClick={handleExport}>
                        <Download className="mr-2 h-4 w-4" />
                        Exportar Datos
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
        
        {currentPlan !== 'BASIC' && (
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle>Ranking de Agentes</CardTitle>
              <CardDescription>
                  Top agentes por conversaciones cerradas.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
                {!showData ? (
                    <div className="h-full flex items-center justify-center text-muted-foreground text-sm">Conecta un canal para ver el ranking.</div>
                ) : (
                    agentLeaderboard.map((agent) => {
                      const avatar = PlaceHolderImages.find(p => p.id === agent.avatarId);
                      const rankColor = agent.rank === 1 ? "text-amber-400" : agent.rank === 2 ? "text-slate-400" : "text-amber-800";
                      return (
                          <div key={agent.rank} className="flex items-center gap-4">
                              <Trophy className={`h-6 w-6 ${rankColor}`} />
                              <Avatar className="hidden h-9 w-9 sm:flex border">
                                  {avatar && <AvatarImage src={avatar.imageUrl} alt="Avatar" />}
                                  <AvatarFallback>{agent.name.charAt(0)}</AvatarFallback>
                              </Avatar>
                              <div className="grid gap-1 flex-1">
                                  <p className="text-sm font-medium leading-none">{agent.name}</p>
                                  <p className="text-sm text-muted-foreground">{agent.closed} cerradas</p>
                              </div>
                              <div className="flex items-center gap-1 text-sm font-semibold">
                                  <Star className="h-4 w-4 text-yellow-400 fill-yellow-400" />
                                  {agent.csat.toFixed(1)}
                              </div>
                          </div>
                      )
                    })
                )}
            </CardContent>
            <CardFooter>
              <p className="text-xs text-muted-foreground w-full text-center">El ranking se reinicia cada día a la medianoche.</p>
            </CardFooter>
          </Card>
        )}
        
        <Dialog>
            <DialogTrigger asChild>
                <Card className="lg:col-span-1 cursor-pointer shadow-md hover:shadow-lg transition-shadow">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Tag className="h-5 w-5" />
                            Etiquetas del Día
                        </CardTitle>
                        <CardDescription>
                            Uso de etiquetas en las conversaciones de hoy.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-4">
                        {!showData ? (
                             <div className="h-full flex items-center justify-center text-muted-foreground text-sm pt-8">Conecta un canal para ver las etiquetas.</div>
                        ) : (
                            dailyTagsData.slice(0, 3).map((tag) => {
                                const total = dailyTagsData.reduce((sum, t) => sum + t.count, 0);
                                const percentage = total > 0 ? (tag.count / total) * 100 : 0;
                                return (
                                    <div key={tag.name} className="space-y-2">
                                        <div className="flex justify-between items-center text-sm">
                                            <Badge variant="outline" className={cn("capitalize font-medium", tagColors[tag.name.toLowerCase()])}>{tag.name}</Badge>
                                            <span className="font-semibold">{tag.count}</span>
                                        </div>
                                        <Progress value={percentage} className="h-2" />
                                    </div>
                                )
                            })
                        )}
                    </CardContent>
                     <CardFooter>
                         <p className="text-xs text-muted-foreground w-full text-center">Haz clic para ver el detalle</p>
                    </CardFooter>
                </Card>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Análisis de Etiquetas</DialogTitle>
                    <DialogDescription>
                        Las etiquetas te ayudan a categorizar y entender los temas de tus conversaciones. Usa esta vista para identificar tendencias diarias y semanales.
                    </DialogDescription>
                </DialogHeader>
                <Tabs defaultValue="today" className="mt-4">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="today">Resumen del Día</TabsTrigger>
                        <TabsTrigger value="weekly">Resumen Semanal</TabsTrigger>
                    </TabsList>
                    <TabsContent value="today" className="mt-4">
                        <div className="space-y-4">
                            {dailyTagsData.map((tag) => {
                                const total = dailyTagsData.reduce((sum, t) => sum + t.count, 0);
                                const percentage = total > 0 ? (tag.count / total) * 100 : 0;
                                return (
                                <div key={tag.name} className="flex items-center">
                                    <Badge variant="outline" className={cn("capitalize font-medium w-28 text-center justify-center", tagColors[tag.name.toLowerCase()])}>{tag.name}</Badge>
                                    <div className="flex-1 mx-4">
                                        <Progress value={percentage} className="h-2" />
                                    </div>
                                    <span className="font-bold w-12 text-right">{tag.count}</span>
                                </div>
                            )})}
                        </div>
                    </TabsContent>
                    <TabsContent value="weekly" className="mt-4">
                         <div className="space-y-4">
                            {weeklyTagsData.map((tag) => {
                                const total = weeklyTagsData.reduce((sum, t) => sum + t.count, 0);
                                const percentage = total > 0 ? (tag.count / total) * 100 : 0;
                                return (
                                <div key={tag.name} className="flex items-center">
                                    <Badge variant="outline" className={cn("capitalize font-medium w-28 text-center justify-center", tagColors[tag.name.toLowerCase()])}>{tag.name}</Badge>
                                    <div className="flex-1 mx-4">
                                        <Progress value={percentage} className="h-2" />
                                    </div>
                                    <span className="font-bold w-12 text-right">{tag.count}</span>
                                </div>
                            )})}
                        </div>
                    </TabsContent>
                </Tabs>
                <DialogFooter className="pt-4">
                    <Button variant="outline" onClick={handleExport}>
                        <Download className="mr-2 h-4 w-4" />
                        Exportar Datos
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>

        {currentPlan !== 'BASIC' && (
          <Card className="lg:col-span-1">
              <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5" />
                      Gestión de Carga de Agentes
                  </CardTitle>
                  <CardDescription>
                  Visualiza y ajusta el número máximo de chats para cada agente.
                  </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-6">
                {!showData ? (
                    <div className="h-full flex items-center justify-center text-muted-foreground text-sm">Conecta un canal para gestionar la carga.</div>
                ) : (
                  agentWorkload.map((agent) => {
                  const avatar = PlaceHolderImages.find((p) => p.id === agent.avatarId);
                  const loadPercentage = agent.capacity > 0 ? (agent.assigned / agent.capacity) * 100 : 0;
                  return (
                      <div key={agent.name} className="space-y-3">
                      <div className="flex items-center gap-4">
                          <Avatar className="h-9 w-9 border">
                          {avatar && <AvatarImage src={avatar.imageUrl} alt={agent.name} />}
                          <AvatarFallback>{agent.name.charAt(0)}</AvatarFallback>
                          </Avatar>
                          <div className="grid gap-1 flex-1">
                          <p className="text-sm font-medium leading-none">{agent.name}</p>
                          <p className="text-sm text-muted-foreground">
                              Carga: {agent.assigned} / {agent.capacity} chats
                          </p>
                          </div>
                          <div className="flex items-center gap-2">
                              <Label htmlFor={`capacity-${agent.name}`} className="text-sm sr-only">Capacidad</Label>
                              <Input 
                                  id={`capacity-${agent.name}`}
                                  type="number"
                                  className="w-16 h-8"
                                  value={agent.capacity}
                                  onChange={(e) => handleCapacityChange(agent.name, parseInt(e.target.value))}
                                  min="0"
                              />
                          </div>
                      </div>
                      <Progress value={loadPercentage} className="h-2" />
                      </div>
                  );
                  })
                )}
              </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
