# Social Connect - Plan de Ejecución para Producción

Este documento contiene el plan de acción detallado para migrar la aplicación de un prototipo a un entorno de producción seguro y escalable. Para un checklist de lanzamiento más amplio que cubre aspectos de negocio, seguridad y operaciones, consulta `LAUNCH_CHECKLIST.md`.

---

### 1. Checklist de Verificación Pre-Despliegue

Antes de ejecutar cualquier comando, asegúrate de que estos archivos y funciones existen y contienen la lógica de backend implementada:

-   **`functions/src/index.ts`**: Debe exportar:
    -   `consumeCredit` (Callable)
    -   `purchaseAddon` (Callable)
    -   `cancelAddon` (Callable)
    -   `createCheckoutSession` (Callable)
    -   `stripeWebhook` (HTTP Request)
    -   `resetMonthlyCredits` (Scheduled/PubSub)
    -   `runResetNowForAdmin` (Callable, para pruebas)
-   **`functions/package.json`**: Debe incluir en `dependencies`:
    -   `firebase-admin`
    -   `firebase-functions`
    -   `stripe`
    -   `dotenv`
-   **`firestore.rules`**: Debe contener las reglas de seguridad de producción que prohíben al cliente modificar campos sensibles.
-   **Esquema de Firestore**: El código y las reglas deben ser consistentes con estas colecciones (que se crearán automáticamente):
    -   `/customers/{customerId}/creditEvents/{eventId}`
    -   `/customers/{customerId}/addonPurchases/{purchaseId}`
    -   `/stripeEventsProcessed/{eventId}`

### 2. Orden de Implementación Recomendado

Sigue este orden estricto para minimizar riesgos:

1.  **Fase 0: Entorno Local (OBLIGATORIO)**: Instala dependencias y configura tus variables de entorno locales.
2.  **Fase A: Configuración de Producción (Secrets)**: Configura los `secrets` de Stripe en el entorno de producción de Firebase.
3.  **Fase B: Seguridad (Crítica)**: Despliega `firestore.rules`.
4.  **Fase C: Backend Core**: Despliega todas las Cloud Functions.
5.  **Fase D: Frontend**: Despliega la aplicación Next.js con las llamadas a las nuevas funciones.
6.  **Fase E: Verificación Final**: Ejecuta las pruebas obligatorias en el entorno desplegado.

### 3. Comandos Exactos (Firebase CLI)

**Paso 0: Seleccionar el Proyecto Correcto y Configurar Entorno**

1.  Para evitar desplegar en el proyecto equivocado, ejecuta y selecciona tu proyecto de producción:
    ```bash
    firebase use
    ```

2.  Instala las dependencias de las funciones:
    ```bash
    cd functions
    npm install
    ```

3.  Crea un archivo para tus claves locales (este archivo **NUNCA** debe subirse a Git):
    ```bash
    touch .env
    ```
    **IMPORTANTE:** Asegúrate de que tu archivo `.gitignore` principal contenga la línea `functions/.env`.

4.  Abre el archivo `functions/.env` y añade tus claves de **PRUEBA** de Stripe:
    ```
    STRIPE_API_KEY=sk_test_...
    STRIPE_WEBHOOK_SECRET=whsec_...
    APP_URL=http://localhost:3000
    ```

5.  Vuelve al directorio raíz:
    ```bash
    cd ..
    ```

**Paso 1: Configurar Secrets de Stripe en Producción (Fase A)**

Estos secretos se inyectan de forma segura en tu entorno de producción. **Nunca los subas a tu código.**

1.  En tu terminal, ejecuta los siguientes comandos. Se te pedirá que pegues cada clave secreta.
    ```bash
    # Se te pedirá que pegues tu clave secreta de Stripe (sk_live_... o sk_test_...).
    firebase functions:secrets:set STRIPE_API_KEY

    # Se te pedirá que pegues tu secreto de firma del endpoint del webhook (whsec_...).
    firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
    ```

2.  Para verificar qué versión de un secreto está activa, usa:
    ```bash
    firebase functions:secrets:versions STRIPE_API_KEY
    ```

**Paso 2: Desplegar Reglas y Funciones (Fase B y C)**

```bash
# Fase B: Desplegar SOLO las reglas de seguridad
firebase deploy --only firestore:rules

# Fase C: Desplegar SOLO las Cloud Functions
firebase deploy --only functions
```

**Paso 3: Probar con Emuladores (Recomendado)**

```bash
# Inicia los emuladores para Functions y Firestore.
# El emulador de funciones leerá automáticamente tu archivo functions/.env.
firebase emulators:start --only functions,firestore
```
La URL de tu webhook en el emulador será: `http://127.0.0.1:5001/<YOUR_PROJECT_ID>/us-central1/stripeWebhook`.

### 4. Lista de Pruebas Obligatorias (Fase E)

#### Pruebas de `consumeCredit`
1.  **Consumo exitoso:** Desde la UI, consume un crédito. Verifica que `totalCreditsAvailable` disminuye y se crea un log en `creditEvents`.
2.  **Saldo insuficiente:** En Firestore, establece `totalCreditsAvailable` a 0. Intenta consumir. Espera un error `failed-precondition` en la UI y que el saldo se mantenga en 0.
3.  **Límite de WA alcanzado:** Establece `waCapMonthly` igual a `waCreditsUsedMonth`. Intenta consumir un crédito de WhatsApp. Espera un error `failed-precondition`.
4.  **Concurrencia (Saldo 1):** Establece el saldo en 1. En dos pestañas del navegador, intenta consumir el crédito simultáneamente. **Resultado esperado:** Una operación tiene éxito (saldo final 0), la otra falla con `failed-precondition`. El saldo nunca debe ser negativo.

