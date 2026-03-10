# Auditoría Técnica Pre-Producción de Social Connect

## Resumen Ejecutivo

**Estado General:** El proyecto Social Connect es un prototipo funcional de alta fidelidad con una interfaz de usuario bien desarrollada y una estructura de datos sólida en Firestore. La base del frontend y la experiencia de usuario son excelentes.

**Riesgo Principal (Crítico):** La lógica de negocio más sensible, incluyendo el **sistema de créditos, la facturación y la compra de add-ons**, está actualmente **simulada en el frontend**. Esto significa que no es segura, no es persistente entre sesiones de manera fiable y no puede procesar transacciones reales.

**Recomendación Clave:** Antes de lanzar a clientes reales, es **mandatorio migrar toda la lógica de negocio crítica a un backend seguro**, utilizando **Firebase Cloud Functions**. Las reglas de seguridad actuales no son suficientes para proteger lógicas complejas como el débito de créditos.

---

## Auditoría Detallada por Área

### 1. Lógica de Negocio

-   **Sistema de Créditos:**
    -   **Estado Actual:** La deducción y gestión de créditos se simula en `dashboard/page.tsx` usando el estado de React (`useState`) y `localStorage`. No hay un descuento real en la base de datos por el uso.
    -   **Riesgo (CRÍTICO):** Los saldos de créditos no son fiables. Pueden ser manipulados por el usuario, no se sincronizan entre dispositivos y se reinician al limpiar la caché del navegador.
    -   **Recomendación:** Crear una Cloud Function `consumeCredit` que acepte el ID del cliente y el tipo de canal. Esta función debe ejecutarse dentro de una **Transacción de Firestore** para leer el saldo actual, validar los límites (total y de WA) y escribir el nuevo saldo de forma atómica. El frontend solo llamaría a esta función en lugar de modificar el estado localmente.

-   **Add-ons y Cancelaciones:**
    -   **Estado Actual:** La lógica de compra y la ventana de cancelación de 24 horas se gestionan en `settings/page.tsx` usando `localStorage` y `Date.now()`.
    -   **Riesgo (CRÍTICO):** Un usuario podría manipular la fecha de su sistema o los datos en `localStorage` para cancelar un add-on fuera de la ventana permitida. La lógica no está respaldada por una autoridad central y segura.
    -   **Recomendación:** La compra de un add-on debe ser gestionada por una Cloud Function que registre la transacción con un `serverTimestamp` en Firestore. La lógica de cancelación también debe ser una Cloud Function que verifique la fecha del servidor antes de procesar un reembolso.

### 2. Firestore & Backend

-   **Transacciones Atómicas y Race Conditions:**
    -   **Estado Actual:** El código utiliza escrituras directas (`updateDocumentNonBlocking`). No se usan transacciones de Firestore.
    -   **Riesgo (ALTO):** Si dos agentes intentan consumir un crédito del mismo cliente simultáneamente, se producirá una "race condition" donde solo una de las dos deducciones se registrará correctamente, llevando a un saldo de créditos incorrecto.
    -   **Recomendación:** Como se mencionó, usar **Transacciones de Firestore** (`runTransaction`) para cualquier operación que lea y luego escriba un valor, como los contadores de créditos.

-   **Ciclos de Facturación:**
    -   **Estado Actual:** No existe lógica para reiniciar los créditos mensuales automáticamente.
    -   **Riesgo (CRÍTICO):** Los planes no se renovarán, y los clientes no recibirán sus créditos correspondientes al inicio de cada mes, rompiendo el modelo de negocio.
    -   **Recomendación:** Implementar una **Cloud Function programada (Scheduled Function)** que se ejecute una vez al mes. Esta función recorrerá todos los documentos de `customers` y reiniciará sus contadores de `totalCreditsMonthly` y `waCapMonthly` según su plan.

-   **Índices de Firestore:**
    -   **Estado Actual:** El proyecto usa consultas que requerirán índices compuestos (ej: en `agents/page.tsx` para `pendingInvites`).
    -   **Riesgo (BAJO):** En producción, las consultas fallarán y registrarán un error en la consola con un enlace para crear el índice requerido. No es un bloqueante, pero es una tarea necesaria.
    -   **Recomendación:** Después del despliegue, ejecutar todas las consultas de la aplicación al menos una vez y seguir los enlaces de error en la consola del navegador para crear los índices que Firestore sugiera.

### 3. Seguridad

-   **Firestore Rules:**
    -   **Estado Actual:** Las reglas validan bien la propiedad de los documentos (un usuario solo puede ver/editar los datos de su propia compañía).
    -   **Riesgo (CRÍTICO):** Las reglas son demasiado permisivas en las escrituras. Por ejemplo, `allow update` en `/customers/{customerId}` permite a un administrador de cliente escribir CUALQUIER valor en su propio documento. Un usuario malicioso podría modificar la petición del frontend para darse a sí mismo `totalCreditsAvailable: 1000000`, y las reglas actuales lo permitirían.
    -   **Recomendación:**
        1.  **Principio de Mínimo Privilegio:** Eliminar los permisos de `update` directos del cliente para campos sensibles (como los créditos).
        2.  **Validación en Funciones:** Forzar a que todas las modificaciones de créditos se realicen a través de la Cloud Function `consumeCredit` mencionada anteriormente. Las reglas de seguridad solo deben permitir la escritura en la colección de `customers` desde el contexto de un servidor autenticado (Cloud Functions), no desde el cliente.

### 4. Frontend

