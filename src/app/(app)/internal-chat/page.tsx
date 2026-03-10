'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { Send, Hash, MessageSquare, Search, AlertTriangle, Zap } from 'lucide-react';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useUser, useFirestore, useDoc, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import type { Agent } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';


const channels = [
    { id: 'general', name: 'General' },
    { id: 'anuncios', name: 'Anuncios' },
];

type Message = {
    id: string;
    text: string;
    senderId: string;
    timestamp: string;
    isUrgent?: boolean;
};

type Conversation = {
    id: string; // channelId or a composite DM id like 'user-ana_user-luis'
    messages: Message[];
};

export default function InternalChatPage() {
    const { user } = useUser();
    const firestore = useFirestore();

    const userProfileDocRef = useMemoFirebase(() => user ? doc(firestore, 'users', user.uid) : null, [user, firestore]);
    const { data: userProfile } = useDoc<{ customerId: string }>(userProfileDocRef);

    const agentsCollectionRef = useMemoFirebase(() => {
        if (!userProfile?.customerId) return null;
        return collection(firestore, 'customers', userProfile.customerId, 'agents');
    }, [userProfile]);

    const { data: agents, isLoading: isLoadingAgents } = useCollection<Agent>(agentsCollectionRef);

    const teamMembers = useMemo(() => {
        if (!agents) return [];
        return agents.map(agent => ({
            id: agent.id,
            name: agent.name,
            role: agent.role === 'admin' ? 'Supervisor' : 'Agente',
            status: agent.status === 'activo' ? 'online' : 'offline',
            avatarId: 'user-avatar' // Using a generic fallback for now.
        }));
    }, [agents]);

    const [currentUser, setCurrentUser] = useState<(typeof teamMembers)[0] | null>(null);
    const [selectedChat, setSelectedChat] = useState({ type: 'channel', id: 'general' });
    const [message, setMessage] = useState('');
    const [conversations, setConversations] = useState<Record<string, Conversation>>({});
    const [isUrgent, setIsUrgent] = useState(false);
    const { toast } = useToast();
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const [showWelcomeDialog, setShowWelcomeDialog] = useState(false);

    // --- Effects ---
    useEffect(() => {
        document.title = 'Chat Interno | Social Connect';

        const role = localStorage.getItem('sconnect_role') || 'agent';
        const userName = localStorage.getItem('sconnect_user_name') || 'Agente';
        
        // Find current user from team members
        if (teamMembers && teamMembers.length > 0) {
            const loggedInUser = teamMembers.find(m => (role === 'admin' && m.role === 'Supervisor') || m.name === userName);
            setCurrentUser(loggedInUser || null);
        }

        // Load conversations from localStorage
        const storedConversations = JSON.parse(localStorage.getItem('sconnect_internal_conversations') || '{}');
        setConversations(storedConversations);

        const chatUnlocked = localStorage.getItem('sconnect_internal_chat_unlocked');
        if (chatUnlocked === 'true') {
            setShowWelcomeDialog(true);
            localStorage.removeItem('sconnect_internal_chat_unlocked');
        }
    }, [teamMembers]);

    useEffect(() => {
        // Scroll to bottom when messages change
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [conversations, selectedChat]);
    
    // --- Handlers ---
    const handleSendMessage = () => {
        if (!message.trim() || !currentUser) return;

        const newMessage: Message = {
            id: `msg-${Date.now()}`,
            text: message,
            senderId: currentUser.id,
            timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
        };
        
        if (isUrgent) {
            newMessage.isUrgent = true;
            const chatName = selectedChat.type === 'channel' 
                ? `#${channels.find(c => c.id === selectedChat.id)?.name}`
                : 'un chat de DM';
            
            toast({
                variant: 'destructive',
                title: `Mensaje Urgente en ${chatName}`,
                description: `${currentUser.name}: "${message.substring(0, 50)}..."`
            });
            setIsUrgent(false);
        }

        const updatedConversations = { ...conversations };
        if (!updatedConversations[selectedChat.id]) {
            updatedConversations[selectedChat.id] = { id: selectedChat.id, messages: [] };
        }
        updatedConversations[selectedChat.id].messages.push(newMessage);

        setConversations(updatedConversations);
        localStorage.setItem('sconnect_internal_conversations', JSON.stringify(updatedConversations));
        setMessage('');
    };

    const getDmChatId = (userId1: string, userId2: string) => {
        return ['dm', ...[userId1, userId2].sort()].join('_');
    }

    const handleSelectChat = (type: 'channel' | 'dm', id: string) => {
        if (type === 'dm' && currentUser) {
            const dmId = getDmChatId(currentUser.id, id);
            setSelectedChat({ type, id: dmId });
        } else {
            setSelectedChat({ type, id });
        }
    };
    
    // --- Renders ---
    
    const renderMessageWithMentions = (text: string) => {
        if (!currentUser) return text;

        const teamMemberNames = teamMembers.map(m => m.name).join('|');
        const mentionRegex = new RegExp(`@(${teamMemberNames})\\b`, 'g');

        const parts = text.split(mentionRegex);

        return parts.map((part, index) => {
            const isAgentName = teamMembers.some(m => m.name === part);

            if (isAgentName) {
                const isMentioningCurrentUser = part.toLowerCase() === currentUser.name.toLowerCase();
                return (
                    <span
                        key={index}
                        className={cn(
                            'font-bold rounded px-1',
                            isMentioningCurrentUser
                                ? 'bg-yellow-400/30 text-yellow-900 dark:text-yellow-200'
                                : 'bg-primary/20 text-primary'
                        )}
                    >
                        @{part}
                    </span>
                );
            }
            // This is to handle the text between mentions correctly.
            // When splitting, the agent name is a capture group, so it becomes its own element.
            // We need to return the text before and after it.
            if(index > 0 && !teamMembers.some(m => m.name === parts[index-1])) {
                 return part;
            } else if (index === 0) {
                 return part;
            }
            return null;
        });
    };
    
    const renderChatHeader = () => {
        let title = '';
        if (selectedChat.type === 'channel') {
            title = `# ${channels.find(c => c.id === selectedChat.id)?.name}`;
        } else if (currentUser) {
            const otherUserId = selectedChat.id.replace(currentUser.id, '').replace('dm_', '').replace('_', '');
            title = teamMembers.find(m => m.id === otherUserId)?.name || 'Chat';
        }
        
        return (
             <div className="p-4 border-b">
                <h2 className="text-lg font-bold">{title}</h2>
            </div>
        );
    };

    const renderMessagesRedesigned = () => {
        const currentConversation = conversations[selectedChat.id];
        if (!currentConversation || currentConversation.messages.length === 0) {
            return (
                <div className="flex-1 flex items-center justify-center">
                    <div className="text-center text-muted-foreground">
                        <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
                        <p className="font-semibold">Inicia una conversación</p>
                        <p className="text-sm">Envía tu primer mensaje para empezar.</p>
                    </div>
                </div>
            );
        }

        return (
             <ScrollArea className="flex-1">
                <div className="p-4 space-y-4">
                {currentConversation.messages.map((msg, index) => {
                    const sender = teamMembers.find(m => m.id === msg.senderId);
                    const senderAvatar = sender ? PlaceHolderImages.find(p => p.id === sender.avatarId) : null;
                    const isCurrentUser = msg.senderId === currentUser?.id;
                    const showHeader = index === 0 || currentConversation.messages[index - 1].senderId !== msg.senderId;
                    
                    return (
                        <div key={msg.id} className={cn("flex items-start gap-3", isCurrentUser && "justify-end")}>
                            {/* Avatar for others */}
                            {!isCurrentUser && showHeader && senderAvatar && (
                                <Avatar className="h-10 w-10 border">
                                    <AvatarImage src={senderAvatar.imageUrl} alt={sender?.name} />
                                    <AvatarFallback>{sender?.name.charAt(0)}</AvatarFallback>
                                </Avatar>
                            )}
                             {!isCurrentUser && !showHeader && (
                                <div className="w-10" /> 
                            )}

                            {/* Message Content */}
                            <div className={cn("flex flex-col gap-1", isCurrentUser ? "items-end" : "items-start")}>
                                {showHeader && (
                                    <div className="flex items-center gap-2">
                                        {!isCurrentUser && <span className="font-bold text-sm">{sender?.name}</span>}
                                        <span className="text-xs text-muted-foreground">{msg.timestamp}</span>
                                        {isCurrentUser && <span className="font-bold text-sm">{sender?.name}</span>}
                                    </div>
                                )}
                                <div className={cn(
                                    "max-w-md rounded-lg px-4 py-2 text-sm",
                                    isCurrentUser ? 'bg-primary text-primary-foreground rounded-br-none' : 'bg-muted rounded-bl-none',
                                    msg.isUrgent && 'bg-destructive/10 border border-destructive'
                                )}>
                                    {msg.isUrgent && (
                                        <div className="flex items-center gap-2 font-bold text-destructive mb-1 text-xs uppercase">
                                            <AlertTriangle className="h-4 w-4" /> Urgente
                                        </div>
                                    )}
                                    <p className="whitespace-pre-wrap">{renderMessageWithMentions(msg.text)}</p>
                                </div>
                            </div>
                            
                             {/* Avatar for current user */}
                             {isCurrentUser && showHeader && senderAvatar && (
                                <Avatar className="h-10 w-10 border">
                                    <AvatarImage src={senderAvatar.imageUrl} alt={sender?.name} />
                                    <AvatarFallback>{sender?.name.charAt(0)}</AvatarFallback>
                                </Avatar>
                            )}
                             {isCurrentUser && !showHeader && (
                                <div className="w-10" /> 
                            )}
                        </div>
                    );
                })}
                <div ref={messagesEndRef} />
                </div>
            </ScrollArea>
        )
    };


    return (
        <>
            <Dialog open={showWelcomeDialog} onOpenChange={setShowWelcomeDialog}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader className="items-center text-center">
                         <div className="p-4 bg-yellow-100 dark:bg-yellow-900/30 rounded-full mb-4 w-fit">
                            <Zap className="h-8 w-8 text-yellow-500" />
                        </div>
                        <DialogTitle className="text-2xl">¡Has Desbloqueado el Chat Interno!</DialogTitle>
                        <DialogDescription className="pt-2">
                           Felicidades, ahora puedes comunicarte con tu equipo directamente en la plataforma para colaborar y resolver dudas.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button className="w-full" onClick={() => setShowWelcomeDialog(false)}>¡Entendido!</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="flex flex-col gap-6 h-full">
                <div className="flex items-center justify-between">
                    <div className="space-y-1">
                        <h1 className="text-2xl font-bold tracking-tight">Chat Interno</h1>
                        <p className="text-muted-foreground">
                            Comunícate con tu equipo en tiempo real.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">Tu rol:</span>
                        <Badge variant="secondary" className="capitalize">{currentUser?.role}</Badge>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-6 flex-1 min-h-0">
                    {/* --- Left Panel: Chat List --- */}
                    <Card className="flex flex-col overflow-hidden">
                        <div className="p-4 border-b">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input placeholder="Buscar canal o persona..." className="pl-10" />
                            </div>
                        </div>
                        <ScrollArea className="flex-1">
                            <div className="p-4 space-y-4">
                                <div>
                                    <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2 px-2">Canales</h3>
                                    <div className="flex flex-col gap-1">
                                        {channels.map(channel => (
                                            <Button 
                                                key={channel.id} 
                                                variant="ghost" 
                                                className={cn(
                                                    "w-full justify-start gap-2",
                                                    selectedChat.type === 'channel' && selectedChat.id === channel.id && "bg-accent text-accent-foreground"
                                                )}
                                                onClick={() => handleSelectChat('channel', channel.id)}
                                            >
                                                <Hash className="h-4 w-4" /> {channel.name}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                                <div>
                                    <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2 px-2">Miembros del equipo</h3>
                                    <div className="flex flex-col gap-1">
                                        {isLoadingAgents ? (
                                            <div className="space-y-1 p-2">
                                                <Skeleton className="h-12 w-full" />
                                                <Skeleton className="h-12 w-full" />
                                            </div>
                                        ) : (
                                            teamMembers.filter(m => m.id !== currentUser?.id).map(member => {
                                                const memberAvatar = PlaceHolderImages.find(p => p.id === member.avatarId);
                                                const dmId = currentUser ? getDmChatId(currentUser.id, member.id) : '';
                                                return (
                                                    <Button 
                                                        key={member.id} 
                                                        variant="ghost" 
                                                        className={cn(
                                                            "w-full justify-start gap-3 h-12",
                                                            selectedChat.type === 'dm' && selectedChat.id === dmId && "bg-accent text-accent-foreground"
                                                        )}
                                                        onClick={() => handleSelectChat('dm', member.id)}
                                                    >
                                                        <Avatar className="h-8 w-8 border relative">
                                                            {memberAvatar && <AvatarImage src={memberAvatar.imageUrl} alt={member.name} />}
                                                            <AvatarFallback>{member.name.charAt(0)}</AvatarFallback>
                                                            <span className={cn(
                                                                "absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full border-2 border-background",
                                                                member.status === 'online' ? 'bg-green-500' : 'bg-gray-400'
                                                            )} />
                                                        </Avatar>
                                                        <span>{member.name}</span>
                                                    </Button>
                                                )
                                            })
                                        )}
                                    </div>
                                </div>
                            </div>
                        </ScrollArea>
                    </Card>

                    {/* --- Right Panel: Chat View --- */}
                    <Card className="flex flex-col h-full overflow-hidden">
                        {renderChatHeader()}
                        {renderMessagesRedesigned()}
                        <div className="p-4 border-t bg-background">
                            <div className="relative">
                                <Textarea 
                                    placeholder="Escribe un mensaje..."
                                    className="pr-28"
                                    value={message}
                                    onChange={(e) => setMessage(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleSendMessage();
                                        }
                                    }}
                                />
                                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center">
                                    <Button 
                                        variant={isUrgent ? 'destructive' : 'ghost'}
                                        size="icon" 
                                        onClick={() => setIsUrgent(!isUrgent)}
                                        aria-label="Marcar como urgente"
                                    >
                                        <AlertTriangle className="h-4 w-4" />
                                    </Button>
                                    <Button 
                                        size="icon" 
                                        onClick={handleSendMessage}
                                        disabled={!message.trim()}
                                        aria-label="Enviar mensaje"
                                    >
                                        <Send className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>
            </div>
        </>
    );
}
