'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
    LayoutDashboard,
    MessageSquare,
    Users,
    Settings,
    Mailbox,
    Hash,
    LogOut,
    Sun,
    Moon,
    Shield,
    LifeBuoy,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import {
    SidebarProvider,
    Sidebar,
    SidebarHeader,
    SidebarContent,
    SidebarFooter,
    SidebarMenu,
    SidebarMenuItem,
    SidebarMenuButton,
    SidebarTrigger,
    SidebarRail,
    SidebarInset,
    useSidebar
} from '@/components/ui/sidebar';
import { useUser, useAuth, initiateSignOut } from '@/firebase';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export default function AppLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const { user, isUserLoading, role } = useUser();
    const auth = useAuth();
    
    const [theme, setTheme] = useState('light');
    const userAvatar = PlaceHolderImages.find(p => p.id === 'user-avatar');

    useEffect(() => {
        if (isUserLoading) {
            return;
        }

        if (!user) {
            router.push('/login');
            return;
        }

        const storedTheme = localStorage.getItem('sconnect_theme_v1') || 'light';
        setTheme(storedTheme);
        if (storedTheme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        
        const savedColorsJSON = localStorage.getItem('sconnect_chat_colors');
        if (savedColorsJSON) {
            const savedColors = JSON.parse(savedColorsJSON);
            document.documentElement.style.setProperty('--chat-bg', savedColors.background);
            document.documentElement.style.setProperty('--client-message-bg', savedColors.clientBg);
            document.documentElement.style.setProperty('--client-message-fg', savedColors.clientFg);
            document.documentElement.style.setProperty('--agent-message-bg', savedColors.agentBg);
            document.documentElement.style.setProperty('--agent-message-fg', savedColors.agentFg);
        } else if (storedTheme === 'light') {
             document.documentElement.style.setProperty('--chat-bg', 'hsl(240 10% 98%)');
             document.documentElement.style.setProperty('--client-message-bg', 'hsl(240 5% 96%)');
             document.documentElement.style.setProperty('--client-message-fg', 'hsl(222.2 84% 4.9%)');
             document.documentElement.style.setProperty('--agent-message-bg', 'hsl(217.2 91.2% 59.8%)');
             document.documentElement.style.setProperty('--agent-message-fg', 'hsl(210 40% 98%)');
        }

    }, [isUserLoading, user, router]);

    const handleLogout = () => {
        initiateSignOut(auth);
        if (typeof window !== 'undefined') {
            localStorage.clear();
            sessionStorage.clear();
        }
        router.push('/login');
    };

    const toggleTheme = () => {
        const newTheme = theme === 'light' ? 'dark' : 'light';
        setTheme(newTheme);
        localStorage.setItem('sconnect_theme_v1', newTheme);
        if (newTheme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        window.location.reload();
    };

    let navItems = [
        { href: "/dashboard", icon: LayoutDashboard, label: 'Dashboard', color: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" },
        { href: "/inbox", icon: Mailbox, label: 'Inbox', color: "bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400" },
        { href: "/comments", icon: MessageSquare, label: 'Comentarios', color: "bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400" },
        { href: "/agents", icon: Users, label: 'Agentes', color: "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" },
        { href: "/internal-chat", icon: Hash, label: 'Chat interno', color: "bg-pink-100 text-pink-600 dark:bg-pink-900/30 dark:text-pink-400" },
        { href: "/settings", icon: Settings, label: 'Ajustes', color: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300" }
    ];
    
    if (role === 'owner') {
      navItems.push({ href: "/admin", icon: Shield, label: 'SaaS Admin', color: "bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400" });
    }
    
    if (isUserLoading) {
        return (
            <div className="grid h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
              <div className="hidden border-r bg-card md:block">
                <div className="flex h-full max-h-screen flex-col">
                  <div className="flex h-14 items-center border-b px-4 lg:h-[60px] lg:px-6">
                     <div className="flex items-center gap-2 font-semibold">
                        <Skeleton className="h-8 w-8" />
                        <Skeleton className="h-6 w-32" />
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto py-4">
                    <nav className="grid items-start px-2 text-sm font-medium lg:px-4 gap-2">
                        {Array.from({ length: 9 }).map((_, i) => (
                           <div key={i} className="flex items-center gap-3 rounded-lg px-3 py-2">
                                <Skeleton className="h-8 w-8 rounded-full" />
                                <Skeleton className="h-4 w-20" />
                           </div>
                        ))}
                    </nav>
                  </div>
                   <div className="border-t p-4">
                        <div className="flex items-center gap-3">
                            <Skeleton className="h-9 w-9 rounded-full" />
                            <div className="space-y-2">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-3 w-16" />
                            </div>
                        </div>
                    </div>
                </div>
              </div>
              <div className="flex flex-col bg-background overflow-hidden min-h-0">
                <header className="flex h-14 items-center gap-4 border-b bg-card px-4 lg:h-[60px] lg:px-6">
                  <div className="md:hidden">
                    <Skeleton className="h-9 w-9" />
                  </div>
                  <div className="w-full flex-1" />
                </header>
                 <main className="flex-1 overflow-y-auto p-4 lg:p-6">
                    <div className="flex flex-col gap-4 lg:gap-6">
                        {children}
                    </div>
                </main>
              </div>
            </div>
        );
    }

    const getRoleTranslation = (role: string) => {
      switch (role) {
        case 'admin': return 'Admin';
        case 'developer_demo': return 'Desarrollador Demo';
        case 'usuario_normal': return 'Usuario Normal';
        case 'owner': return 'Owner';
        default: return role ? role.replace(/_/g, ' ') : 'Usuario';
      }
    }
    const isInboxPage = pathname.startsWith('/inbox');
    const isCommentsPage = pathname.startsWith('/comments');

    return (
        <SidebarProvider>
            <Sidebar collapsible="icon" className="bg-card">
                <SidebarHeader className="border-b p-4 group-data-[collapsible=icon]:px-1 group-data-[collapsible=icon]:py-3">
                    <div className="flex flex-col gap-3 group-data-[collapsible=icon]:items-center">
                         <Link href="/dashboard" className="group flex items-center gap-3 group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:justify-center">
                            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg border bg-card p-1 shadow-sm transition-all group-hover:scale-110 group-data-[collapsible=icon]:h-10 group-data-[collapsible=icon]:w-10">
                                <img src="/logo/LOGOSC.png" alt="Social Connect Logo" className="h-full w-full object-contain"/>
                            </div>
                            <div className="group-data-[collapsible=icon]:hidden">
                                <span className="text-lg font-bold">Social Connect</span>
                                <p className="text-xs font-semibold text-muted-foreground">Mi Empresa</p>
                            </div>
                        </Link>
                    </div>
                </SidebarHeader>

                <SidebarContent className="p-2">
                    <SidebarMenu>
                        {navItems.map((item) => {
                            const isActive = pathname.startsWith(item.href);
                            return (
                                <SidebarMenuItem key={item.href}>
                                    <SidebarMenuButton
                                        asChild
                                        isActive={isActive}
                                        tooltip={item.label}
                                        className={cn(
                                            "h-auto justify-start gap-4 p-2 font-bold text-muted-foreground focus-visible:ring-0",
                                            isActive ? "text-primary" : "hover:bg-transparent hover:text-primary",
                                            "group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1"
                                        )}
                                    >
                                        <Link href={item.href} className="group flex items-center gap-4">
                                            <div className={cn(
                                                "flex h-10 w-10 items-center justify-center rounded-full transition-colors",
                                                isActive ? "bg-primary text-primary-foreground" : item.color
                                            )}>
                                                <item.icon className="h-5 w-5" />
                                            </div>
                                            <span className="group-data-[collapsible=icon]:hidden">{item.label}</span>
                                        </Link>
                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                            );
                        })}
                    </SidebarMenu>
                </SidebarContent>

                <SidebarFooter className="flex-col gap-4 border-t p-4 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-1">
                    <div className="flex w-full items-center gap-3 group-data-[collapsible=icon]:justify-center">
                        <Avatar className="h-10 w-10">
                            {userAvatar && <AvatarImage src={userAvatar.imageUrl} alt={user?.email || 'U'} />}
                            <AvatarFallback>{user?.email ? user.email.charAt(0).toUpperCase() : 'U'}</AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col items-start group-data-[collapsible=icon]:hidden">
                            <p className="text-sm font-medium leading-none">{user?.displayName || user?.email}</p>
                            <Badge variant="secondary" className="mt-1 text-xs capitalize">{getRoleTranslation(role)}</Badge>
                        </div>
                         <div className="ml-auto flex items-center gap-2">
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button asChild variant="ghost" size="icon">
                                            <Link href={role === 'owner' ? '/admin?tab=support-inbox' : '/support'}>
                                                <LifeBuoy />
                                                <span className="sr-only">Soporte</span>
                                            </Link>
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" align="center">Soporte</TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        </div>
                    </div>

                    <div className="flex w-full items-center gap-2 group-data-[collapsible=icon]:flex-col">
                        <Button variant="outline" className="flex-1 group-data-[collapsible=icon]:w-full" onClick={handleLogout}>
                            <LogOut className="mr-2 group-data-[collapsible=icon]:mr-0" />
                            <span className="group-data-[collapsible=icon]:hidden">Cerrar Sesión</span>
                        </Button>
                        <Button variant="outline" size="icon" onClick={toggleTheme}>
                            <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                            <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                            <span className="sr-only">Toggle theme</span>
                        </Button>
                    </div>
                </SidebarFooter>
            </Sidebar>
            
            <SidebarRail />
            
             <SidebarInset className="flex flex-col min-h-0 bg-background">
                 <header className="flex h-14 shrink-0 items-center gap-4 border-b bg-card px-4 lg:h-[60px] lg:px-6">
                    <SidebarTrigger className="md:hidden" />
                    <div className="w-full flex-1">
                        {/* Can be used for a global search bar in the future */}
                    </div>
                </header>
                <main className={cn(
                    "flex-1 relative",
                    (isInboxPage || isCommentsPage) ? "overflow-hidden" : "overflow-y-auto"
                )}>
                    <div className={cn("p-4 lg:p-6 h-full")}>
                        {children}
                    </div>
                </main>
            </SidebarInset>
        </SidebarProvider>
    );
}
