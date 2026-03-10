'use client';
import { useEffect, useState, useRef } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, Zap, Upload, CreditCard, Download, MapPin, Plus, Minus, Settings, Mail, ShieldCheck, Link as LinkIcon, Star, RefreshCw, TestTube2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Separator } from '@/components/ui/separator';
import { WhatsAppIcon, FacebookIcon, InstagramIcon, TikTokIcon } from '@/components/icons';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useUser, useFirestore, useDoc, useCollection, useMemoFirebase, updateDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { ApiIntegrationGuide } from '@/components/api-integration-guide';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { Agent, BillingAddon } from '@/lib/types';
import { Switch } from '@/components/ui/switch';


type Channel = 'WhatsApp' | 'Facebook' | 'Instagram' | 'TikTok' | 'Email' | 'Web';

type Integration = {
    id: Channel;
    name: string;
    description: string;
    icon: React.ElementType;
    comingSoon?: boolean;
};

const integrationsList: Integration[] = [
    { id: 'WhatsApp', name: 'WhatsApp Business', description: 'Conecta tu cuenta de WhatsApp Business para gestionar chats.', icon: WhatsAppIcon },
    { id: 'Facebook', name: 'Facebook Messenger', description: 'Sincroniza tus mensajes de Messenger y gestiona las conversaciones.', icon: FacebookIcon },
    { id: 'Instagram', name: 'Instagram Direct', description: 'Responde a tus mensajes directos de Instagram.', icon: InstagramIcon },
    { id: 'Email', name: 'Soporte por Email', description: 'Conecta un correo de soporte para centralizar los tickets.', icon: Mail },
    { id: 'TikTok', name: 'TikTok for Business', description: 'Gestiona comentarios y mensajes de tu cuenta de TikTok.', icon: TikTokIcon, comingSoon: true },
    { id: 'Web', name: 'Web & App SDK', description: 'Integra un widget de chat en tu propia página web o aplicación móvil.', icon: LinkIcon }
];

const PLAN_LIMITS: { [key: string]: number } = {
    BASIC: 1,
    GROWTH: 3,
    PRO: 5,
};

const PlanCard = ({ plan, isHighlighted, onSelectPlan, currentPlan }: { plan: any, isHighlighted?: boolean, onSelectPlan: (plan: any) => void, currentPlan: string }) => {
    const isCurrent = plan.name.toUpperCase() === currentPlan.toUpperCase();
    
    return (
    <Card className={cn("rounded-lg p-6 flex flex-col h-full relative", isCurrent && "ring-2 ring-primary bg-accent")}>
        {isHighlighted && !isCurrent && (
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs font-bold px-4 py-1 rounded-full flex items-center gap-1">
                <Zap className="w-3 h-3" />
                MÁS POPULAR
            </div>
        )}
         <CardHeader className="text-center p-0 mb-6">
            <h3 className="text-lg font-black uppercase text-primary">{plan.displayName}</h3>
            <p className="text-4xl font-extrabold my-2">{plan.priceString}</p>
            <p className="text-sm text-muted-foreground font-semibold">{plan.description}</p>
        </CardHeader>
        <CardContent className="flex-grow mb-6 p-0">
            <p className="font-bold mb-3">Incluye:</p>
            <ul className="space-y-3 text-sm">
                {plan.features.map((feature: string, index: number) => (
                    <li key={index} className="flex items-start">
                        <CheckCircle className="w-4 h-4 text-green-500 mr-3 mt-0.5 flex-shrink-0" />
                        <span>{feature}</span>
                    </li>
                ))}
            </ul>
        </CardContent>
        <div className="mt-auto">
            <Button className="w-full" variant={isCurrent ? 'secondary' : (isHighlighted ? 'default' : 'outline')} onClick={() => onSelectPlan(plan)} disabled={isCurrent}>
                {isCurrent ? 'Plan Actual' : (isHighlighted ? 'Continuar con Growth' : 'Seleccionar Plan')}
            </Button>
            <div className="text-center mt-4">
                <p className="font-bold text-sm">{plan.annual.price}</p>
                <p className="text-xs text-muted-foreground">{plan.annual.saving}</p>
            </div>
        </div>
    </Card>
)};


const plans = [
    { name: 'BASIC', displayName: 'PLAN BASIC', price: 29, priceString: '$29 / mes', description: 'Ideal para negocios pequeños', features: [ '1 agente (supervisor)', '1,000 créditos totales/mes (hasta 400 para WhatsApp)', '2 canales sociales (a eleccion whatsapp, facebook o instagram)', 'Bandeja omnicanal', 'Dashboard completo' ], annual: { price: '$290/año', saving: '(Ahorra $58)' } },
    { name: 'GROWTH', displayName: 'PLAN GROWTH', price: 49, priceString: '$49 / mes', description: 'Tu plan más vendido', features: [ '3 agentes (1 supervisor, 2 agentes)', '3,000 créditos totales/mes (hasta 1,000 para WhatsApp)', 'whatsapp, facebook, instagram', 'Inbox completo', 'Comentarios de facebook e instagram', 'CSAT y métricas', 'Respuestas rápidas', 'Etiquetas' ], annual: { price: '$490/año', saving: '(Ahorra $98)' }, isHighlighted: true },
    { name: 'PRO', displayName: 'PLAN PRO', price: 79, priceString: '$79 / mes', description: 'Para equipos más activos', features: [ '5 agentes ( 1 supervisor 4 agentes)', '6,000 créditos totales/mes (hasta 2,000 para WhatsApp)', 'whatsapp, facebook, instagram', 'Analytics completos', 'Prioridad soporte', 'Historial avanzado' ], annual: { price: '$790/año', saving: '(Ahorra $158)' } },
];

const soundOptions = [ { value: 'default', label: 'Por defecto' }, { value: 'chime', label: 'Chime' }, { value: 'alert', label: 'Alert' }, { value: 'boop', label: 'Boop' } ];

