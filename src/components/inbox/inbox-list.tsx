"use client";

import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { Conversation, Channel, Status, Agent } from "@/lib/types";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import { Search, Mail, Filter, LayoutGrid, Instagram, Facebook, Users, Tag, Archive, Trash2, ChevronDown } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent } from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";


interface InboxListProps {
  conversations: Conversation[];
  selectedConversation: Conversation | null;
  onSelectConversation: (conversation: Conversation) => void;
  statusFilter: Status | 'all';
  onStatusFilterChange: (status: Status | 'all') => void;
  onBulkUpdate: (
    ids: string[], 
    action: { type: 'status', value: Status } | { type: 'assign', value: string } | { type: 'addTag', value: string } | { type: 'delete' }
  ) => void;
  agents: Agent[];
}

const availableTags = ['venta', 'soporte', 'urgente', 'vip', 'seguimiento', 'prioridad alta', 'queja', 'técnico'];

const ChannelIcon = ({ channel }: { channel: Channel }) => {
  let icon;
  switch (channel) {
    case 'WhatsApp':
      icon = <WhatsAppIcon className="h-5 w-5 text-channel-whatsapp" />;
      break;
    case 'Facebook':
      icon = <Facebook className="h-5 w-5 text-channel-facebook" fill="currentColor"/>;
      break;
    case 'Instagram':
        icon = <Instagram className="h-5 w-5 text-channel-instagram"/>;
        break;
    case 'Email':
      icon = <Mail className="h-5 w-5 text-channel-email" />;
      break;
  }
  return (
    <div className="h-10 w-10 rounded-full flex items-center justify-center bg-muted border">
      {icon}
    </div>
  );
};

const StatusPill = ({ status }: { status: Status }) => {
  return (
    <Badge variant="outline" className={cn(
        "capitalize text-xs font-semibold py-0.5 px-2 rounded-full border",
        status === 'open' && "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/50 dark:text-green-300",
        status === 'pending' && "bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/50 dark:text-yellow-300",
        status === 'closed' && "bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400",
      )}>
      {status}
    </Badge>
  );
};