-   **Feature Gating por Plan:**
    -   **Estado Actual:** La ocultación de funciones se basa en el estado del plan cargado en el cliente (`layout.tsx`).
    -   **Riesgo (BAJO):** Un usuario podría manipular el estado local para ver la UI de una función no permitida. Sin embargo, si el backend y las reglas de seguridad están bien implementados, cualquier intento de *usar* esa función fallaría. Es un riesgo de consistencia de UI, no de seguridad.
    -   **Recomendación:** La implementación actual es aceptable para un MVP, siempre que la seguridad real se aplique en el backend/reglas.

-   **Estados de Carga y Vacíos:**
    -   **Estado Actual:** El uso de componentes `Skeleton` y la gestión de estados de carga/vacío está bien implementado en toda la aplicación.
    -   **Recomendación:** Mantener esta buena práctica.

### 5. Pagos (Stripe)

-   **Estado Actual:** **No existe integración con un procesador de pagos.** Las compras son 100% simuladas.
-   **Riesgo (CRÍTICO):** La aplicación no puede recibir dinero.
-   **Recomendación:**
    1.  Integrar el SDK de Stripe.
    2.  Crear Cloud Functions para manejar los webhooks de Stripe (ej: `payment_intent.succeeded`).
    3.  Implementar la lógica de "Idempotencia" para que si un webhook de Stripe se recibe varias veces, los créditos solo se otorguen una vez. Esto se logra guardando el ID del evento de Stripe y verificando si ya ha sido procesado.
    4.  Utilizar las Cloud Functions para crear las sesiones de pago de Stripe. El cliente nunca debe manejar claves secretas.

### 6. Rendimiento

-   **Consultas y Listeners:**
    -   **Estado Actual:** La aplicación usa listeners en tiempo real (`useCollection`) que cargan colecciones enteras (ej: `customers` en `admin/page.tsx`, conversaciones en `inbox/inbox-layout.tsx`).
    -   **Riesgo (MEDIO):** A medida que la cantidad de datos crezca, esto se volverá lento y costoso. Cargar 1,000 conversaciones o clientes a la vez degradará significativamente el rendimiento.
    -   **Recomendación:** Implementar **paginación** en todas las listas principales. En lugar de `useCollection` para toda la colección, usar `query` con `limit()` y `startAfter()` para cargar los datos en lotes (ej: de 20 en 20).

### 7. Errores y Logs

-   **Estado Actual:** El sistema de `FirebaseErrorListener` es excelente para depuración en desarrollo. Sin embargo, no hay un sistema formal para el logging de errores en producción.
-   **Riesgo (MEDIO):** Será difícil diagnosticar problemas que los usuarios encuentren en producción sin un sistema de registro de errores centralizado.
-   **Recomendación:** Integrar un servicio de logging como Sentry, LogRocket, o usar el propio sistema de Logging de Google Cloud. En cada bloque `catch` dentro de las Cloud Functions, registrar el error detallado antes de enviar una respuesta genérica al usuario.

### 8. Experiencia de Producción

-   **Conexión y APIs Externas:**
    -   **Estado Actual:** El SDK de Firestore maneja la conectividad offline de forma transparente, lo cual es una gran ventaja. No hay manejo de fallos para APIs externas (Stripe, WhatsApp) porque no están integradas.
    -   **Riesgo (ALTO):** Sin un manejo de errores robusto para las APIs externas, la aplicación puede fallar de maneras inesperadas (ej: se realiza un cobro pero los créditos no se asignan porque la API de WhatsApp falló al registrar algo).
    -   **Recomendación:** Al implementar las Cloud Functions, usar bloques `try/catch` extensivos y diseñar flujos de reintento (con colas de tareas de Firebase, si es necesario) para operaciones que no pueden fallar, como la asignación de créditos después de un pago confirmado.

---

## Plan de Acción Priorizado

### Fase 1: Crítico (Bloqueante para el Lanzamiento)

1.  **Backend para Créditos:**
    -   [X] Crear una Cloud Function `consumeCredit` con transacción de Firestore.
    -   [X] Modificar el frontend para que llame a esta función en lugar de simular la deducción.
2.  **Reforzar Reglas de Seguridad:**
    -   [X] Eliminar permisos de escritura directa del cliente a los contadores de `customers` y otros documentos sensibles. Forzar que estas operaciones pasen por Cloud Functions.
3.  **Integración de Pagos:**
    -   [X] Crear Cloud Functions para generar sesiones de pago de Stripe.
    -   [X] Crear una Cloud Function para escuchar el webhook `payment_intent.succeeded` de Stripe y asignar créditos/add-ons de forma idempotente.
4.  **Lógica de Renovación Mensual:**
    -   [X] Crear una Cloud Function programada para reiniciar los créditos de los clientes cada mes.

### Fase 2: Alto (Recomendado Antes del Lanzamiento)

1.  **Paginación:**
    -   [ ] Implementar paginación en la lista de conversaciones del Inbox.
    -   [ ] Implementar paginación en la lista de clientes del panel de Admin.
2.  **Manejo de Errores de API:**
    -   [ ] En las Cloud Functions, añadir `try/catch` robustos al interactuar con APIs externas.

### Fase 3: Post-Lanzamiento / Mejora de Calidad

1.  **Creación de Índices:**
    -   [ ] Desplegar y ejecutar las consultas para que Firebase sugiera los índices necesarios. Crearlos desde la consola de Firebase.
2.  **Logging en Producción:**
    -   [ ] Integrar un servicio de monitoreo de errores y registrar las fallas importantes que ocurran en el backend.