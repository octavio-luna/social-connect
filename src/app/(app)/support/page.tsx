'use client';

import { useState, useEffect, useRef } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { Send } from 'lucide-react';
import { PlaceHolderImages } from '@/lib/placeholder-images';

type Message = {
    id: string;
    text: string;
    senderId: 'user' | 'support';
    timestamp: string;
};

const supportAgent = {
    id: 'support',
    name: 'Soporte de Social Connect',
    avatarId: 'avatar-support'
};

export default function SupportPage() {
    const [userName, setUserName] = useState('Usuario');
    const [userAvatarId, setUserAvatarId] = useState('user-avatar');
    const [message, setMessage] = useState('');
    const [conversation, setConversation] = useState<Message[]>([]);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const [chatKey, setChatKey] = useState<string | null>(null);

    useEffect(() => {
        document.title = 'Soporte | Social Connect';
        const name = localStorage.getItem('sconnect_user_name') || 'Usuario';
        setUserAvatarId(localStorage.getItem('sconnect_user_avatar_id') || 'user-avatar');
        setUserName(name);

        const email = localStorage.getItem('sconnect_email');
        if (email) {
            const key = `sconnect_support_chat_${email}`;
            setChatKey(key);
            
            const storedConversation = JSON.parse(localStorage.getItem(key) || '[]');
            if (storedConversation.length === 0) {
                setConversation([
                    {
                        id: 'msg1',
                        text: `¡Hola ${name}! Bienvenido al soporte de Social Connect. ¿En qué podemos ayudarte hoy?`,
                        senderId: 'support',
                        timestamp: '11:00 AM'
                    },
                    {
                        id: 'msg2',
                        text: 'Nuestro horario de atención es de Lunes a Viernes de 9 AM a 6 PM.',
                        senderId: 'support',
                        timestamp: '11:01 AM'
                    }
                ]);
            } else {
                setConversation(storedConversation);
            }
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [conversation]);
    
    const handleSendMessage = () => {
        if (!message.trim() || !chatKey) return;

        const newMessage: Message = {
            id: `msg-${Date.now()}`,
            text: message,
            senderId: 'user',
            timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
        };

        const updatedConversation = [...conversation, newMessage];
        setConversation(updatedConversation);
        localStorage.setItem(chatKey, JSON.stringify(updatedConversation));
        setMessage('');
    };

    const userAvatar = PlaceHolderImages.find(p => p.id === userAvatarId);
    const supportAvatar = PlaceHolderImages.find(p => p.id === supportAgent.avatarId);

    return (
        <div className="flex flex-col gap-6 h-full">
            <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight">Soporte</h1>
                <p className="text-muted-foreground">
                    Contacta con nuestro equipo para obtener ayuda.
                </p>
            </div>
            <Card className="flex-1 flex flex-col overflow-hidden">
                <CardHeader className="flex flex-row items-center gap-4">
                    <Avatar className="h-10 w-10 border">
                        {supportAvatar && <AvatarImage src={supportAvatar.imageUrl} />}
                        <AvatarFallback>S</AvatarFallback>
                    </Avatar>
                    <div>
                        <CardTitle>Soporte de Social Connect</CardTitle>
                        <CardDescription>Generalmente responde en minutos</CardDescription>
                    </div>
                </CardHeader>
                <ScrollArea className="flex-1 bg-muted/20">
                    <div className="p-6 space-y-6">
                        {conversation.map((msg) => {
                            const isUser = msg.senderId === 'user';
                            const avatar = isUser ? userAvatar : supportAvatar;
                            const name = isUser ? userName : 'Soporte de Social Connect';
                            
                            return (
                                <div key={msg.id} className={cn("flex items-start gap-4", isUser && "justify-end")}>
                                    {!isUser && (
                                        <Avatar className="h-9 w-9 border">
                                            {avatar && <AvatarImage src={avatar.imageUrl} />}
                                            <AvatarFallback>{name.charAt(0)}</AvatarFallback>
                                        </Avatar>
                                    )}
                                    <div className={cn("flex flex-col gap-1", isUser ? 'items-end' : 'items-start')}>
                                        <div className={cn(
                                            "max-w-lg rounded-lg px-4 py-2.5 text-sm",
                                            isUser ? 'bg-primary text-primary-foreground' : 'bg-background border'
                                        )}>
                                            <p className="whitespace-pre-wrap">{msg.text}</p>
                                        </div>
                                        <span className="text-xs text-muted-foreground px-1">{msg.timestamp}</span>
                                    </div>
                                    {isUser && (
                                        <Avatar className="h-9 w-9 border">
                                            {avatar && <AvatarImage src={avatar.imageUrl} />}
                                            <AvatarFallback>{name.charAt(0)}</AvatarFallback>
                                        </Avatar>
                                    )}
                                </div>
                            );
                        })}
                        <div ref={messagesEndRef} />
                    </div>
                </ScrollArea>
                <CardFooter className="p-4 border-t">
                    <div className="relative w-full">
                        <Textarea 
                            placeholder="Escribe tu mensaje aquí..."
                            className="pr-16"
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSendMessage();
                                }
                            }}
                        />
                        <Button 
                            size="icon" 
                            className="absolute right-3 top-1/2 -translate-y-1/2"
                            onClick={handleSendMessage}
                            disabled={!message.trim()}
                        >
                            <Send className="h-4 w-4" />
                        </Button>
                    </div>
                </CardFooter>
            </Card>
        </div>
    );
}
