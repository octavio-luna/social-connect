'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardDescription, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { SocialPost, SocialComment, SocialChannel, CannedResponse } from '@/lib/types';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { InstagramIcon, FacebookIcon, TikTokIcon } from '@/components/icons';
import { Heart, MessageSquare, Send, ThumbsUp, MoreHorizontal, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { demoSocialPosts } from '@/lib/comments-data';
import { useUser, useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';


const ChannelIcon = ({ channel, className }: { channel: SocialChannel, className?: string }) => {
    switch (channel) {
        case 'Facebook':
            return <FacebookIcon className={cn("h-5 w-5 text-channel-facebook", className)} />;
        case 'Instagram':
            return <InstagramIcon className={cn("h-5 w-5 text-channel-instagram", className)} />;
        case 'TikTok':
            return <TikTokIcon className={cn("h-5 w-5", className)} />;
        default:
            return null;
    }
};

export default function CommentsPage() {
    const [posts, setPosts] = useState<SocialPost[]>([]);
    const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
    const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
    const [userName, setUserName] = useState('Admin');
    const { toast } = useToast();
    const commentScrollRef = useRef<HTMLDivElement>(null);

    const { user } = useUser();
    const firestore = useFirestore();

    const customerDocRef = useMemoFirebase(() => user ? doc(firestore, 'customers', user.uid) : null, [user, firestore]);
    const { data: customerData, isLoading: customerLoading } = useDoc(customerDocRef);

    const userProfileDocRef = useMemoFirebase(() => user ? doc(firestore, 'users', user.uid) : null, [user, firestore]);
    const { data: userProfile } = useDoc<{ customerId: string }>(userProfileDocRef);

    const cannedResponsesCollectionRef = useMemoFirebase(() => {
        if (!user || !userProfile?.customerId) return null;
        return collection(firestore, 'customers', userProfile.customerId, 'agents', user.uid, 'cannedResponses');
    }, [user, userProfile, firestore]);

    const { data: cannedResponses, isLoading: isLoadingCannedResponses } = useCollection<CannedResponse>(cannedResponsesCollectionRef);

    const selectedPost = posts.find(p => p.id === selectedPostId);
    const isDemoMode = customerData?.demoModeEnabled;
    const hasSocialIntegrations = customerData?.integrations?.Facebook || customerData?.integrations?.Instagram;

    useEffect(() => {
        document.title = 'Comentarios | Social Connect';
        const name = localStorage.getItem('sconnect_user_name') || 'Admin';
        setUserName(name);

        if (isDemoMode) {
            setPosts(demoSocialPosts);
        } else {
            setPosts([]);
        }

    }, [isDemoMode]);

    useEffect(() => {
        if (posts.length > 0 && !selectedPostId) {
            setSelectedPostId(posts[0].id);
        }
        commentScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedPostId, posts]);


    const handleReplyInputChange = (commentId: string, text: string) => {
        setReplyInputs(prev => ({ ...prev, [commentId]: text }));
    };

    const handleSendReply = (commentId: string) => {
        if (!selectedPost) return;

        const newReplyText = replyInputs[commentId];
        if (!newReplyText?.trim()) return;

        const newReply: SocialComment = {
            id: `reply-${Date.now()}`,
            author: userName,
            authorAvatarId: 'user-avatar',
            text: newReplyText,
            timestamp: 'Ahora',
            likes: 0,
            replies: [],
        };
        
        const findAndAddReply = (comments: SocialComment[]): SocialComment[] => {
            return comments.map(c => {
                if (c.id === commentId) {
                    return { ...c, replies: [...c.replies, newReply] };
                }
                if (c.replies.length > 0) {
                    return { ...c, replies: findAndAddReply(c.replies) };
                }
                return c;
            });
        };
        
        const updatedPosts = posts.map(post => {
            if (post.id === selectedPost.id) {
                const updatedComments = findAndAddReply(post.comments);
                return { 
                    ...post, 
                    comments: updatedComments, 
                    stats: { ...post.stats, comments: post.stats.comments + 1 }
                };
            }
            return post;
        });

        setPosts(updatedPosts);
        setReplyInputs(prev => ({ ...prev, [commentId]: '' }));
        toast({ title: 'Respuesta Enviada', description: 'Tu respuesta ha sido publicada.' });
    };

    const handleLikeComment = (commentId: string) => {
        if (!selectedPost) return;

        const findAndLikeComment = (comments: SocialComment[]): SocialComment[] => {
            return comments.map(c => {
                if (c.id === commentId) {
                    const isLiked = !c.isLiked;
                    const newLikes = isLiked ? c.likes + 1 : c.likes - 1;
                    return { ...c, isLiked, likes: newLikes };
                }
                if (c.replies.length > 0) {
                    return { ...c, replies: findAndLikeComment(c.replies) };
                }
                return c;
            });
        };

        const updatedPosts = posts.map(post => {
            if (post.id === selectedPost.id) {
                const updatedComments = findAndLikeComment(post.comments);
                return { ...post, comments: updatedComments };
            }
            return post;
        });

        setPosts(updatedPosts);
    };

    const Comment = ({ comment, isReply }: { comment: SocialComment, isReply?: boolean }) => {
        const [quickRepliesOpen, setQuickRepliesOpen] = useState(false);
        const authorAvatar = PlaceHolderImages.find(p => p.id === comment.authorAvatarId);
        const LikeIcon = selectedPost?.channel === 'Facebook' ? ThumbsUp : Heart;
        const isReplying = replyInputs[comment.id] !== undefined;

        return (
            <div className={cn("flex gap-3", isReply && "mt-4")}>
                <Avatar className="h-9 w-9 border">
                    {authorAvatar && <AvatarImage src={authorAvatar.imageUrl} alt={comment.author} />}
                    <AvatarFallback>{comment.author.charAt(0)}</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                    <div className="bg-muted rounded-lg px-3 py-2">
                        <span className="font-semibold text-sm">{comment.author}</span>
                        <p className="text-sm whitespace-pre-wrap">{comment.text}</p>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground px-3 mt-1">
                        <span className="font-semibold cursor-pointer hover:underline" onClick={() => handleLikeComment(comment.id)}>
                            {comment.isLiked ? 'Te gusta' : 'Me gusta'}
                        </span>
                        <span className="font-semibold cursor-pointer hover:underline" onClick={() => handleReplyInputChange(comment.id, replyInputs[comment.id] === undefined ? '' : undefined as any)}>
                            {isReplying ? 'Cancelar' : 'Responder'}
                        </span>
                        <span>{comment.timestamp}</span>
                        {comment.likes > 0 && (
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger className="flex items-center gap-1">
                                        <LikeIcon className={cn("h-3.5 w-3.5", comment.isLiked ? "text-primary fill-primary" : "text-muted-foreground")} />
                                        {comment.likes}
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>A {comment.likes} persona(s) les gusta esto.</p>
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        )}
                    </div>

                    {isReplying && (
                         <div className="flex items-center gap-2 mt-2">
                            <Avatar className="h-8 w-8 border">
                                <AvatarImage src={PlaceHolderImages.find(p => p.id === 'user-avatar')?.imageUrl} />
                                <AvatarFallback>{userName.charAt(0)}</AvatarFallback>
                            </Avatar>
                            <Input 
                                placeholder={`Respondiendo a ${comment.author}...`} 
                                value={replyInputs[comment.id] || ''}
                                onChange={(e) => handleReplyInputChange(comment.id, e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') handleSendReply(comment.id)}}
                            />
                            <Popover open={quickRepliesOpen} onOpenChange={setQuickRepliesOpen}>
                                <PopoverTrigger asChild>
                                    <Button variant="ghost" size="icon">
                                        <Sparkles className="h-4 w-4" />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-80 p-0" align="end">
                                <div className="space-y-2">
                                    <h4 className="font-medium text-sm p-4 pb-0">Respuestas Rápidas</h4>
                                    <ScrollArea className="h-[200px]">
                                        <div className="flex flex-col gap-1 p-2">
                                            {isLoadingCannedResponses ? (
                                                <p className="text-xs text-center text-muted-foreground p-2">Cargando...</p>
                                            ) : (cannedResponses && cannedResponses.length > 0) ? (
                                                cannedResponses.map((response) => (
                                                    <button
                                                        key={response.id}
                                                        onClick={() => {
                                                            const currentText = replyInputs[comment.id] || '';
                                                            const newText = currentText 
                                                                ? `${currentText} ${response.content.replace('[Tu Nombre]', userName)}` 
                                                                : response.content.replace('[Tu Nombre]', userName);
                                                            handleReplyInputChange(comment.id, newText);
                                                            setQuickRepliesOpen(false);
                                                        }}
                                                        className="text-left p-2 rounded-md hover:bg-accent"
                                                    >
                                                        <p className="font-semibold text-sm">{response.title}</p>
                                                        <p className="text-xs text-muted-foreground truncate">{response.content}</p>
                                                    </button>
                                                ))
                                            ) : (
                                                <p className="text-xs text-center text-muted-foreground p-4">No tienes respuestas rápidas guardadas. Puedes crearlas en la sección de "Respuestas".</p>
                                            )}
                                        </div>
                                    </ScrollArea>
                                </div>
                                </PopoverContent>
                            </Popover>
                            <Button size="icon" onClick={() => handleSendReply(comment.id)} disabled={!replyInputs[comment.id]?.trim()}>
                                <Send className="h-4 w-4" />
                            </Button>
                        </div>
                    )}
                    
                    <div className="mt-2">
                        {comment.replies.map(reply => <Comment key={reply.id} comment={reply} isReply />)}
                    </div>
                </div>
            </div>
        )
    }

    if (customerLoading) {
        return (
            <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6 flex-1 min-h-0">
                <Card>
                    <CardHeader><Skeleton className="h-6 w-48" /></CardHeader>
                    <CardContent className="space-y-4">
                        <Skeleton className="h-20 w-full" />
                        <Skeleton className="h-20 w-full" />
                        <Skeleton className="h-20 w-full" />
                    </CardContent>
                </Card>
                <Card className="flex items-center justify-center">
                    <Skeleton className="h-48 w-96" />
                </Card>
            </div>
        )
    }
    
    if (!isDemoMode && !hasSocialIntegrations) {
        return (
            <div className="flex h-full items-center justify-center text-center">
                <Card className="w-full max-w-lg p-8">
                    <CardHeader>
                    <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                        <MessageSquare className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <CardTitle>Gestiona los Comentarios de tu Comunidad</CardTitle>
                    <CardDescription>
                        Conecta tus cuentas de Facebook e Instagram para ver y responder a los comentarios de tus publicaciones directamente desde aquí.
                    </CardDescription>
                    </CardHeader>
                    <CardContent>
                    <Button asChild>
                        <Link href="/settings">Conectar Facebook o Instagram</Link>
                    </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6 h-full">
            <div className="flex items-center justify-between">
                <div className="space-y-1">
                    <h1 className="text-2xl font-bold tracking-tight">Gestión de Comentarios</h1>
                    <p className="text-muted-foreground">
                        Interactúa con tu comunidad y responde a los comentarios desde un solo lugar.
                    </p>
                </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6 flex-1 min-h-0">
                <Card className="flex flex-col overflow-hidden">
                    <CardHeader>
                        <CardTitle>Publicaciones Recientes</CardTitle>
                        <CardDescription>Selecciona una publicación para ver y responder comentarios.</CardDescription>
                    </CardHeader>
                    <ScrollArea className="flex-1">
                        <CardContent className="space-y-2">
                            {posts.map(post => {
                                const postImage = PlaceHolderImages.find(p => p.id === post.imageUrlId);
                                return (
                                    <button 
                                        key={post.id} 
                                        className={cn(
                                            "w-full text-left p-3 rounded-lg border-2 transition-colors",
                                            selectedPostId === post.id ? "bg-accent border-primary" : "border-transparent hover:bg-accent/50"
                                        )}
                                        onClick={() => setSelectedPostId(post.id)}
                                    >
                                        <div className="flex items-start gap-4">
                                            {postImage ? (
                                                <Image 
                                                    src={postImage.imageUrl} 
                                                    alt="Post image" 
                                                    width={80} 
                                                    height={80} 
                                                    className="rounded-md object-cover aspect-square"
                                                    data-ai-hint={postImage.imageHint}
                                                />
                                            ) : (
                                                <div className="h-20 w-20 rounded-md bg-muted flex items-center justify-center">
                                                    <ChannelIcon channel={post.channel} className="h-8 w-8" />
                                                </div>
                                            )}
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                     <ChannelIcon channel={post.channel} className="h-4 w-4" />
                                                    <p className="text-sm font-semibold">{post.accountName}</p>
                                                    <span className="text-xs text-muted-foreground">• {post.timestamp}</span>
                                                </div>
                                                <p className="text-sm line-clamp-2 mt-1">{post.content}</p>
                                                <div className="flex items-center gap-4 text-xs text-muted-foreground font-medium mt-2">
                                                    <div className="flex items-center gap-1"><ThumbsUp className="h-3.5 w-3.5" /> {post.stats.likes}</div>
                                                    <div className="flex items-center gap-1"><MessageSquare className="h-3.5 w-3.5" /> {post.stats.comments}</div>
                                                </div>
                                            </div>
                                        </div>
                                    </button>
                                )
                            })}
                        </CardContent>
                    </ScrollArea>
                </Card>

                <Card className="flex flex-col overflow-hidden">
                    {!selectedPost ? (
                        <div className="flex-1 flex items-center justify-center text-center text-muted-foreground">
                            <p>Selecciona una publicación para ver los comentarios.</p>
                        </div>
                    ) : (
                        <>
                            <ScrollArea className="flex-1" ref={commentScrollRef as any}>
                                <CardHeader className="flex flex-row items-start gap-4">
                                     {(() => {
                                        const accountAvatar = PlaceHolderImages.find(p => p.id === selectedPost.accountAvatarId);
                                        const postImage = PlaceHolderImages.find(p => p.id === selectedPost.imageUrlId);

                                        return (
                                            <>
                                                <Avatar className="h-11 w-11 border">
                                                    {accountAvatar && <AvatarImage src={accountAvatar.imageUrl} />}
                                                    <AvatarFallback>{selectedPost.accountName.charAt(0)}</AvatarFallback>
                                                </Avatar>
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2">
                                                        <p className="font-semibold">{selectedPost.accountName}</p>
                                                        <span className="text-sm text-muted-foreground">• {selectedPost.timestamp}</span>
                                                    </div>
                                                    <p className="text-sm text-muted-foreground">Publicado en <span className="font-medium text-foreground">{selectedPost.channel}</span></p>
                                                    
                                                    <p className="mt-3 whitespace-pre-wrap text-sm">{selectedPost.content}</p>

                                                    {postImage && (
                                                        <Image 
                                                            src={postImage.imageUrl} 
                                                            alt="Post content" 
                                                            width={600} 
                                                            height={400} 
                                                            className="mt-3 rounded-lg border aspect-video object-cover w-full"
                                                            data-ai-hint={postImage.imageHint}
                                                        />
                                                    )}

                                                    <div className="flex items-center gap-6 text-sm text-muted-foreground font-medium mt-3">
                                                        <div className="flex items-center gap-1.5"><ThumbsUp className="h-4 w-4" /> {selectedPost.stats.likes} Me gusta</div>
                                                        <div className="flex items-center gap-1.5"><MessageSquare className="h-4 w-4" /> {selectedPost.stats.comments} Comentarios</div>
                                                    </div>
                                                </div>
                                                <Button variant="ghost" size="icon"><MoreHorizontal className="h-5 w-5" /></Button>
                                            </>
                                        )
                                    })()}
                                </CardHeader>
                                <Separator />
                                <CardContent className="pt-6">
                                    <div className="space-y-6">
                                        {selectedPost.comments.map(comment => <Comment key={comment.id} comment={comment} />)}
                                    </div>
                                </CardContent>
                            </ScrollArea>
                            <Separator />
                             <div className="p-4 bg-muted/50">
                                <div className="flex items-center gap-3">
                                    <Avatar className="h-9 w-9 border">
                                        <AvatarImage src={PlaceHolderImages.find(p => p.id === 'user-avatar')?.imageUrl} />
                                        <AvatarFallback>{userName.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                    <Input 
                                        placeholder="Escribe un comentario..." 
                                        onKeyDown={(e) => { 
                                            if (e.key === 'Enter') {
                                                toast({ title: 'Comentario enviado', description: 'Tu comentario ha sido publicado.'});
                                                (e.target as HTMLInputElement).value = '';
                                            }
                                        }}
                                    />
                                    <Button>Comentar</Button>
                                </div>
                            </div>
                        </>
                    )}
                </Card>
            </div>
        </div>
    );
}