export function InboxList({ conversations, selectedConversation, onSelectConversation, statusFilter, onStatusFilterChange, onBulkUpdate, agents }: InboxListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [channelFilter, setChannelFilter] = useState<Channel | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filteredConversations = conversations.filter(conv => {
    const searchTermMatch = searchTerm.trim() === '' ||
      conv.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      conv.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()));

    const channelFilterMatch = !channelFilter || conv.channel === channelFilter;

    return searchTermMatch && channelFilterMatch;
  });

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(filteredConversations.map(c => c.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    const newSelectedIds = new Set(selectedIds);
    if (checked) {
      newSelectedIds.add(id);
    } else {
      newSelectedIds.delete(id);
    }
    setSelectedIds(newSelectedIds);
  };

  const handleBulkAction = (action: Parameters<typeof onBulkUpdate>[1]) => {
    onBulkUpdate(Array.from(selectedIds), action);
    setSelectedIds(new Set());
  }

  const clearFilters = () => {
    setChannelFilter(null);
  };
  
  const channelOptions: Channel[] = ['WhatsApp', 'Facebook', 'Instagram', 'Email'];

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-col gap-4 p-4 shrink-0 border-b">
        {selectedIds.size > 0 ? (
          <div className="flex items-center gap-2 h-10">
            <Checkbox 
              checked={selectedIds.size > 0 && selectedIds.size === filteredConversations.length}
              onCheckedChange={(checked) => handleSelectAll(checked as boolean)}
            />
            <span className="text-sm font-semibold whitespace-nowrap">{selectedIds.size} sel.</span>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="ml-auto gap-1">Asignar <Users className="h-4 w-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent>
                {agents.map(agent => <DropdownMenuItem key={agent.id} onSelect={() => handleBulkAction({ type: 'assign', value: agent.name })}>{agent.name}</DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="gap-1">Etiqueta <Tag className="h-4 w-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent>
                {availableTags.map(tag => <DropdownMenuItem key={tag} className="capitalize" onSelect={() => handleBulkAction({ type: 'addTag', value: tag })}>{tag}</DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="gap-1">Estado <Archive className="h-4 w-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent>
                {(['open', 'pending', 'closed'] as Status[]).map(status => <DropdownMenuItem key={status} className="capitalize" onSelect={() => handleBulkAction({ type: 'status', value: status })}>{status}</DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>
            
            <Button variant="outline" size="icon" onClick={() => handleBulkAction({ type: 'delete' })}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>

          </div>
        ) : (
          <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Buscar cliente o etiqueta..." 
                  className="pl-10" 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="icon"><Filter className="h-4 w-4" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Filtrar por</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuSub>
                          <DropdownMenuSubTrigger>Canal</DropdownMenuSubTrigger>
                          <DropdownMenuSubContent>
                              {channelOptions.map(channel => (
                                  <DropdownMenuItem key={channel} onClick={() => setChannelFilter(channel)}>{channel}</DropdownMenuItem>
                              ))}
                          </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={clearFilters} className="text-red-500 focus:bg-red-50 focus:text-red-600 dark:focus:bg-red-900/40 dark:focus:text-red-400">Limpiar filtros</DropdownMenuItem>
                  </DropdownMenuContent>
              </DropdownMenu>
          </div>
        )}
        <Tabs value={statusFilter} onValueChange={(val) => onStatusFilterChange(val as any)}>
            <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="all">Todos</TabsTrigger>
                <TabsTrigger value="open">Abiertas</TabsTrigger>
                <TabsTrigger value="pending">Pendientes</TabsTrigger>
                <TabsTrigger value="closed">Cerradas</TabsTrigger>
            </TabsList>
        </Tabs>
      </div>
      <ScrollArea className="flex-1">
        <div className="flex flex-col gap-2 p-4 pt-0">
            {filteredConversations.length > 0 ? (
              filteredConversations.map((conv) => {
              return (
                  <div key={conv.id} className={cn(
                      "flex items-start gap-3 rounded-xl p-3 text-left text-sm transition-all w-full border-2",
                      selectedConversation?.id === conv.id ? "bg-accent border-accent" : "border-transparent",
                      conv.status === 'pending' && "animate-pulse-border"
                  )}>
                      <div className="flex items-center h-full pt-1">
                        <Checkbox 
                          id={`select-${conv.id}`}
                          checked={selectedIds.has(conv.id)}
                          onCheckedChange={(checked) => handleSelectOne(conv.id, checked as boolean)}
                        />
                      </div>
                      <button
                          onClick={() => onSelectConversation(conv)}
                          className={cn(
                              "flex-1 flex items-start gap-3 rounded-lg text-left",
                          )}
                          >
                          <ChannelIcon channel={conv.channel} />

                          <div className="flex-1">
                              <div className="flex items-start justify-between">
                              <p className="font-semibold">{conv.customerName}</p>
                              <StatusPill status={conv.status} />
                              </div>
                              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                                  <span>{conv.timestamp}</span>
                                  {conv.tags.map(tag => (
                                      <span key={tag} className="flex items-center gap-1">
                                          <span className="text-gray-300 dark:text-gray-700">•</span>
                                          <span className="capitalize">{tag}</span>
                                      </span>
                                  ))}
                              </div>
                              <p className="text-sm text-foreground mt-1 line-clamp-1">
                              {conv.lastMessage}
                              </p>
                              <div className="flex items-center justify-end mt-1">
                              <time className="text-xs text-muted-foreground font-semibold">{conv.agentName || 'Sin asignar'}</time>
                              </div>
                          </div>
                      </button>
                  </div>
              )
              })
            ) : (
              <div className="py-12 text-center text-muted-foreground">
                  <Mail className="mx-auto h-10 w-10 opacity-50" />
                  <h3 className="mt-4 text-lg font-semibold">Bandeja de entrada vacía</h3>
                  <p className="mt-1 text-sm">
                      No hay conversaciones que coincidan
                      <br/>
                      con los filtros actuales.
                  </p>
              </div>
            )}
        </div>
      </ScrollArea>
    </div>
  );
}
