'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Rocket, LayoutDashboard, Mailbox, MessageSquare, Users, Hash, Settings, ArrowLeft, ArrowRight } from 'lucide-react';

interface GuidedTourProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const tourSteps = [
    {
        icon: Rocket,
        title: '¡Bienvenido a Social Connect!',
        content: 'Este es un tour rápido para mostrarte las características principales. Usa las flechas para navegar y empecemos este viaje para dominar tu comunicación omnicanal.',
    },
    {
        icon: LayoutDashboard,
        title: 'Tu Dashboard',
        content: 'Aquí obtienes una vista de pájaro de todo tu negocio. Monitoriza conversaciones, satisfacción del cliente (CSAT), y el rendimiento de tus agentes en tiempo real.',
    },
    {
        icon: Mailbox,
        title: 'Inbox Omnicanal',
        content: 'El corazón de Social Connect. Gestiona todos los mensajes de WhatsApp, Facebook, Instagram y más en una sola bandeja de entrada unificada. ¡Se acabaron las pestañas!',
    },
    {
        icon: MessageSquare,
        title: 'Gestión de Comentarios',
        content: 'No dejes que ningún comentario se pierda. Responde a los comentarios de tus publicaciones de Facebook e Instagram directamente desde esta sección y fomenta la interacción.',
    },
    {
        icon: Users,
        title: 'Administración de Agentes',
        content: 'Invita a los miembros de tu equipo, asigna roles, establece horarios de trabajo y supervisa su puntualidad. Todo lo que necesitas para gestionar a tu equipo de soporte.',
    },
    {
        icon: Hash,
        title: 'Chat Interno',
        content: 'La comunicación en equipo es clave. Usa los canales y mensajes directos para colaborar, resolver dudas y mantener a todo el equipo sincronizado sin salir de la app.',
    },
    {
        icon: Settings,
        title: 'Ajustes de Cuenta',
        content: 'Personaliza tu experiencia. Cambia el nombre de tu empresa, tu foto de perfil, los colores del chat y gestiona tu plan y facturación desde aquí.',
    },
];

export function GuidedTour({ open, onOpenChange }: GuidedTourProps) {
  const [currentStep, setCurrentStep] = useState(0);

  const handleFinish = () => {
    sessionStorage.removeItem('sconnect_just_registered');
    onOpenChange(false);
  };
  
  const handleNext = () => {
      if (currentStep < tourSteps.length - 1) {
          setCurrentStep(currentStep + 1);
      }
  };
  
  const handlePrev = () => {
      if (currentStep > 0) {
          setCurrentStep(currentStep - 1);
      }
  };
  
  const step = tourSteps[currentStep];

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) handleFinish(); }}>
      <DialogContent className="max-w-md p-0 overflow-hidden" onInteractOutside={(e) => e.preventDefault()}>
        <div className="flex h-[420px] flex-col justify-between items-center p-8 text-center">
            <div className="flex flex-col items-center">
                <div className="p-3 bg-primary/10 rounded-full mb-4">
                    <step.icon className="h-8 w-8 text-primary" />
                </div>
                <DialogHeader className="mb-2">
                    <DialogTitle className="text-2xl font-bold">{step.title}</DialogTitle>
                </DialogHeader>
                <p className="text-muted-foreground text-base leading-relaxed">{step.content}</p>
            </div>
            {currentStep === 0 && (
                <Card className="bg-primary/10 border-primary/20 w-full mt-4">
                    <CardContent className="p-3 text-center">
                        <p className="font-bold text-primary text-sm">¡Has activado una prueba de 7 días del Plan PRO!</p>
                        <p className="text-xs text-primary/80 mt-1">Explora todas las funciones sin límites.</p>
                    </CardContent>
                </Card>
            )}
        </div>
        <DialogFooter className="border-t p-4 flex-row justify-between items-center">
          <div>
            <Button variant="outline" onClick={handlePrev} className={currentStep === 0 ? 'invisible' : ''}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Anterior
            </Button>
          </div>
          <div className="text-sm font-semibold text-muted-foreground">
            Paso {currentStep + 1} de {tourSteps.length}
          </div>
          <div>
            {currentStep < tourSteps.length - 1 ? (
                 <Button onClick={handleNext}>
                    Siguiente
                    <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
            ) : (
                <Button onClick={handleFinish}>¡A trabajar!</Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
