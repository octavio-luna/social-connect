'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Link as LinkIcon } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';

export function ApiIntegrationGuide() {  
  return (
    <Alert className="mb-6 border-blue-500/50 text-blue-700 dark:text-blue-400 [&>svg]:text-blue-700 dark:[&>svg]:text-blue-400">
      <LinkIcon className="h-4 w-4" />
      <AlertTitle>Guía de Conexión (Paso a Paso para No-Desarrolladores)</AlertTitle>
      <AlertDescription>
        Conectar APIs de terceros requiere un backend seguro para proteger tus claves. Haz clic en la guía para ver los pasos simplificados para que tú mismo puedas hacerlo.
      </AlertDescription>
      <div className="mt-4">
        <Dialog>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              className="bg-transparent text-current hover:bg-blue-100/50 dark:hover:bg-blue-900/20"
            >
              Ver Guía de Conexión (Paso a Paso)
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl">
            <DialogHeader>
              <DialogTitle>
                Guía de Conexión (Paso a Paso para No-Desarrolladores)
              </DialogTitle>
              <DialogDescription>
                Entiendo que no eres desarrollador. Esta guía simplifica los pasos para conectar tus redes de forma segura. Requiere trabajo fuera de esta app, ¡pero es el camino correcto para un producto real!
              </DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[70vh] pr-6">
              <div className="prose prose-sm dark:prose-invert max-w-none space-y-6 py-4 text-sm">

                <div className="rounded-lg border border-primary/50 bg-primary/10 p-4">
                    <h3 className="text-lg font-semibold text-primary">Estrategia para Presupuestos Ajustados: Empieza Pequeño</h3>
                    <p className="mt-2">
                        El costo de un desarrollador puede ser alto. En lugar de contratar a alguien para construir todo, enfócate en una sola micro-tarea para empezar. Esto te permite obtener resultados reales con un presupuesto limitado.
                    </p>
                    <p className="mt-2 font-semibold">
                        Tu primera misión:
                    </p>
                    <p>
                        Usa la siguiente descripción para publicar un trabajo pequeño y de precio fijo en plataformas como Upwork o Fiverr. Pide a los desarrolladores que coticen únicamente para esta tarea:
                    </p>
                    <pre className="mt-2 whitespace-pre-wrap rounded-md bg-background/50 p-3 text-xs font-mono text-foreground">
                        <code className="block">**Tarea Específica: Crear Webhook para Facebook Messenger en Firebase**

- **Objetivo:** Crear una única Firebase Cloud Function en Node.js/TypeScript.
- **Función:** Debe actuar como un webhook para recibir mensajes de una página de Facebook.
- **Lógica:** La función debe verificar la petición de Meta, procesar el mensaje entrante y guardarlo en nuestra base de datos Firestore.
- **Entregable:** Un solo archivo de Cloud Function (index.ts) que podamos desplegar. La estructura de Firestore ya está definida y funcionando.</code>
                    </pre>
                     <p className="mt-2 text-xs text-primary/80">
                        Al definir el trabajo de esta manera, transformas un proyecto grande y costoso en una tarea pequeña y asequible. Una vez que una integración funcione, puedes reinvertir para activar la siguiente.
                    </p>
                </div>

                <Separator />

                <div>
                  <h3 className="text-lg font-semibold">
                    El Concepto Clave: ¿Por qué no puedo hacerlo por ti?
                  </h3>
                  <p>
                    Imagina que tu aplicación (lo que ves aquí) es una{' '}
                    <span className="font-bold">tienda</span>. Los mensajes de tus clientes son la mercancía valiosa. El{' '}
                    <span className="font-bold">banco</span> donde se guardan los mensajes es Firestore. Para conectar la tienda con el banco de forma segura, necesitas un{' '}
                    <span className="font-bold text-primary">
                      "camión blindado" (un backend)
                    </span>{' '}
                    que transporte los mensajes.
                  </p>
                  <p>
                    Yo puedo construir y decorar toda la tienda, pero no puedo construir el camión blindado por ti, porque este camión debe guardar las{' '}
                    <span className="font-bold text-destructive">
                      llaves secretas (API Keys)
                    </span>
                    . Por seguridad, esas llaves nunca pueden estar en la tienda (el frontend), donde alguien podría verlas. Deben estar en el camión blindado (el backend).
                  </p>
                  <p>
                    Construir este "camión blindado" se hace usando{' '}
                    <span className="font-semibold">
                      Firebase Cloud Functions
                    </span>
                    , que son pequeños programas que se ejecutan en la nube de Google. El proceso se hace fuera de este chat, en la consola de Firebase y con herramientas de programación.
                  </p>
                </div>

                <Separator />

                <div>
                  <h3 className="text-lg font-semibold">
                    Tu Misión: Construir el Puente
                  </h3>
                  <p>
                    Esta es una hoja de ruta simplificada. Sigue siendo un proceso técnico, pero te dará el mapa exacto de lo que se necesita.
                  </p>

                  <h4 className="mt-4 font-semibold">
                    Paso 1: Prepara tu Entorno (Instalación Única en tu PC)
                  </h4>
                  <ol className="mt-2 list-inside list-decimal space-y-2">
                    <li>
                      Instala{' '}
                      <a
                        href="https://nodejs.org/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-primary underline"
                      >
                        Node.js
                      </a>{' '}
                      (elige la versión "LTS"). Esto es como instalar el motor para tus herramientas.
                    </li>
                    <li>
                      Abre la terminal o línea de comandos de tu computadora y ejecuta este comando para instalar las herramientas de Firebase:
                      <pre className="mt-1 rounded-md bg-muted p-2 text-xs">
                        <code>npm install -g firebase-tools</code>
                      </pre>
                    </li>
                    <li>
                      En la carpeta de tu proyecto, crea una nueva carpeta llamada `functions`. Dentro, ejecuta `firebase login` y luego `firebase init functions`.
                    </li>
                  </ol>

                  <h4 className="mt-4 font-semibold">
                    Paso 2: Crea tu Primer "Trabajador" en la Nube (Cloud Function)
                  </h4>
                  <ol className="mt-2 list-inside list-decimal space-y-2">
                    <li>
                      Dentro de la carpeta `functions` que creaste, encontrarás un archivo llamado `index.js` o `index.ts`.
                    </li>
                    <li>
                      Este "trabajador" tiene dos tareas:{' '}
                      <strong>Recibir mensajes</strong> de Facebook y{' '}
                      <strong>Enviarlos</strong> desde tu app. Necesitarás un código que maneje esto. Es un código complejo que un desarrollador puede escribir en pocas horas.
                    </li>
                    <li>
                      Una vez escrito el código, lo "despliegas" (subes a la nube) con el comando:
                      <pre className="mt-1 rounded-md bg-muted p-2 text-xs">
                        <code>firebase deploy --only functions</code>
                      </pre>
                    </li>
                    <li>
                      Al desplegar, Firebase te dará una URL única para tu función. ¡Esa es la dirección de tu camión blindado!
                    </li>
                  </ol>

                  <h4 className="mt-4 font-semibold">
                    Paso 3: Conecta Facebook a tu "Trabajador"
                  </h4>
                  <ol className="mt-2 list-inside list-decimal space-y-2">
                    <li>
                      Ve a{' '}
                      <a
                        href="https://developers.facebook.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-primary underline"
                      >
                        Meta for Developers
                      </a>{' '}
                      y crea una nueva "App".
                    </li>
                    <li>
                      Añade los productos "Messenger" e "Instagram".
                    </li>
                    <li>
                      En la sección "Webhooks" de cada producto, Facebook te pedirá una{' '}
                      <strong>URL de Callback</strong>. Pega ahí la URL que Firebase te dio en el paso anterior.
                    </li>
                    <li>
                      También te pedirá un{' '}
                      <strong>Token de Verificación</strong>. Es una contraseña que tú inventas. Escríbela en Facebook y también en el código de tu Cloud Function para que coincidan.
                    </li>
                  </ol>
                </div>

                <Separator />

                <div>
                  <h3 className="text-lg font-semibold">Conclusión</h3>
                  <p>
                    Sé que esto parece mucho, y lo es. Es el trabajo de un desarrollador de backend. Sin embargo, esta guía te da el poder del conocimiento. Ahora puedes:
                  </p>
                  <ul className="mt-2 list-inside list-disc space-y-1">
                    <li>
                      Intentar seguir los tutoriales oficiales de Firebase y Meta con este mapa como guía.
                    </li>
                    <li>
                      O, si decides contratar a alguien, puedes mostrarle esta guía y decirle: "Necesito construir exactamente esto". Sabrás de qué hablar, qué pedir y podrás negociar un mejor precio para una tarea muy específica.
                    </li>
                  </ul>
                </div>
              </div>
            </ScrollArea>
            <DialogFooter>
              <DialogClose asChild>
                <Button>Entendido</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Alert>
  );
}