#### Pruebas de Reglas de Seguridad
5.  **Hackeo de Créditos (Update):** En la consola del navegador, usa `updateDoc` para intentar cambiar `totalCreditsAvailable`. Espera un error `PERMISSION_DENIED`.
6.  **Llamada a `consumeCredit` permitida:** Asegúrate de que, aunque la prueba anterior falle, la llamada a la función `consumeCredit` desde la UI (que hiciste en la prueba 1) sí funciona. Esto prueba que el cliente no puede escribir pero sí puede llamar a la función.

#### Pruebas de Add-ons
7.  **Compra de Add-on:** Compra un "Agente Extra". Verifica que `extraAgents` se incrementa y se crea un documento en `addonPurchases`.
8.  **Cancelación exitosa (24h):** Cancela el add-on recién comprado. Verifica que `status` cambia a `refunded` y `extraAgents` se revierte.
9.  **Cancelación fallida (>24h):** Edita `purchaseDate` en Firestore para que tenga más de 24 horas. Intenta cancelar desde la UI. Espera un error `failed-precondition`.

#### Pruebas de Stripe y Webhooks
10. **Creación de Sesión de Pago:** Intenta comprar un plan desde la UI. Verifica que eres redirigido a una página de checkout de Stripe.
11. **Webhook Exitoso (Test Real y Seguro):**
    a. Inicia los emuladores: `firebase emulators:start --only functions,firestore`
    b. En otra terminal, instala la CLI de Stripe y ejecuta:
       ```bash
       # Redirige los eventos de Stripe a tu webhook local.
       stripe listen --forward-to http://127.0.0.1:5001/<YOUR_PROJECT_ID>/us-central1/stripeWebhook
       ```
    c. En una tercera terminal, dispara un evento de prueba **CON METADATA**:
       ```bash
       # Reemplaza <ID_DE_UN_USUARIO_DE_PRUEBA> con el UID real de un usuario de tu emulador.
       stripe trigger checkout.session.completed --add "checkout.session:metadata[firebaseUID]=<ID_DE_UN_USUARIO_DE_PRUEBA>"
       ```
    d. Verifica que los créditos/plan se asignan en el emulador de Firestore y que no hay errores en los logs del emulador de funciones.
12. **Idempotencia de Webhook (Consistencia):** Vuelve a ejecutar `stripe trigger` con el mismo comando anterior varias veces. Verifica en los logs de funciones que aparece el mensaje "Event already processed" y que los créditos **NO** se vuelven a aplicar. El saldo debe ser consistente.
13. **Verificación de Firma Fallida:** Envía una petición `curl` simple a la URL de tu webhook (sin la firma de Stripe). Espera una respuesta `400 Bad Request`.

#### Pruebas de Funciones Programadas y de Admin
14. **Reseteo Mensual (Admin):** Como usuario administrador, ejecuta la función `runResetNowForAdmin` (ya sea desde un botón en tu UI o una herramienta de desarrollo). Verifica que los contadores se resetean correctamente.
15. **Seguridad de Reseteo (No-Admin):** Como usuario normal (no admin), intenta ejecutar `runResetNowForAdmin`. Espera un error `permission-denied`.

### 5. Qué Revisar en las Consolas

-   **Logs del Emulador de Funciones**: Busca errores (`console.error`), logs de éxito y mensajes como "Event already processed".
-   **UI del Emulador de Firestore**: (Ej: `http://localhost:4000`) Observa las actualizaciones de datos en tiempo real.
-   **Terminal de `stripe listen`**: Busca eventos con código `200` (éxito). Si ves errores (4xx, 5xx), revisa los logs de tu función.
-   **Google Cloud Logging**: Para producción, ve a Google Cloud Console > Logging > Logs Explorer y filtra por "Cloud Function" para ver logs detallados.

### 6. Rollback Rápido (Plan de Contingencia)

Si algo sale catastróficamente mal después de un despliegue:

1.  **Desactivar Webhook de Stripe:** En el Dashboard de Stripe, ve a `Desarrolladores > Webhooks` y deshabilita el endpoint. Esto detiene inmediatamente cualquier procesamiento de pagos.
2.  **Revertir Reglas de Seguridad:** Si tienes una versión anterior de `firestore.rules` guardada, despliégala inmediatamente:
    ```bash
    firebase deploy --only firestore:rules
    ```
3.  **Revertir Cloud Functions:** El rollback de funciones no es directo. La forma más rápida es tener una copia de tu código funcional anterior en otra rama de Git, hacer checkout y volver a desplegar:
    ```bash
    git checkout <rama_estable_anterior>
    firebase deploy --only functions
    ```
    Si no usas Git, ten una copia de seguridad manual de tu carpeta `functions`.

### 7. GO / NO-GO Checklist de Lanzamiento

| Criterio | Estado |
| :--- | :--- |
| **¿Se completaron con éxito todas las 15 pruebas obligatorias?** | \[ \] |
| **¿La lógica de créditos/add-ons se ejecuta 100% en backend?** | \[ \] |
| **¿La integración con Stripe (modo prueba) funciona end-to-end?** | \[ \] |
| **¿La idempotencia de webhooks está verificada y es consistente?**| \[ \] |
| **¿La función de reseteo manual está protegida y funciona?** | \[ \] |
| **¿No hay errores `permission-denied` en logs o consolas?** | \[ \] |

**Decisión:** Si todas las respuestas son **SÍ**, tienes **GO** para el lanzamiento. El último paso es cambiar las claves de Stripe de `test` a `live` en los secrets de Firebase y actualizar la URL del webhook en Stripe para que apunte a tu función de producción.
