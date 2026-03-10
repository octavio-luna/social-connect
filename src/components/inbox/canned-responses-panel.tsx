'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { PlusCircle, MoreHorizontal, Edit, Trash2, BookText } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useUser, useFirestore, useCollection, useDoc, useMemoFirebase, addDocumentNonBlocking, updateDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { CannedResponse } from '@/lib/types';
import { ScrollArea } from '@/components/ui/scroll-area';

export function CannedResponsesPanel() {
    const { user } = useUser();
    const firestore = useFirestore();
    const { toast } = useToast();

    // State for managing dialogs and forms
    const [dialogOpen, setDialogOpen] = useState(false);
    const [deleteAlertOpen, setDeleteAlertOpen] = useState(false);
    const [currentResponse, setCurrentResponse] = useState<Partial<CannedResponse> | null>(null);
    const [responseToDelete, setResponseToDelete] = useState<CannedResponse | null>(null);

    const userProfileDocRef = useMemoFirebase(() => user ? doc(firestore, 'users', user.uid) : null, [user, firestore]);
    const { data: userProfile } = useDoc<{ customerId: string }>(userProfileDocRef);

    const cannedResponsesCollectionRef = useMemoFirebase(() => {
        if (!user || !userProfile?.customerId) return null;
        return collection(firestore, 'customers', userProfile.customerId, 'agents', user.uid, 'cannedResponses');
    }, [user, userProfile, firestore]);

    const { data: responses, isLoading } = useCollection<CannedResponse>(cannedResponsesCollectionRef);

    const handleOpenDialog = (response?: CannedResponse) => {
        setCurrentResponse(response || { title: '', content: '' });
        setDialogOpen(true);
    };

    const handleSave = () => {
        if (!currentResponse || !currentResponse.title || !currentResponse.content || !cannedResponsesCollectionRef) {
            toast({ variant: 'destructive', title: 'Error', description: 'El título y el contenido son obligatorios.' });
            return;
        }

        const dataToSave = {
            title: currentResponse.title,
            content: currentResponse.content,
        };

        if (currentResponse.id) {
            // Update existing response
            const docRef = doc(cannedResponsesCollectionRef, currentResponse.id);
            updateDocumentNonBlocking(docRef, dataToSave);
            toast({ title: 'Respuesta Actualizada', description: 'Tu respuesta rápida ha sido guardada.' });
        } else {
            // Add new response
            addDocumentNonBlocking(cannedResponsesCollectionRef, dataToSave);
            toast({ title: 'Respuesta Creada', description: 'Tu nueva respuesta rápida está lista para usar.' });
        }
        setDialogOpen(false);
        setCurrentResponse(null);
    };
    
    const openDeleteAlert = (response: CannedResponse) => {
        setResponseToDelete(response);
        setDeleteAlertOpen(true);
    };

    const handleDelete = () => {
        if (!responseToDelete || !cannedResponsesCollectionRef) return;
        
        const docRef = doc(cannedResponsesCollectionRef, responseToDelete.id);
        deleteDocumentNonBlocking(docRef);

        toast({ variant: 'destructive', title: 'Respuesta Eliminada' });
        setDeleteAlertOpen(false);
        setResponseToDelete(null);
    };


    return (
        <>
            <CardHeader className="flex flex-row items-center justify-between">
                <div className="space-y-1">
                    <CardTitle className="flex items-center gap-2"><BookText className="h-5 w-5" /> Respuestas Rápidas</CardTitle>
                    <CardDescription>
                        Crea y gestiona tus atajos.
                    </CardDescription>
                </div>
                 <Button size="sm" onClick={() => handleOpenDialog()}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Crear
                </Button>
            </CardHeader>
            
            <CardContent className="p-0 flex-1 min-h-0">
                <ScrollArea className="h-full">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Título</TableHead>
                                <TableHead className="text-right">Acciones</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                Array.from({ length: 5 }).map((_, index) => (
                                    <TableRow key={index}>
                                        <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                        <TableCell className="text-right"><Skeleton className="h-8 w-8 ml-auto rounded-full" /></TableCell>
                                    </TableRow>
                                ))
                            ) : responses && responses.length > 0 ? (
                                responses.map((response) => (
                                    <TableRow key={response.id}>
                                        <TableCell className="font-medium max-w-xs truncate">
                                            <p className="truncate font-semibold">{response.title}</p>
                                            <p className="truncate text-xs text-muted-foreground">{response.content}</p>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem onClick={() => handleOpenDialog(response)}>
                                                        <Edit className="mr-2 h-4 w-4" />
                                                        Editar
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => openDeleteAlert(response)} className="text-destructive focus:text-destructive">
                                                        <Trash2 className="mr-2 h-4 w-4" />
                                                        Eliminar
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={2} className="text-center text-muted-foreground h-24">
                                        No hay respuestas.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </ScrollArea>
            </CardContent>
            
            {/* Dialog for Add/Edit */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{currentResponse?.id ? 'Editar' : 'Crear'} Respuesta Rápida</DialogTitle>
                        <DialogDescription>
                            Usa un título corto y fácil de recordar.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="title">Título</Label>
                            <Input
                                id="title"
                                value={currentResponse?.title || ''}
                                onChange={(e) => setCurrentResponse(prev => ({ ...prev, title: e.target.value }))}
                                placeholder="Ej: Saludo inicial"
                            />
                        </div>
                        <div className="space-y-2">
                             <Label htmlFor="content">Contenido de la Respuesta</Label>
                             <Textarea
                                id="content"
                                value={currentResponse?.content || ''}
                                onChange={(e) => setCurrentResponse(prev => ({ ...prev, content: e.target.value }))}
                                placeholder="Ej: ¡Hola! Gracias por contactar."
                                className="min-h-[120px]"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline">Cancelar</Button>
                        </DialogClose>
                        <Button onClick={handleSave}>Guardar Respuesta</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

             {/* AlertDialog for Delete Confirmation */}
            <AlertDialog open={deleteAlertOpen} onOpenChange={setDeleteAlertOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Esta acción no se puede deshacer. La respuesta rápida se eliminará permanentemente.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
                            Sí, eliminar
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}