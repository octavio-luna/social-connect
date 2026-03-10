"use client";

import { useState, useRef, useEffect } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuCheckboxItem, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent, DropdownMenuPortal } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { Conversation, Message, Status, Agent, CannedResponse } from "@/lib/types";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import { Paperclip, Smile, MoreVertical, Tag, Check, Lock, Quote, Zap, Users, FileText, Clock, Archive, Trash2, Send, ChevronDown, UserCircle, X, Star, CheckCheck, AlertTriangle, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Label } from "../ui/label";
import { useUser, useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';


interface ConversationViewProps {
  conversation: Conversation | null;
  onUpdateConversation?: (updatedConv: Conversation) => void;
  onDeleteConversation: (conversationId: string) => void;
  isMonitoring?: boolean;
  agents: Agent[];
  collectionName?: ('conversations' | 'demo_conversations') | null;
}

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

const availableTags = Object.keys(tagColors);
const statusOptions: Status[] = ['open', 'pending', 'closed'];
const emojis = ['😀', '😂', '👍', '❤️', '🎉', '🤔', '🙏', '🔥'];

const pastConversations = [
    { id: 'pc-1', title: 'Sobre el pedido #54321', date: 'Hace 2 semanas', channel: 'Email'},
    { id: 'pc-2', title: 'Duda sobre facturación', date: 'Hace 1 mes', channel: 'WhatsApp'},
    { id: 'pc-3', title: 'Problema técnico con la cuenta', date: 'Hace 3 meses', channel: 'Facebook'},
]

const agentLeaderboard = [
    { name: 'Ana', csat: 4.9, avgResponse: '2m 10s' },
    { name: 'Luis', csat: 4.7, avgResponse: '3m 05s' },
    { name: 'María', csat: 4.8, avgResponse: '1m 55s' },
    { name: 'Admin', csat: 4.8, avgResponse: '2m 30s' },
];


export function ConversationView({ conversation, onUpdateConversation, onDeleteConversation, isMonitoring, agents, collectionName = 'conversations' }: ConversationViewProps) {
  const [replyText, setReplyText] = useState("");
  const [noteText, setNoteText] = useState("");
  const [customerNote, setCustomerNote] = useState('');
  const [quickRepliesOpen, setQuickRepliesOpen] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [userName, setUserName] = useState<string>('');
  const { toast } = useToast();
  
  const [selectedAction, setSelectedAction] = useState<'pending' | 'assign' | 'close' | null>(null);
  const [agentToAssign, setAgentToAssign] = useState<string>('');

  const [agentCsat, setAgentCsat] = useState(0);
  const [timeInInbox, setTimeInInbox] = useState('00:00:00');
  const [isCustomerTyping, setIsCustomerTyping] = useState(false);
  const [slaTarget, setSlaTarget] = useState(5);
  const [slaStatus, setSlaStatus] = useState<'ok' | 'at_risk' | 'breached'>('ok');


  const { user } = useUser();
  const firestore = useFirestore();

  const cannedResponsesCollectionRef = useMemoFirebase(() => {
    if (!user || !user.uid) return null;
    return collection(firestore, 'customers', user.uid, 'agents', user.uid, 'cannedResponses');
  }, [user, firestore]);

  const { data: cannedResponses, isLoading: isLoadingCannedResponses } = useCollection<CannedResponse>(cannedResponsesCollectionRef);

  const messages = conversation?.messages || [];
  const messagesLoading = false;


  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

   useEffect(() => {
    const savedTime = localStorage.getItem('sc_target_response_time');
    if (savedTime) {
        const timeNum = parseInt(savedTime, 10);
        if(!isNaN(timeNum)) {
            setSlaTarget(timeNum);
        }
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isCustomerTyping]);
  
  useEffect(() => {
    if (!conversation?.createdAt || conversation.status !== 'open') {
        setTimeInInbox('00:00:00');
        setSlaStatus('ok');
        return;
    }

    const timer = setInterval(() => {
        const createdAtDate = conversation.createdAt?.toDate ? conversation.createdAt.toDate() : new Date(conversation.createdAt);
        const elapsed = Date.now() - createdAtDate.getTime();

        if (elapsed < 0) {
            setTimeInInbox('00:00:00');
            return;
        }
        const hours = Math.floor(elapsed / (1000 * 60 * 60)).toString().padStart(2, '0');
        const minutes = Math.floor((elapsed % (1000 * 60 * 60)) / (1000 * 60)).toString().padStart(2, '0');
        const seconds = Math.floor((elapsed % (1000 * 60)) / 1000).toString().padStart(2, '0');
        setTimeInInbox(`${hours}:${minutes}:${seconds}`);
        
        const elapsedMinutes = elapsed / (1000 * 60);
        if (slaTarget > 0) {
            if (elapsedMinutes > slaTarget) {
                setSlaStatus('breached');
            } else if (elapsedMinutes > slaTarget * 0.75) {
                setSlaStatus('at_risk');
            } else {
                setSlaStatus('ok');
            }
        }

    }, 1000);

    return () => clearInterval(timer);
  }, [conversation, slaTarget]);

  useEffect(() => {
    const localUserName = localStorage.getItem('sconnect_user_name') || 'Admin';
    setUserName(localUserName);
    const agentLeaderboardData = agentLeaderboard.find(p => p.name.toLowerCase() === localUserName.toLowerCase());
    setAgentCsat(agentLeaderboardData ? agentLeaderboardData.csat : 0);
  }, [])
  
   useEffect(() => {
    setSelectedAction(null);
    setAgentToAssign('');

    if (conversation) {
        const savedNote = localStorage.getItem(`sconnect_customer_note_${conversation.customerName}`);
        setCustomerNote(savedNote || '');

        const typingTimer = setTimeout(() => {
            setIsCustomerTyping(true);
            const stopTypingTimer = setTimeout(() => setIsCustomerTyping(false), 4000);
            return () => clearTimeout(stopTypingTimer);
        }, 3000);

        return () => clearTimeout(typingTimer);
    }
  }, [conversation]);

  const updateConversation = (data: Partial<Conversation>) => {
    if (!conversation) return;
    onUpdateConversation?.({ ...conversation, ...data });
  }

  const handleApplyAction = () => {
    if (!conversation || !selectedAction) return;

    if (selectedAction === 'pending') {
        updateConversation({ status: 'pending' });
        toast({ title: 'Estado Actualizado (demo)', description: 'La conversación se ha marcado como "Esperando respuesta".'});
    } else if (selectedAction === 'assign') {
        if (!agentToAssign) return toast({ variant: 'destructive', title: 'Error', description: 'Por favor, selecciona un agente.' });
        if (!noteText.trim()) return toast({ variant: 'destructive', title: 'Acción Requerida', description: 'Por favor, añade una nota interna antes de asignar.' });
        
        handleAddNote(noteText, () => {
            updateConversation({ agentName: agentToAssign.toUpperCase() });
            toast({ title: 'Conversación Asignada (demo)', description: `Asignada a ${agentToAssign}.`});
        });
        setNoteText('');
    } else if (selectedAction === 'close') {
        if (!noteText.trim()) return toast({ variant: 'destructive', title: 'Acción Requerida', description: 'Añade una nota interna para cerrar.' });
        
        handleAddNote(noteText, () => {
             updateConversation({ status: 'closed' });
             toast({ title: 'Conversación Cerrada (demo)' });
        });
        setNoteText('');
    }
    setSelectedAction(null);
  };


  const handleSendMessage = async (text: string) => {
    if (!text.trim() || !conversation || !onUpdateConversation) return;

    const newMessage: Message = {
        id: `msg-${Date.now()}`,
        content: text,
        sender: userName,
        timestamp: new Date(),
        type: 'message',
        status: 'sent',
    };

    const updatedConvo: Conversation = {
        ...conversation,
        messages: [...(conversation.messages || []), newMessage],
        lastMessage: text,
        timestamp: 'Ahora'
    };
    
    onUpdateConversation(updatedConvo);
    setReplyText('');

    toast({
        title: 'Mensaje Enviado (Demo)',
    });
  };

  const handleAddNote = (text?: string, cb?: () => void) => {
    const noteContent = text || noteText;
    if (!noteContent.trim() || !conversation || !onUpdateConversation) return;

    const newNote: Message = {
        id: `note-${Date.now()}`,
        content: noteContent,
        sender: userName,
        timestamp: new Date(),
        type: 'internal',
    };
    const updatedConvo: Conversation = {
        ...conversation,
        messages: [...(conversation.messages || []), newNote],
    };
    onUpdateConversation(updatedConvo);
    if (!text) {
        setNoteText('');
        toast({ title: 'Nota añadida (demo)' });
    }
    if (cb) cb();
  };

  const handleSaveCustomerNote = () => {
    if (!conversation) return;
    localStorage.setItem(`sconnect_customer_note_${conversation.customerName}`, customerNote);
    toast({ title: 'Nota Guardada', description: 'La nota permanente del cliente ha sido guardada.' });
  }
  
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleSendMessage(`📎 Archivo adjuntado: ${file.name}`);
    }
    if(fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };

  const handleTagToggle = (tag: string) => {
    if (!conversation) return;
    const newTags = conversation.tags.some(t => t.toLowerCase() === tag.toLowerCase())
        ? conversation.tags.filter(t => t.toLowerCase() !== tag.toLowerCase())
        : [...conversation.tags, tag];
    updateConversation({ tags: newTags });
  };
    
  const handleArchive = () => updateConversation({ status: 'closed' });

  const handleDelete = () => {
    if (!conversation) return;
    onDeleteConversation(conversation.id);
  };

  if (!conversation) {
    return (
      <div className="flex h-full items-center justify-center p-6 bg-chat-background">
        <div className="text-center flex flex-col items-center gap-6">
          <div className="p-4 bg-muted rounded-full border-4 border-dashed border-border">
             <Quote className="h-8 w-8 text-muted-foreground" />
          </div>
          <div className="space-y-1">
            <h3 className="text-2xl font-bold tracking-tight">Bandeja Unificada</h3>
            <p className="text-muted-foreground">Selecciona un chat para empezar a trabajar.</p>
          </div>
        </div>
      </div>
    );
  }
  
  const customerAvatar = PlaceHolderImages.find(p => p.id === conversation.customerAvatarId);
  const agentAvatar = PlaceHolderImages.find(p => p.id === 'user-avatar');
  
  const actionLabel = () => {
      if (!selectedAction) return "Acciones";
      switch(selectedAction) {
          case 'pending': return 'Esperando Respuesta';
          case 'assign': return 'Asignar';
          case 'close': return 'Cerrar';
          default: return 'Acciones';
      }
  }

  return (
    <div className="flex flex-col h-full">
      <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
      <div className="flex items-center gap-4 p-4 border-b">
        {customerAvatar && (
            <Avatar className="h-10 w-10 border">
              <AvatarImage src={customerAvatar.imageUrl} alt={conversation.customerName} />
              <AvatarFallback>{conversation.customerName.charAt(0)}</AvatarFallback>
            </Avatar>
        )}
        <div className="flex-1">
          <div className="font-semibold flex items-center">
            {conversation.customerName}
            {isMonitoring && ( <Badge variant="destructive" className="ml-3 animate-pulse-badge text-xs">Monitoreo</Badge> )}
            {conversation.isDemo && ( <Badge variant="secondary" className="ml-3 text-xs">DEMO</Badge> )}
          </div>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
              {conversation.tags.map(tag => (
                  <Badge key={tag} variant="outline" className={cn("text-xs capitalize py-1 px-2 group relative", tagColors[tag.toLowerCase()])}>
                      {tag}
                      <button onClick={() => handleTagToggle(tag)} className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full border-2 border-background bg-muted-foreground text-background flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-destructive" aria-label={`Eliminar etiqueta ${tag}`}>
                          <X className="h-2.5 w-2.5" />
                      </button>
                  </Badge>
              ))}
          </div>
        </div>
        <fieldset disabled={isMonitoring} className="flex items-center gap-2 border-0 p-0 ml-auto">
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="w-44 justify-between"><span className="capitalize">{actionLabel()}</span><ChevronDown className="h-4 w-4 opacity-50" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-44"><DropdownMenuLabel>Acción Rápida</DropdownMenuLabel><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => { setSelectedAction('pending'); setAgentToAssign(''); }}>Esperando respuesta</DropdownMenuItem><DropdownMenuItem onSelect={() => setSelectedAction('assign')}>Asignar</DropdownMenuItem><DropdownMenuItem onSelect={() => { setSelectedAction('close'); setAgentToAssign(''); }}>Cerrar</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
            {selectedAction === 'assign' && (
                <Select onValueChange={setAgentToAssign} value={agentToAssign}><SelectTrigger className="w-[150px]"><SelectValue placeholder="Asignar a..." /></SelectTrigger><SelectContent><DropdownMenuLabel>Agentes</DropdownMenuLabel>{agents.map(agent => (<SelectItem key={agent.id} value={agent.name}>{agent.name}</SelectItem>))}</SelectContent></Select>
            )}
            <Button size="sm" onClick={handleApplyAction} disabled={!selectedAction}>Aplicar</Button>
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><Tag className="h-4 w-4" /><span className="sr-only">Etiquetas</span></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuLabel>Asignar etiquetas</DropdownMenuLabel><DropdownMenuSeparator />{availableTags.map(tag => (<DropdownMenuCheckboxItem key={tag} className="capitalize" checked={conversation.tags.map(t => t.toLowerCase()).includes(tag)} onCheckedChange={() => handleTagToggle(tag)}>{tag}</DropdownMenuCheckboxItem>))}</DropdownMenuContent></DropdownMenu>
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4" /><span className="sr-only">Más acciones</span></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => toast({ title: 'Función no disponible', description: 'La creación de tickets se implementará próximamente.'})}><FileText className="mr-2 h-4 w-4" /><span>Crear Ticket</span></DropdownMenuItem><DropdownMenuItem onClick={() => toast({ title: 'Conversación Pospuesta', description: 'La conversación se volverá a abrir en el momento programado.'})}><Clock className="mr-2 h-4 w-4" /><span>Pospener (Snooze)</span></DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onClick={handleArchive}><Archive className="mr-2 h-4 w-4" /><span>Archivar</span></DropdownMenuItem><DropdownMenuItem className="text-destructive focus:bg-destructive/10 focus:text-destructive" onClick={handleDelete}><Trash2 className="mr-2 h-4 w-4" /><span>Eliminar</span></DropdownMenuItem></DropdownMenuContent></DropdownMenu>
        </fieldset>
      </div>
      
      <ScrollArea className="flex-1 bg-chat-background">
        <div className="p-4">
            <div className="space-y-6">
            {messages && messages.map((message: Message) => {
                const timestamp = message.timestamp?.toDate ? message.timestamp.toDate().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : new Date(message.timestamp).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
                const isInternal = message.type === 'internal';
                const senderIsAgent = agents.some(a => a.name.toLowerCase() === (message.sender as string).toLowerCase());
                const isCustomer = !senderIsAgent;

                return (
                <div key={message.id} className={cn("flex items-end gap-3", isCustomer ? 'justify-start' : 'justify-end')}>
                    {isCustomer && customerAvatar && (
                        <Avatar className="h-8 w-8 border"><AvatarImage src={customerAvatar.imageUrl} alt={conversation.customerName} /><AvatarFallback>{conversation.customerName.charAt(0)}</AvatarFallback></Avatar>
                    )}
                    <div className={cn("max-w-xs md:max-w-md lg:max-w-lg rounded-xl px-4 py-3 text-sm", 
                        isInternal ? 'bg-yellow-100 text-yellow-900 border border-yellow-200 rounded-lg w-full dark:bg-yellow-900/30 dark:text-yellow-200 dark:border-yellow-800/50' :
                        isCustomer ? 'bg-client-message text-client-message-foreground rounded-bl-none' : 
                        'bg-agent-message text-agent-message-foreground rounded-br-none'
                    )}>
                        {isInternal && (<div className="flex items-center gap-2 mb-2 font-semibold text-xs"><Lock className="h-3 w-3" />Nota interna de {message.sender}</div>)}
                        <p className="whitespace-pre-wrap">{message.content}</p>
                        <div className={cn("flex items-center gap-1.5 text-xs mt-2", 
                            isInternal ? 'text-yellow-600 dark:text-yellow-400' :
                            isCustomer ? 'text-muted-foreground' : 
                            'text-agent-message-foreground/70'
                        )}>
                            <span>{timestamp}</span>
                            {!isCustomer && !isInternal && message.status && (<>
                                {message.status === 'sent' && <Check className="h-4 w-4" />}
                                {message.status === 'delivered' && <CheckCheck className="h-4 w-4" />}
                                {message.status === 'read' && <CheckCheck className="h-4 w-4 text-sky-400" />}
                            </>)}
                        </div>
                    </div>
                    {!isCustomer && agentAvatar && (<Avatar className="h-8 w-8 border"><AvatarImage src={agentAvatar.imageUrl} alt={message.sender as string} /><AvatarFallback>{(message.sender as string).charAt(0)}</AvatarFallback></Avatar>)}
                </div>
            )})}
            {isCustomerTyping && (
                <div className="flex items-end gap-3 justify-start">
                    {customerAvatar && (<Avatar className="h-8 w-8 border"><AvatarImage src={customerAvatar.imageUrl} alt={conversation.customerName} /><AvatarFallback>{conversation.customerName.charAt(0)}</AvatarFallback></Avatar>)}
                    <div className="max-w-xs md:max-w-md lg:max-w-lg rounded-xl px-4 py-3 text-sm bg-client-message text-client-message-foreground rounded-bl-none">
                        <div className="flex items-center justify-center gap-1.5 h-5">
                            <span className="h-1.5 w-1.5 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                            <span className="h-1.5 w-1.5 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                            <span className="h-1.5 w-1.5 bg-muted-foreground rounded-full animate-bounce"></span>
                        </div>
                    </div>
                </div>
            )}
             <div ref={messagesEndRef} />
            </div>
        </div>
      </ScrollArea>
      
      <div className="p-4 border-t">
        <fieldset disabled={isMonitoring}>
            <Tabs defaultValue="reply" className="min-h-[160px]">
                <TabsList className="grid w-full grid-cols-3 mb-2">
                    <TabsTrigger value="reply">Responder al Cliente</TabsTrigger>
                    <TabsTrigger value="note">Nota Interna</TabsTrigger>
                    <TabsTrigger value="customer-info"><UserCircle className="h-4 w-4 mr-2"/>Info del Cliente</TabsTrigger>
                </TabsList>
                <TabsContent value="reply">
                    <div className="relative">
                        <Textarea placeholder="Escribe tu respuesta aquí..." className="pr-32 min-h-[100px]" value={replyText} onChange={(e) => setReplyText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(replyText); }}}/>
                        <div className="absolute right-2 top-2 flex items-center gap-1">
                            <Popover open={quickRepliesOpen} onOpenChange={setQuickRepliesOpen}><PopoverTrigger asChild><Button variant="ghost" size="icon"><Zap className="h-4 w-4" /></Button></PopoverTrigger><PopoverContent className="w-80 p-0" align="end"><div className="space-y-2"><h4 className="font-medium text-sm p-4 pb-0">Respuestas Rápidas</h4><ScrollArea className="h-[200px]"><div className="flex flex-col gap-1 p-2">{isLoadingCannedResponses ? (<p className="text-xs text-center text-muted-foreground p-2">Cargando...</p>) : (cannedResponses && cannedResponses.length > 0) ? (cannedResponses.map((response) => (<button key={response.id} onClick={() => { setReplyText(prev => prev ? `${prev} ${response.content.replace('[Tu Nombre]', userName || 'Agente')}` : response.content.replace('[Tu Nombre]', userName || 'Agente')); setQuickRepliesOpen(false);}} className="text-left p-2 rounded-md hover:bg-accent"><p className="font-semibold text-sm">{response.title}</p><p className="text-xs text-muted-foreground truncate">{response.content}</p></button>))) : (<p className="text-xs text-center text-muted-foreground p-4">No tienes respuestas rápidas guardadas.</p>)}</div></ScrollArea></div></PopoverContent></Popover>
                             <TooltipProvider><Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()}><Paperclip className="h-4 w-4" /></Button></TooltipTrigger><TooltipContent><p>Adjuntar archivo</p></TooltipContent></Tooltip></TooltipProvider>
                               <Popover open={emojiPickerOpen} onOpenChange={setEmojiPickerOpen}><PopoverTrigger asChild><Button variant="ghost" size="icon"><Smile className="h-4 w-4" /></Button></PopoverTrigger><PopoverContent className="w-auto p-2" align="end"><div className="grid grid-cols-4 gap-1">{emojis.map(emoji => (<Button key={emoji} variant="ghost" size="icon" className="text-xl" onClick={() => { setReplyText(prev => prev + emoji); setEmojiPickerOpen(false); }}>{emoji}</Button>))}</div></PopoverContent></Popover>
                        </div>
                        <Button size="icon" className="absolute bottom-3 right-3" onClick={() => handleSendMessage(replyText)} disabled={!replyText.trim()}><Send className="h-4 w-4" /><span className="sr-only">Enviar</span></Button>
                    </div>
                </TabsContent>
                <TabsContent value="note">
                     <div className="relative">
                        <Textarea placeholder="Añade una nota interna para tu equipo..." className="pr-24 min-h-[100px]" value={noteText} onChange={(e) => setNoteText(e.target.value)}/>
                        <Button size="sm" variant="secondary" className="absolute bottom-2 right-2" onClick={() => handleAddNote()} disabled={!noteText.trim()}>Añadir Nota <Check className="h-4 w-4 ml-2" /></Button>
                    </div>
                </TabsContent>
                <TabsContent value="customer-info" className="h-full">
                    <div className="space-y-4">
                        <div>
                             <h4 className="font-semibold text-sm mb-2">Conversaciones Anteriores</h4>
                             <div className="space-y-2">{pastConversations.map(pc => (<div key={pc.id} className="text-xs p-2 rounded-md bg-muted/50"><p className="font-semibold truncate">{pc.title}</p><p className="text-muted-foreground">{pc.date} vía {pc.channel}</p></div>))}</div>
                        </div>
                         <div>
                            <Label htmlFor="customer-note" className="font-semibold text-sm">Notas Permanentes</Label>
                            <Textarea id="customer-note" placeholder="Añade notas importantes sobre este cliente..." className="mt-1 min-h-[80px]" value={customerNote} onChange={e => setCustomerNote(e.target.value)}/>
                            <Button size="sm" variant="secondary" className="mt-2" onClick={handleSaveCustomerNote}>Guardar Nota</Button>
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
            {userName && !isMonitoring && (
              <div className="mt-3 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-1.5"><Star className="h-3.5 w-3.5 text-yellow-400 fill-yellow-400" /><span className="font-semibold">Tu CSAT:</span><span>{agentCsat > 0 ? `${agentCsat.toFixed(1)}/5.0` : 'N/A'}</span></div>
                    {conversation.status === 'open' && (
                        <div className={cn("flex items-center gap-1.5 font-medium", slaStatus === 'breached' && "text-red-500", slaStatus === 'at_risk' && "text-yellow-500", slaStatus === 'ok' && "text-green-600 dark:text-green-500")}>
                            {slaStatus === 'ok' && <CheckCircle className="h-4 w-4" />}
                            {(slaStatus === 'at_risk' || slaStatus === 'breached') && <AlertTriangle className="h-4 w-4" />}
                            {slaStatus === 'at_risk' && <span>Responder en &lt;{slaTarget} min</span>}
                            {slaStatus === 'breached' && <span>SLA vencido</span>}
                            {slaStatus === 'ok' && <span>SLA: {slaTarget} min</span>}
                        </div>
                    )}
                    <div className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /><span className="font-semibold">Tiempo en Bandeja:</span><span className="font-mono">{timeInInbox}</span></div>
                  </div>
              </div>
            )}
        </fieldset>
      </div>
    </div>
  );
}