const ColorInput = ({ label, value, onChange }: { label: string, value: string, onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }) => (
    <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <div className="flex items-center gap-2">
            <Input type="color" value={value} onChange={onChange} className="w-10 h-10 p-1" />
            <span className="text-sm font-mono text-muted-foreground">{value}</span>
        </div>
    </div>
);

const billingHistory = [
    { id: 'INV-2024-003', date: '1 de Julio, 2024', amount: '$49.00', status: 'Pagado' },
    { id: 'INV-2024-002', date: '1 de Junio, 2024', amount: '$49.00', status: 'Pagado' },
    { id: 'INV-2024-001', date: '1 de Mayo, 2024', amount: '$49.00', status: 'Pagado' },
];

const defaultColors = { background: '#ffffff', clientBg: '#f1f5f9', clientFg: '#0f172a', agentBg: '#3b82f6', agentFg: '#f8fafc' };
const defaultDarkColors = { background: '#0f172a', clientBg: '#1e293b', clientFg: '#f1f5f9', agentBg: '#3b82f6', agentFg: '#f8fafc' };

export default function SettingsPage() {
    const { toast } = useToast();
    const { user } = useUser();
    const firestore = useFirestore();
    const customerDocRef = useMemoFirebase(() => user ? doc(firestore, 'customers', user.uid) : null, [user, firestore]);
    const { data: customerData, isLoading: customerLoading } = useDoc(customerDocRef);
    const agentsCollectionRef = useMemoFirebase(() => user ? collection(firestore, 'customers', user.uid, 'agents') : null, [user, firestore]);
    const { data: agents, isLoading: agentsLoading } = useCollection<Agent>(agentsCollectionRef);
    
    const [companyName, setCompanyName] = useState('');
    const [currentPlan, setCurrentPlan] = useState('GROWTH');
    const [notificationSound, setNotificationSound] = useState(soundOptions[0].value);
    const [chatColors, setChatColors] = useState(defaultColors);
    const [avatarId, setAvatarId] = useState('user-avatar');
    const [extraAgents, setExtraAgents] = useState(0);
    const [agentPurchaseCount, setAgentPurchaseCount] = useState(1);
    const [planToPurchase, setPlanToPurchase] = useState<any | null>(null);
    const [connectedIntegrations, setConnectedIntegrations] = useState<Record<Channel, boolean>>({ WhatsApp: false, Facebook: false, Instagram: false, TikTok: false, Email: false, Web: false });
    const [isTrial, setIsTrial] = useState(false);
    const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
    const [addressDialogOpen, setAddressDialogOpen] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState({ cardType: 'Visa', last4: '4242', expiry: '08/26' });
    const [billingAddress, setBillingAddress] = useState({ name: '', addressLine1: '', city: '', state: '', zip: '', country: '' });
    const [role, setRole] = useState('');
    
    const [creditPurchaseDialogOpen, setCreditPurchaseDialogOpen] = useState(false);
    const [selectedCreditPack, setSelectedCreditPack] = useState('1000');
    
    const [waBoostDialogOpen, setWaBoostDialogOpen] = useState(false);
    const [selectedWaBoost, setSelectedWaBoost] = useState('500');

    const [downgradeAlertOpen, setDowngradeAlertOpen] = useState(false);
    const [agentsToDeactivate, setAgentsToDeactivate] = useState<Agent[]>([]);
    
    const [welcomeDialogOpen, setWelcomeDialogOpen] = useState(false);
    const [unlockedFeatures, setUnlockedFeatures] = useState<string[]>([]);
    
    const [planChangeInfo, setPlanChangeInfo] = useState<{plan: any, isUpgrade: boolean} | null>(null);
    
    const [billingAddons, setBillingAddons] = useState<BillingAddon[]>([]);
    const [addonToCancel, setAddonToCancel] = useState<BillingAddon | null>(null);
    const [now, setNow] = useState(Date.now());

    const [demoMode, setDemoMode] = useState(false);

    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const storedRole = localStorage.getItem('sconnect_role') || '';
        setRole(storedRole);

        if (customerData) {
            setCompanyName(customerData.name || '');
            const planFromDb = (customerData.plan || 'GROWTH').toUpperCase();
            setCurrentPlan(planFromDb);
            setAvatarId(customerData.avatarId || 'user-avatar');
            setNotificationSound(customerData.notificationSound || soundOptions[0].value);
            const storedTheme = localStorage.getItem('sconnect_theme_v1') || 'light';
            setChatColors(customerData.chatColors || (storedTheme === 'dark' ? defaultDarkColors : defaultColors));
            setExtraAgents(customerData.extraAgents || 0);
            setConnectedIntegrations(customerData.integrations || { WhatsApp: false, Facebook: false, Instagram: false, TikTok: false, Email: false, Web: false });
            setPaymentMethod(customerData.paymentMethod || { cardType: 'Visa', last4: '4242', expiry: '08/26' });
            setBillingAddress(customerData.billingAddress || { name: customerData.name || '', addressLine1: '', city: '', state: '', zip: '', country: '' });
            setDemoMode(customerData.demoModeEnabled || false);
        }
        
        const justRegistered = sessionStorage.getItem('sconnect_just_registered');
        if (justRegistered) setIsTrial(true);

    }, [customerData, user]);

    const handleUpdateCustomer = (data: object) => {
        if (!customerDocRef) return;
        updateDocumentNonBlocking(customerDocRef, data);
    };

    const handleConfirmPlanChange = () => {
        if (!planChangeInfo) return;
        const { plan, isUpgrade } = planChangeInfo;

        const newPlanNameUpper = plan.name.toUpperCase();
        
        if (isUpgrade) {
             const currentPlanFeatures = plans.find(p => p.name === currentPlan)?.features || [];
             const newFeatures = plan.features.filter((f: string) => !currentPlanFeatures.includes(f));
             setUnlockedFeatures(newFeatures);
             handleUpdateCustomer({ plan: newPlanNameUpper });
             setWelcomeDialogOpen(true);
        } else {
             handleUpdateCustomer({ plan: newPlanNameUpper });
             toast({ title: "¡Plan Actualizado!", description: `Has cambiado al Plan ${newPlanNameUpper}. La página se recargará para aplicar los cambios.` });
             setTimeout(() => window.location.reload(), 2000);
        }

        setPlanToPurchase(null);
        setPlanChangeInfo(null);
    };

    
    const handleInitiatePlanSelection = (plan: any) => {
        if (!agents || !user) return;
        
        const currentPlanIndex = plans.findIndex(p => p.name === currentPlan);
        const newPlanIndex = plans.findIndex(p => p.name === plan.name);
        const isUpgrade = newPlanIndex > currentPlanIndex;

        setPlanChangeInfo({ plan, isUpgrade });

        if (!isUpgrade) {
            const newPlanLimit = PLAN_LIMITS[plan.name.toUpperCase() as keyof typeof PLAN_LIMITS] || 0;
            const activeAgents = agents.filter(a => a.accountStatus !== 'inactive');
            
            if (newPlanLimit < activeAgents.length) {
                const excessCount = activeAgents.length - newPlanLimit;
                const otherAgents = activeAgents.filter(agent => agent.id !== user.uid);
                const nonAdmins = otherAgents.filter(agent => agent.role !== 'admin');
                const admins = otherAgents.filter(agent => agent.role === 'admin');
                const deactivationPool = [...nonAdmins, ...admins];
                const agentsToDeactivate = deactivationPool.slice(0, excessCount);

                setAgentsToDeactivate(agentsToDeactivate);
                setDowngradeAlertOpen(true);
                return; // Wait for user confirmation in alert
            }
        }
        
        setPlanToPurchase(plan);
    };

    const handleConfirmDowngrade = () => {
        if (!planChangeInfo || !agentsCollectionRef) return;

        agentsToDeactivate.forEach(agent => {
            const agentDocRef = doc(agentsCollectionRef, agent.id);
            updateDocumentNonBlocking(agentDocRef, { accountStatus: 'inactive' });
        });

        toast({ title: "¡Plan Actualizado!", description: `Has cambiado al Plan ${planChangeInfo.plan.name}. La página se recargará.` });
        handleUpdateCustomer({ plan: planChangeInfo.plan.name.toUpperCase() });

        setDowngradeAlertOpen(false);
        setAgentsToDeactivate([]);
        setPlanChangeInfo(null);
        setTimeout(() => window.location.reload(), 2000);
    };

    const saveCompany = () => { handleUpdateCustomer({ name: companyName }); toast({ description: "Nombre de empresa guardado." }); };
    
    const saveChatColors = () => {
        handleUpdateCustomer({ chatColors });
        document.documentElement.style.setProperty('--chat-bg', chatColors.background);
        document.documentElement.style.setProperty('--client-message-bg', chatColors.clientBg);
        document.documentElement.style.setProperty('--client-message-fg', chatColors.clientFg);
        document.documentElement.style.setProperty('--agent-message-bg', chatColors.agentBg);
        document.documentElement.style.setProperty('--agent-message-fg', chatColors.agentFg);
        toast({ description: "Colores del chat guardados." });
    };

    const handleSoundChange = (value: string) => { setNotificationSound(value); toast({ title: "Previsualización de sonido", description: `Reproduciendo: ${soundOptions.find(s => s.value === value)?.label}` }); };
    const saveNotificationSound = () => { handleUpdateCustomer({ notificationSound }); toast({ description: "Sonido de notificación guardado." }); };
    const saveProfilePicture = () => { handleUpdateCustomer({ avatarId }); toast({ description: "Foto de perfil guardada. Los cambios se reflejarán en toda la aplicación." }); setTimeout(() => window.location.reload(), 1000);};
    
    const handleToggleConnection = (id: Channel) => {
        const newConnections = { ...connectedIntegrations, [id]: !connectedIntegrations[id] };
        handleUpdateCustomer({ integrations: newConnections });
        toast({ title: newConnections[id] ? "¡Conexión Exitosa!" : "Desconectado", description: `La integración con ${id} ha sido ${newConnections[id] ? 'conectada (simulado)' : 'desconectada'}.` });
    };

    const handleSavePayment = (e: React.FormEvent) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        const cardNumber = (form.elements.namedItem('cardNumber') as HTMLInputElement).value;
        if (cardNumber.length < 16) { toast({ variant: 'destructive', title: "Número de tarjeta inválido.", description: "Debe contener 16 dígitos." }); return; }
        const newPaymentMethod = { cardType: 'Visa', last4: cardNumber.slice(-4), expiry: (form.elements.namedItem('expiry') as HTMLInputElement).value };
        handleUpdateCustomer({ paymentMethod: newPaymentMethod });
        setPaymentDialogOpen(false);
        toast({ title: "Método de pago actualizado." });
    };

    const handleSaveAddress = (e: React.FormEvent) => {
        e.preventDefault();
        const form = e.target as HTMLFormElement;
        const newAddress = { name: companyName, addressLine1: (form.elements.namedItem('addressLine1') as HTMLInputElement).value, city: (form.elements.namedItem('city') as HTMLInputElement).value, state: (form.elements.namedItem('state') as HTMLInputElement).value, zip: (form.elements.namedItem('zip') as HTMLInputElement).value, country: (form.elements.namedItem('country') as HTMLInputElement).value };
        handleUpdateCustomer({ billingAddress: newAddress });
        setAddressDialogOpen(false);
        toast({ title: "Dirección de facturación actualizada." });
    };

    const handleAddonPurchase = async (type: 'agent' | 'credits' | 'wa_boost', payload: { quantity?: number; pack?: string }) => {
        if (!user) {
            toast({ variant: 'destructive', title: 'Error', description: 'Debes iniciar sesión para comprar.' });
            return;
        }
        try {
            console.info('Addon purchase disabled during backend migration', { type, payload });
            toast({
                title: 'Función en mantenimiento',
                description: 'Las compras de add-ons están temporalmente deshabilitadas mientras migramos el backend.',
            });

            if (type === 'agent' && currentPlan === 'BASIC') {
                const oldTotal = extraAgents;
                const newTotal = oldTotal + (payload.quantity || 0);
                if (oldTotal < 2 && newTotal >= 2) {
                    localStorage.setItem('sconnect_internal_chat_unlocked', 'true');
                    toast({ title: "¡Compra exitosa y función desbloqueada!", description: `Has añadido ${payload.quantity} agente(s) extra y desbloqueado el Chat Interno.` });
                    return;
                }
            }

            toast({ title: 'Migración en progreso', description: 'No se realizó ningún cargo durante esta fase.' });

        } catch (error: any) {
            console.error("Addon Purchase Error:", error);
            toast({
                variant: 'destructive',
                title: 'Error en la compra',
                description: error.message || 'No se pudo completar la compra.',
            });
        }
    };
    
    const handleCancelAddon = async () => {
        if (!addonToCancel || !customerData) return;

        try {
            console.info('Addon cancellation disabled during backend migration', { addonId: addonToCancel.id });
            toast({
                title: 'Función en mantenimiento',
                description: 'La cancelación de add-ons está temporalmente deshabilitada mientras migramos el backend.',
            });
        } catch (error: any) {
            console.error("Addon Cancellation Error:", error);
            toast({ variant: 'destructive', title: 'Error de Cancelación', description: error.message || 'No se pudo cancelar el add-on.' });
        } finally {
            setAddonToCancel(null);
        }
    };
    
    const formatRemainingTime = (until: number) => {
        const diff = until - now;
        if (diff <= 0) return 'Expirado';
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        return `${hours}h ${minutes}m restantes`;
    };
    
    const handleToggleDemoMode = (is_on: boolean) => {
        setDemoMode(is_on);
        handleUpdateCustomer({ demoModeEnabled: is_on });
        toast({
            title: `Modo Demo ${is_on ? 'Activado' : 'Desactivado'}`,
            description: is_on ? 'Ahora verás datos de ejemplo en la aplicación.' : 'Volverás a ver tus datos reales (si tienes canales conectados).',
        });
    };

    const recommendedAvatars = PlaceHolderImages.filter(p => ['avatar-robot', 'avatar-fox', 'avatar-abstract', 'avatar-monster', 'avatar-pixel', 'avatar-landscape'].includes(p.id));
    const currentPlans = plans;
    const planDetails = currentPlans.find(p => p.name === currentPlan.toUpperCase());
    
    // This now reads directly from the customer document
    const activeAddons = customerData?.addonPurchases?.filter((addon: any) => addon.status === 'active') || [];
    const addonsCost = activeAddons.reduce((sum: number, addon: any) => sum + (addon.amountUSD || 0), 0);

    const basePrice = planDetails ? planDetails.price : 0;
    const totalCost = basePrice + addonsCost;

    if (customerLoading || agentsLoading) {
        return ( <div className="space-y-6"><Card><CardHeader><Skeleton className="h-7 w-48" /></CardHeader><CardContent><Skeleton className="h-10 w-full max-w-md" /></CardContent></Card><Card><CardHeader><Skeleton className="h-7 w-48" /></CardHeader><CardContent><Skeleton className="h-40 w-full" /></CardContent></Card></div>);
    }

    return (
        <div className="flex flex-col gap-6 h-full">
            <AlertDialog open={!!addonToCancel} onOpenChange={(isOpen) => !isOpen && setAddonToCancel(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Confirmar Cancelación y Reembolso</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogDescription>
                        Estás a punto de cancelar "{addonToCancel?.description}". Los recursos se eliminarán de tu cuenta y se procesará un reembolso. Esta acción no se puede deshacer.
                    </AlertDialogDescription>
                    <AlertDialogFooter>
                        <AlertDialogCancel>No, mantener</AlertDialogCancel>
                        <AlertDialogAction onClick={handleCancelAddon} className="bg-destructive hover:bg-destructive/90">
                            Sí, cancelar y reembolsar
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <AlertDialog open={downgradeAlertOpen} onOpenChange={setDowngradeAlertOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Confirmar Cambio de Plan</AlertDialogTitle>
                        <AlertDialogDescription>
                            Estás a punto de cambiar a un plan con un límite de agentes menor. Para continuar, los siguientes agentes serán <span className="font-bold text-destructive">desactivados</span> y perderán el acceso.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="my-4 max-h-48 overflow-y-auto rounded-md border p-4 space-y-2">
                        {agentsToDeactivate.map(agent => (
                            <div key={agent.id} className="text-sm font-medium">{agent.name} <span className="text-muted-foreground">({agent.email})</span></div>
                        ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                        No te preocupes, no se eliminarán. Si vuelves a mejorar tu plan en el futuro, podrás reactivarlos.
                    </p>
                    <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => setPlanToPurchase(null)}>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleConfirmDowngrade} className="bg-destructive hover:bg-destructive/90">
                            Entiendo, desactivar y cambiar
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
            <Dialog open={welcomeDialogOpen} onOpenChange={(isOpen) => { if (!isOpen) { setWelcomeDialogOpen(false); toast({ title: "¡Plan Actualizado!", description: `Has cambiado al Plan ${planChangeInfo?.plan.name.toUpperCase()}. La página se recargará.` }); setTimeout(() => window.location.reload(), 2000); }}}>
                 <DialogContent>
                    <DialogHeader className="items-center text-center">
                        <div className="p-4 bg-yellow-100 dark:bg-yellow-900/30 rounded-full mb-4 w-fit">
                            <Zap className="h-8 w-8 text-yellow-500" />
                        </div>
                        <DialogTitle className="text-2xl">¡Tu Plan Ha Mejorado!</DialogTitle>
                        <DialogDescription>
                           ¡Felicidades! Has desbloqueado nuevas funciones con tu plan {planChangeInfo?.plan.displayName}.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                        <h4 className="font-semibold text-center mb-4">Funciones Desbloqueadas:</h4>
                        <div className="space-y-3">
                        {unlockedFeatures.map((feature, i) => (
                            <div key={i} className="flex items-start gap-3 p-3 bg-muted rounded-lg">
                                <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                                <p className="text-sm">{feature}</p>
                            </div>
                        ))}
                        </div>
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                           <Button className="w-full">¡Genial!</Button>
                        </DialogClose>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight">Ajustes</h1>
                <p className="text-muted-foreground">Gestiona la configuración, facturación e integraciones de tu cuenta.</p>
            </div>

            <Tabs defaultValue="general" className="flex-1 flex flex-col">
                <TabsList className="w-full justify-start rounded-none bg-transparent border-b p-0 gap-4">
                    <TabsTrigger value="general">General</TabsTrigger>
                    {role !== 'developer_demo' && <TabsTrigger value="billing">Facturación</TabsTrigger>}
                    <TabsTrigger value="notifications">Notificaciones</TabsTrigger>
                    <TabsTrigger value="integrations">Integraciones</TabsTrigger>
                </TabsList>
                
                <TabsContent value="general" className="mt-6 flex-1">
                    <div className="space-y-6">
                        <Card><CardHeader><CardTitle>Nombre de empresa</CardTitle><CardDescription>Se muestra en la barra lateral de la aplicación.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4 max-w-md"><div className="space-y-2"><Label htmlFor="companyName">Nombre de la Empresa</Label><Input id="companyName" type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Ej: Mi Empresa S.A."/></div><Button onClick={saveCompany} className="w-fit">Guardar Cambios</Button></CardContent></Card>
                        <Card>
                            <CardHeader>
                                <CardTitle>Modo de Demostración</CardTitle>
                                <CardDescription>Activa esta opción para poblar la aplicación con datos de ejemplo. Ideal para explorar funciones sin conectar tus cuentas reales.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-center space-x-2">
                                    <Switch id="demo-mode" checked={demoMode} onCheckedChange={handleToggleDemoMode} />
                                    <Label htmlFor="demo-mode" className="font-semibold">{demoMode ? 'Modo Demo Activado' : 'Modo Demo Desactivado'}</Label>
                                </div>
                            </CardContent>
                        </Card>
                        <Card><CardHeader><CardTitle>Foto de Perfil</CardTitle><CardDescription>Sube una nueva imagen o elige uno de nuestros avatares recomendados.</CardDescription></CardHeader><CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start"><div className="md:col-span-1 flex flex-col items-center text-center gap-4"><Avatar className="h-32 w-32 border-4 border-muted shadow-md"><AvatarImage src={PlaceHolderImages.find(p => p.id === avatarId)?.imageUrl} /><AvatarFallback className="text-4xl">{companyName.charAt(0)}</AvatarFallback></Avatar><Button variant="outline"><Upload className="mr-2 h-4 w-4" />Subir foto</Button><p className="text-xs text-muted-foreground">La subida de archivos es simulada.</p></div><div className="md:col-span-2"><Label className="font-semibold">Elige un avatar recomendado</Label><div className="grid grid-cols-4 sm:grid-cols-5 gap-4 mt-2 border p-4 rounded-lg bg-muted/50">{recommendedAvatars.map(avatar => (<button key={avatar.id} onClick={() => setAvatarId(avatar.id)} className={cn("rounded-full ring-offset-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-transform hover:scale-110", avatarId === avatar.id && "ring-2 ring-primary")}><Avatar className="h-16 w-16 border"><AvatarImage src={avatar.imageUrl} alt={avatar.description} /><AvatarFallback>{avatar.description.charAt(0)}</AvatarFallback></Avatar></button>)) }</div><Button onClick={saveProfilePicture} className="mt-4">Guardar Foto de Perfil</Button></div></CardContent></Card>
                        <Card><CardHeader><CardTitle>Apariencia del Chat</CardTitle><CardDescription>Personaliza los colores del chat en el Inbox para tu comodidad.</CardDescription></CardHeader><CardContent className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6"><div className="space-y-4"><ColorInput label="Fondo del Chat" value={chatColors.background} onChange={e => setChatColors(prev => ({ ...prev, background: e.target.value }))} /><ColorInput label="Fondo Cliente" value={chatColors.clientBg} onChange={e => setChatColors(prev => ({ ...prev, clientBg: e.target.value }))} /><ColorInput label="Texto Cliente" value={chatColors.clientFg} onChange={e => setChatColors(prev => ({ ...prev, clientFg: e.target.value }))} /><ColorInput label="Fondo Agente" value={chatColors.agentBg} onChange={e => setChatColors(prev => ({ ...prev, agentBg: e.target.value }))} /><ColorInput label="Texto Agente" value={chatColors.agentFg} onChange={e => setChatColors(prev => ({ ...prev, agentFg: e.target.value }))} /></div><div className="space-y-2"><Label>Previsualización</Label><div className="rounded-lg border p-4 h-full" style={{ backgroundColor: chatColors.background }}><div className="space-y-3"><div className="flex justify-start"><div className="rounded-lg rounded-bl-none p-3 max-w-[80%]" style={{ backgroundColor: chatColors.clientBg, color: chatColors.clientFg }}><p className="text-sm">Hola, este es un mensaje del cliente.</p></div></div><div className="flex justify-end"><div className="rounded-lg rounded-br-none p-3 max-w-[80%]" style={{ backgroundColor: chatColors.agentBg, color: chatColors.agentFg }}><p className="text-sm">Y esta es la respuesta del agente.</p></div></div></div></div></div><div className="md:col-span-2"><Button onClick={saveChatColors} className="w-fit">Guardar Colores</Button></div></CardContent></Card>
                    </div>
                </TabsContent>

                {role !== 'developer_demo' && (
                <TabsContent value="billing" className="mt-6 flex-1">
                    <div className="space-y-8">
                        <Card>
                            <CardHeader>
                                <CardTitle>Resumen de tu Suscripción</CardTitle>
                                <CardDescription>Este es un resumen de tu plan y costos mensuales.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    <div className="flex justify-between font-medium">
                                        <span>Plan {planDetails?.displayName}</span>
                                        {isTrial ? (
                                            <Badge variant="secondary" className="border-green-500 bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300">Prueba Gratuita - 7 días</Badge>
                                        ) : (
                                            <span>${basePrice.toFixed(2)}</span>
                                        )}
                                    </div>
                                    {!isTrial && billingAddons.map(addon => (
                                        <div key={addon.id} className="flex justify-between pl-4 text-sm text-muted-foreground">
                                            <span>{addon.description}</span>
                                            <span>${addon.amountUSD.toFixed(2)}</span>
                                        </div>
                                    ))}
                                </div>
                                <Separator className="my-4" />
                                <div className="flex justify-between font-bold text-lg">
                                    <span>Total Mensual Estimado</span>
                                    <span>{isTrial ? '$0.00' : `$${totalCost.toFixed(2)}`}</span>
                                </div>
                            </CardContent>
                            <CardFooter className="flex justify-between items-center bg-muted/50 p-4 rounded-b-lg">
                                <p className="text-xs text-muted-foreground">{isTrial ? 'Tu prueba termina el 8 de Agosto, 2024.' : 'Tu plan se renueva el 1 de Agosto, 2024.'}</p>
                            </CardFooter>
                        </Card>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                             <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle>Método de Pago</CardTitle><CreditCard className="h-5 w-5 text-muted-foreground" /></CardHeader><CardContent><div className="text-sm font-semibold">{paymentMethod.cardType} terminada en {paymentMethod.last4}</div><div className="text-xs text-muted-foreground">Expira {paymentMethod.expiry}</div></CardContent><CardFooter><Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}><DialogTrigger asChild><Button variant="outline">Actualizar Método</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>Actualizar Método de Pago</DialogTitle><DialogDescription>Ingresa los datos de tu nueva tarjeta.</DialogDescription></DialogHeader><form onSubmit={handleSavePayment}><div className="grid gap-4 py-4"><div className="grid grid-cols-4 items-center gap-4"><Label htmlFor="cardNumber" className="text-right">Número</Label><Input id="cardNumber" name="cardNumber" placeholder="**** **** **** ****" className="col-span-3" required minLength={16} maxLength={16} /></div><div className="grid grid-cols-4 items-center gap-4"><Label htmlFor="expiry" className="text-right">Expira</Label><Input id="expiry" name="expiry" placeholder="MM/AA" className="col-span-3" required pattern="\\d{2}/\\d{2}" /></div><div className="grid grid-cols-4 items-center gap-4"><Label htmlFor="cvc" className="text-right">CVC</Label><Input id="cvc" name="cvc" placeholder="123" className="col-span-3" required minLength={3} maxLength={4} /></div></div><DialogFooter><DialogClose asChild><Button type="button" variant="outline">Cancelar</Button></DialogClose><Button type="submit">Guardar Tarjeta</Button></DialogFooter></form></DialogContent></Dialog></CardFooter></Card>
                             <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle>Dirección de Facturación</CardTitle><MapPin className="h-5 w-5 text-muted-foreground" /></CardHeader><CardContent><div className="text-sm font-semibold">{billingAddress.name}</div><address className="text-xs text-muted-foreground not-italic">{billingAddress.addressLine1}<br />{billingAddress.city}, {billingAddress.state} {billingAddress.zip}<br />{billingAddress.country}</address></CardContent><CardFooter><Dialog open={addressDialogOpen} onOpenChange={setAddressDialogOpen}><DialogTrigger asChild><Button variant="outline">Editar Dirección</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>Editar Dirección de Facturación</DialogTitle></DialogHeader><form onSubmit={handleSaveAddress}><div className="grid gap-4 py-4"><div className="space-y-2"><Label htmlFor="addressLine1">Dirección</Label><Input id="addressLine1" name="addressLine1" defaultValue={billingAddress.addressLine1} required /></div><div className="grid grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="city">Ciudad</Label><Input id="city" name="city" defaultValue={billingAddress.city} required /></div><div className="space-y-2"><Label htmlFor="state">Estado/Provincia</Label><Input id="state" name="state" defaultValue={billingAddress.state} required /></div></div><div className="grid grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="zip">Código Postal</Label><Input id="zip" name="zip" defaultValue={billingAddress.zip} required /></div><div className="space-y-2"><Label htmlFor="country">País</Label><Input id="country" name="country" defaultValue={billingAddress.country} required /></div></div></div><DialogFooter><DialogClose asChild><Button type="button" variant="outline">Cancelar</Button></DialogClose><Button type="submit">Guardar Dirección</Button></DialogFooter></form></DialogContent></Dialog></CardFooter></Card>
                        </div>
                        <Card><CardHeader><CardTitle>Add-ons de este Ciclo</CardTitle><CardDescription>Compras adicionales realizadas en el ciclo de facturación actual. Puedes cancelarlas dentro de las 24 horas si no se han utilizado.</CardDescription></CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>Descripción</TableHead><TableHead>Fecha</TableHead><TableHead>Estado</TableHead><TableHead className="text-right w-[240px]">Acciones</TableHead></TableRow></TableHeader><TableBody>{billingAddons.length > 0 ? (billingAddons.map((addon) => { 
                            const isWithinWindow = now < addon.refundableUntil && addon.status === 'active';
                            
                            return ( <TableRow key={addon.id}><TableCell className="font-medium">{addon.description}</TableCell><TableCell>{new Date(addon.purchaseDate).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}</TableCell><TableCell><Badge variant={addon.status === 'refunded' ? 'destructive' : 'secondary'} className="capitalize">{addon.status}</Badge></TableCell>
                            <TableCell className="text-right">
                                {isWithinWindow ? (
                                    <div className="flex items-center justify-end gap-2">
                                        <p className="text-xs text-muted-foreground">{formatRemainingTime(addon.refundableUntil)}</p>
                                        <Button variant="outline" size="sm" onClick={() => setAddonToCancel(addon)}>Cancelar</Button>
                                    </div>
                                ) : (
                                    <p className="text-xs text-muted-foreground text-right">
                                        {addon.status === 'refunded' ? 'Reembolsado' : 'Periodo de reembolso expirado.'}
                                    </p>
                                )}
                            </TableCell>
                            </TableRow>); })) : (<TableRow><TableCell colSpan={4} className="text-center h-24 text-muted-foreground">No hay add-ons este mes.</TableCell></TableRow>)}</TableBody></Table></CardContent></Card>
                        <Card><CardHeader><CardTitle>Historial de Facturación</CardTitle><CardDescription>Revisa y descarga tus facturas anteriores.</CardDescription></CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>Factura</TableHead><TableHead>Fecha</TableHead><TableHead>Estado</TableHead><TableHead className="text-right">Monto</TableHead><TableHead className="w-[100px]"></TableHead></TableRow></TableHeader><TableBody>{billingHistory.map((invoice) => (<TableRow key={invoice.id}><TableCell className="font-medium">{invoice.id}</TableCell><TableCell>{invoice.date}</TableCell><TableCell><Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300">Pagado</Badge></TableCell><TableCell className="text-right">{invoice.amount}</TableCell><TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => toast({description: `Descargando ${invoice.id}.pdf`})}><Download className="h-4 w-4 mr-2"/>Descargar</Button></TableCell></TableRow>))}</TableBody></Table></CardContent></Card>

                        <div>
                            <div className="text-center mb-6"><h2 className="text-2xl font-bold tracking-tight">Cambiar de Plan</h2><p className="text-muted-foreground mt-2 max-w-2xl mx-auto">¿Necesitas más poder? Actualiza tu plan en cualquier momento.</p></div>
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">{currentPlans.map((plan, index) => (<PlanCard key={index} plan={plan} isHighlighted={plan.isHighlighted} onSelectPlan={handleInitiatePlanSelection} currentPlan={currentPlan} />))}</div>
                            <div className="mt-8 text-center">
                                <p className="text-sm text-muted-foreground">
                                    <strong>Nota:</strong> Los paneles de supervisor en todos los planes están equipados para que también puedas responder mensajes, asegurando una gestión completa.
                                </p>
                            </div>
                            <Dialog open={!!planToPurchase} onOpenChange={(isOpen) => !isOpen && setPlanToPurchase(null)}><DialogContent><DialogHeader><DialogTitle>Confirmar: {planToPurchase?.displayName}</DialogTitle><DialogDescription>Elige tu ciclo de facturación. ¡Ahorra con el plan anual!</DialogDescription></DialogHeader><div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6"><Card className="p-6 flex flex-col items-center justify-center text-center hover:bg-accent transition-colors"><h4 className="text-lg font-semibold mb-2">Mensual</h4><p className="text-3xl font-bold">{planToPurchase?.priceString}</p><Button className="w-full mt-4" onClick={handleConfirmPlanChange}>Pagar Mensual</Button></Card><Card className="p-6 flex flex-col items-center justify-center text-center border-2 border-primary bg-accent/50 hover:bg-accent transition-colors"><h4 className="text-lg font-semibold mb-2">Anual</h4><p className="text-3xl font-bold">{planToPurchase?.annual.price}</p><p className="text-sm font-bold text-primary">{planToPurchase?.annual.saving}</p><Button className="w-full mt-4" onClick={handleConfirmPlanChange}>Pagar Anual</Button></Card></div><DialogFooter><DialogClose asChild><Button variant="outline">Cancelar</Button></DialogClose></DialogFooter></DialogContent></Dialog>
                            <div className="mt-8"><Card className="max-w-lg mx-auto"><CardHeader><CardTitle className="text-center text-2xl">Packs Adicionales</CardTitle><CardDescription className="text-center">Añade más capacidad a cualquiera de tus planes cuando lo necesites.</CardDescription></CardHeader><CardContent className="space-y-4">
                                <Dialog>
                                    <DialogTrigger asChild>
                                        <div className="flex justify-between items-center p-4 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted transition-colors">
                                            <div>
                                                <p className="font-semibold">Agente Extra</p>
                                                <p className="text-sm text-muted-foreground">Añade otro miembro a tu equipo.</p>
                                            </div>
                                            <p className="text-lg font-bold">${(20).toFixed(2)}<span className="text-sm font-normal text-muted-foreground">/mes</span></p>
                                        </div>
                                    </DialogTrigger>
                                    <DialogContent className="sm:max-w-[425px]">
                                        <DialogHeader>
                                            <DialogTitle>Comprar Agentes Extra</DialogTitle>
                                            <DialogDescription>Cada agente extra tiene un costo mensual. Selecciona cuántos agentes deseas añadir.</DialogDescription>
                                        </DialogHeader>
                                        <div className="flex items-center justify-center gap-6 my-6">
                                            <Button variant="outline" size="icon" className="h-12 w-12" onClick={() => setAgentPurchaseCount(p => Math.max(1, p - 1))}><Minus className="h-6 w-6" /></Button>
                                            <div className="flex flex-col items-center text-center">
                                                <span className="text-6xl font-bold w-24">{agentPurchaseCount}</span>
                                                <span className="text-sm text-muted-foreground -mt-1">{agentPurchaseCount > 1 ? 'Agentes' : 'Agente'}</span>
                                            </div>
                                            <Button variant="outline" size="icon" className="h-12 w-12" onClick={() => setAgentPurchaseCount(p => p + 1)}><Plus className="h-6 w-6" /></Button>
                                        </div>
                                        <Separator />
                                        <div className="flex justify-between items-center mt-4">
                                            <span className="font-semibold text-lg">Total</span>
                                            <span className="text-3xl font-bold">${(agentPurchaseCount * 20).toFixed(2)}<span className="text-base font-normal text-muted-foreground">/mes</span></span>
                                        </div>
                                        <p className="text-xs text-muted-foreground text-center -mt-2">
                                            Este es un cargo único para el ciclo de facturación actual y no se renueva automáticamente.
                                        </p>
                                        <p className="text-xs text-muted-foreground text-center mt-4 px-4">Puedes solicitar un reembolso completo dentro de las 24 horas, siempre y cuando las licencias de agente no hayan sido utilizadas.</p>
                                        <DialogFooter className="mt-4">
                                            <DialogClose asChild><Button variant="outline">Cancelar</Button></DialogClose>
                                            <DialogClose asChild><Button onClick={() => handleAddonPurchase('agent', { quantity: agentPurchaseCount })}>Confirmar Compra</Button></DialogClose>
                                        </DialogFooter>
                                    </DialogContent>
                                </Dialog>
                                <Dialog open={creditPurchaseDialogOpen} onOpenChange={setCreditPurchaseDialogOpen}>
                                    <DialogTrigger asChild>
                                        <div className="flex justify-between items-center p-4 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted transition-colors">
                                            <div><p className="font-semibold">Comprar Créditos</p><p className="text-sm text-muted-foreground">Para meses de alto volumen.</p></div>
                                            <p className="text-lg font-bold">Ver Paquetes</p>
                                        </div>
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
                                            <Button onClick={() => handleAddonPurchase('credits', { pack: selectedCreditPack })}>Comprar ahora</Button>
                                        </DialogFooter>
                                    </DialogContent>
                                </Dialog>
                                <Dialog open={waBoostDialogOpen} onOpenChange={setWaBoostDialogOpen}>
                                    <DialogTrigger asChild>
                                        <div className="flex justify-between items-center p-4 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted transition-colors">
                                            <div><p className="font-semibold">WhatsApp Boost</p><p className="text-sm text-muted-foreground">Aumenta tu límite mensual de WhatsApp.</p></div>
                                            <p className="text-lg font-bold">Ver Paquetes</p>
                                        </div>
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
                                            <Button onClick={() => handleAddonPurchase('wa_boost', { pack: selectedWaBoost })}>Comprar Boost</Button>
                                        </DialogFooter>
                                    </DialogContent>
                                </Dialog>
                            </CardContent>
                        </Card>
                        </div>
                        </div>
                    </div>
                </TabsContent>
                )}

                <TabsContent value="notifications" className="mt-6 flex-1">
                    <Card><CardHeader><CardTitle>Sonido de Notificación</CardTitle><CardDescription>Elige el sonido que se reproducirá para nuevas notificaciones.</CardDescription></CardHeader><CardContent className="space-y-4 max-w-md"><div className="space-y-2"><Label htmlFor="notification-sound">Sonido</Label><Select value={notificationSound} onValueChange={handleSoundChange}><SelectTrigger id="notification-sound"><SelectValue placeholder="Selecciona un sonido" /></SelectTrigger><SelectContent>{soundOptions.map(option => (<SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>))}</SelectContent></Select></div><Button onClick={saveNotificationSound} className="w-fit">Guardar Sonido</Button></CardContent></Card>
                </TabsContent>
                
                <TabsContent value="integrations" className="mt-6 flex-1">
                     <div className="space-y-6">
                        <ApiIntegrationGuide />
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                           {integrationsList.map((integration) => {
                                const isConnected = connectedIntegrations[integration.id];
                                return (
                                    <Card key={integration.id} className={cn("flex flex-col", isConnected && "bg-accent/50 border-primary/20")}>
                                        <CardHeader className="flex-row items-start gap-4 space-y-0">
                                            <div className={cn("p-3 rounded-lg border", isConnected ? "bg-primary/10 border-primary/20 text-primary" : "bg-muted")}>
                                                <integration.icon className="h-6 w-6" />
                                            </div>
                                            <div>
                                                <CardTitle>{integration.name}</CardTitle>
                                                <Badge variant={isConnected ? 'default' : 'outline'} className={cn("mt-1", isConnected && "bg-green-600 hover:bg-green-700", integration.comingSoon && "bg-yellow-500 text-yellow-900 border-yellow-600")}>
                                                    {integration.comingSoon ? 'Próximamente' : (isConnected ? 'Conectado' : 'Desconectado')}
                                                </Badge>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="flex-grow">
                                            <p className="text-sm text-muted-foreground">{integration.description}</p>
                                        </CardContent>
                                        <CardContent>
                                            {isConnected ? (
                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <Button className="w-full" variant="destructive">Desconectar</Button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent>
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle>¿Desconectar {integration.name}?</AlertDialogTitle>
                                                            <AlertDialogDescription>
                                                                Ya no podrás recibir mensajes de este canal en tu inbox. Podrás volver a conectarlo en cualquier momento.
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                            <AlertDialogAction onClick={() => handleToggleConnection(integration.id)}>
                                                                Sí, desconectar
                                                            </AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            ) : (
                                                <Dialog>
                                                    <DialogTrigger asChild>
                                                        <Button className="w-full" disabled={integration.comingSoon}>Conectar</Button>
                                                    </DialogTrigger>
                                                    <DialogContent>
                                                        <DialogHeader>
                                                            <DialogTitle>Conectar con {integration.name}</DialogTitle>
                                                            <DialogDescription>
                                                                Estás a punto de conectar tu cuenta. Serás redirigido para autorizar la conexión. (Simulación)
                                                            </DialogDescription>
                                                        </DialogHeader>
                                                        <div className="py-4 text-center">
                                                            <p className="text-sm text-muted-foreground">En una aplicación real, se abriría una ventana de {integration.name} para que inicies sesión y concedas permisos.</p>
                                                        </div>
                                                        <DialogFooter>
                                                            <DialogClose asChild><Button variant="outline">Cancelar</Button></DialogClose>
                                                            <DialogClose asChild>
                                                                <Button onClick={() => handleToggleConnection(integration.id)}>
                                                                    Continuar y Conectar
                                                                </Button>
                                                            </DialogClose>
                                                        </DialogFooter>
                                                    </DialogContent>
                                                </Dialog>
                                            )}
                                        </CardContent>
                                    </Card>
                                );
                            })}
                             <Card className="flex flex-col border-dashed"><CardHeader><div className="p-3 rounded-lg border bg-muted w-fit"><Settings className="h-6 w-6" /></div><CardTitle>API y Webhooks</CardTitle><CardDescription>Para integraciones personalizadas</CardDescription></CardHeader><CardContent className="flex-grow"><p className="text-sm text-muted-foreground">Utiliza nuestra API para conectar tus propias aplicaciones o sistemas y automatizar flujos de trabajo con webhooks.</p></CardContent><CardContent><Button className="w-full" variant="outline" disabled>Ver Documentación</Button></CardContent></Card>
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}
