# Checklist de Lanzamiento SaaS: Social Connect

Este documento es el checklist maestro para el lanzamiento de Social Connect a clientes reales. Está diseñado para asegurar que cubrimos todos los frentes críticos desde una perspectiva de negocio, seguridad y operaciones.

---

### 1. Seguridad

| Checklist | Prioridad | ¿Por qué es importante? | Riesgo si no se hace |
| :--- | :--- | :--- | :--- |
| **Revisión final de Reglas de Firestore** | `MUST HAVE` | Es la primera línea de defensa. Asegura que un cliente NO pueda ver/escribir datos de otro. | **CRÍTICO:** Fuga de datos de clientes, pérdida total de confianza, potenciales problemas legales. |
| **Secrets/API Keys en `backend-only`** | `MUST HAVE` | Las claves de Stripe y otras APIs NUNCA deben estar en el código del frontend. Deben estar en Firebase Secrets. | **CRÍTICO:** Robo de claves, cargos fraudulentos, acceso no autorizado a servicios de terceros a tu nombre. |
| **Validación de Roles en Backend** | `MUST HAVE` | Todas las funciones "solo para admins" (como `runResetNowForAdmin`) deben verificar el rol del usuario en el backend. | Un usuario normal podría ejecutar acciones administrativas, afectando a toda la base de clientes. |
| **Dependencias sin Vulnerabilidades** | `SHOULD HAVE` | Librerías de npm desactualizadas pueden tener agujeros de seguridad conocidos. `npm audit` es tu amigo. | Exposición a vulnerabilidades conocidas (ej. XSS) que pueden comprometer los datos de tus usuarios. |
| **Protección de Endpoints de Webhook** | `MUST HAVE` | Validar la firma de Stripe en el webhook (`stripeWebhook`) para asegurar que solo Stripe puede enviarte eventos. | Cualquiera podría simular un pago exitoso y obtener acceso a un plan de pago sin haber pagado. |
| **Política de Contraseñas Seguras (Firebase Auth)** | `SHOULD HAVE` | Configurar requisitos mínimos de contraseña en Firebase Authentication. | Cuentas de usuario débiles pueden ser fácilmente comprometidas por ataques de fuerza bruta. |

---

### 2. Pagos y Facturación (Stripe)

| Checklist | Prioridad | ¿Por qué es importante? | Riesgo si no se hace |
| :--- | :--- | :--- | :--- |
| **Cambiar a Claves `live` de Stripe** | `MUST HAVE` | Para procesar pagos reales. Las claves `test` no cobran dinero real. | No podrás cobrar a tus clientes. El negocio no genera ingresos. |
| **Configurar Productos y Precios en Stripe** | `MUST HAVE` | Tu `priceId` en el código debe corresponder a un producto y precio real en tu dashboard de Stripe. | Los checkouts fallarán porque Stripe no sabrá qué estás intentando vender. |
| **Webhook de Producción Configurado** | `MUST HAVE` | El endpoint del webhook en Stripe debe apuntar a la URL de tu Cloud Function de producción, no a la del emulador. | Los pagos se procesarán, pero tu app NUNCA se enterará, y los clientes no recibirán los créditos/plan que pagaron. |
| **Manejo de Impuestos (Básico)** | `SHOULD HAVE` | Configurar Stripe Tax (o equivalente) para calcular impuestos básicos según la región del cliente. | Problemas fiscales. Puedes estar cobrando de menos y deberás pagar la diferencia de tu bolsillo. |
| **Notificaciones de Pagos Fallidos (Dunning)** | `SHOULD HAVE` | Configurar en Stripe el reintento automático y notificaciones por email cuando una tarjeta de suscripción falla. | Pérdida de clientes (churn) involuntaria. Un cliente puede perder su suscripción por un error de tarjeta, no porque quisiera cancelar. |
| **Facturas y Recibos por Email** | `MUST HAVE` | Asegurarte de que Stripe está configurado para enviar recibos por email después de cada pago exitoso. | Mala experiencia para el cliente. Los negocios necesitan recibos para su contabilidad. Es un requisito básico. |

---

### 3. Infraestructura y Backend

| Checklist | Prioridad | ¿Por qué es importante? | Riesgo si no se hace |
| :--- | :--- | :--- | :--- |
| **Plan de Firebase en "Blaze" (Pago por uso)** | `MUST HAVE` | El plan gratuito "Spark" no permite Cloud Functions que hagan llamadas a APIs externas (como Stripe). | **CRÍTICO:** Tus funciones de pago y otras funciones clave simplemente no se ejecutarán. La aplicación estará rota. |
| **Región de Cloud Functions Definida** | `MUST HAVE` | Elegir una región cercana a la mayoría de tus usuarios para minimizar la latencia. | Tiempos de respuesta lentos en la aplicación, lo que resulta en una mala experiencia de usuario. |
| **Variables de Entorno/Secrets Verificadas** | `MUST HAVE` | Doble-chequear que las funciones tienen acceso a los secrets de Stripe en el entorno de producción. | Las funciones fallarán silenciosamente (o con errores en logs) porque no pueden autenticarse con las APIs. |
| **Timeout de Cloud Functions Ajustado** | `SHOULD HAVE` | Funciones que llaman a APIs externas (como Stripe) pueden necesitar un timeout mayor al default (ej. 60s -> 120s). | La función puede terminar antes de que Stripe responda, resultando en operaciones incompletas y inconsistencia de datos. |

---

### 4. Datos y Backups

| Checklist | Prioridad | ¿Por qué es importante? | Riesgo si no se hace |
| :--- | :--- | :--- | :--- |
| **Backups Automáticos de Firestore** | `MUST HAVE` | Habilitar los backups diarios automáticos en la consola de Google Cloud para tu base de datos Firestore. | **CRÍTICO:** Si borras datos accidentalmente o sufres un ataque, podrías perder TODOS los datos de tus clientes para siempre. |
| **Plan de Retención de Backups** | `SHOULD HAVE` | Definir por cuánto tiempo se guardan los backups (ej. 7 días, 30 días). | Un backup de un solo día no te protege de errores que no descubres inmediatamente. |
| **Prueba de Restauración (simulada)** | `NICE TO HAVE` | Realizar una prueba de restauración de un backup a un proyecto de Firebase de *staging/prueba* (NO en producción). | No saber cómo restaurar un backup en un momento de pánico es una receta para el desastre y errores costosos. |

---

### 5. Monitoreo y Logging

| Checklist | Prioridad | ¿Por qué es importante? | Riesgo si no se hace |
| :--- | :--- | :--- | :--- |
| **Alertas de Errores en Cloud Functions** | `MUST HAVE` | Configurar alertas en Google Cloud Logging/Monitoring para que te notifiquen por email si una función crítica (como `stripeWebhook`) falla repetidamente. | Un error silencioso podría estar impidiendo que nuevos clientes se registren o paguen, y no te darías cuenta por días. |
| **Logging Estructurado en Funciones** | `MUST HAVE` | Asegurarse de que los logs incluyan IDs relevantes (`customerId`, `eventId`) para poder rastrear una operación fallida. | Cuando un cliente reporte un problema, será casi imposible encontrar el error específico entre miles de logs genéricos. |
| **Monitoreo de Uso de Firestore/Functions** | `SHOULD HAVE` | Revisar los paneles de uso en la consola de Firebase para entender tus costos y detectar patrones anómalos. | Puedes recibir una factura inesperadamente alta si una consulta mal diseñada está haciendo millones de lecturas. |
| **Servicio Externo de Monitoreo (Sentry/LogRocket)** | `NICE TO HAVE` | Integrar un servicio que capture errores del frontend y grabe sesiones de usuario para depuración. | Muy difícil reproducir y solucionar bugs que solo le ocurren a ciertos usuarios en ciertos navegadores/dispositivos. |

---

### 6. Experiencia de Usuario en Producción

| Checklist | Prioridad | ¿Por qué es importante? | Riesgo si no se hace |
| :--- | :--- | :--- | :--- |
| **Dominio Personalizado Configurado** | `MUST HAVE` | Conectar tu dominio (ej. `app.tuempresa.com`) a Firebase Hosting/App Hosting. | Parecerás poco profesional. Nadie paga por un servicio en una URL tipo `*.firebaseapp.com`. |
| **Certificado SSL Activo** | `MUST HAVE` | Firebase lo provee automáticamente, pero hay que verificar que el candado verde/seguro aparezca en el navegador. | Los navegadores mostrarán advertencias de "Sitio no seguro", espantando a los clientes. |
| **Emails Transaccionales (Básico)** | `SHOULD HAVE` | Configurar un servicio (ej. SendGrid, Postmark) para emails de bienvenida, reseteo de contraseña, etc., en lugar de los emails por defecto de Firebase. | Los emails por defecto de Firebase son genéricos y a menudo terminan en spam. |
| **Página de Estado (Status Page)** | `NICE TO HAVE` | Un servicio que informe a los usuarios si tu app está caída o experimentando problemas. | Durante una caída, recibirás una avalancha de tickets de soporte. Una página de estado comunica proactivamente. |

---

### 7. Soporte al Cliente

| Checklist | Prioridad | ¿Por qué es importante? | Riesgo si no se hace |
| :--- | :--- | :--- | :--- |
| **Canal de Soporte Definido** | `MUST HAVE` | Tener un email (`soporte@tuempresa.com`) o un widget de chat visible para que los clientes pidan ayuda. | Los clientes de pago se sentirán abandonados si no encuentran cómo contactarte cuando algo falla. |
| **Documentación Básica / FAQ** | `SHOULD HAVE` | Un pequeño centro de ayuda con respuestas a las 5-10 preguntas más comunes. | Reduce la carga de tu equipo de soporte y permite a los usuarios auto-servirse. |

---

### 8. Legal y Compliance Básico

| Checklist | Prioridad | ¿Por qué es importante? | Riesgo si no se hace |
| :--- | :--- | :--- | :--- |
| **Términos de Servicio y Política de Privacidad** | `MUST HAVE` | Tener enlaces a estas páginas en el pie de página de tu web y durante el registro. | **CRÍTICO:** Requisito legal en la mayoría de jurisdicciones (GDPR, etc.). Stripe también puede requerirlo. |
| **Consentimiento de Cookies** | `SHOULD HAVE` | Un banner simple para aceptar el uso de cookies si usas analytics como Google Analytics. | Multas por incumplimiento de normativas como GDPR o ePrivacy. |

---

### 9. Escalabilidad

| Checklist | Prioridad | ¿Por qué es importante? | Riesgo si no se hace |
| :--- | :--- | :--- | :--- |
| **Índices de Firestore Creados** | `MUST HAVE` | Después de lanzar, ejecutar todas las consultas complejas para que Firebase te sugiera los índices compuestos necesarios y crearlos. | Las consultas que funcionaban con 10 usuarios fallarán en producción con 100, rompiendo partes de la app. |
| **Límites de API de Terceros Revisados** | `SHOULD HAVE` | Entender los "rate limits" de APIs como Stripe. ¿Cuántas llamadas por segundo puedes hacer? | Si superas el límite, la API te bloqueará temporalmente, causando errores en tu aplicación. |
| **Paginación Implementada (Fase 2)** | `MUST HAVE` | Asegurarse de que ninguna consulta carga una colección entera. Usar `limit()` y `startAfter()`. | Costos de Firestore disparados y rendimiento degradado a medida que crecen los datos. |

---

### 10. Operación Diaria del SaaS

| Checklist | Prioridad | ¿Por qué es importante? | Riesgo si no se hace |
| :--- | :--- | :--- | :--- |
| **Plan de Despliegue Definido** | `MUST HAVE` | Un proceso claro para desplegar cambios (ej. `firebase deploy --only functions`). | Desplegar cambios incorrectos o en el orden equivocado puede tumbar la aplicación en producción. |
| **Control de Versiones (Git)** | `MUST HAVE` | Todo tu código debe estar en un repositorio de Git (ej. GitHub, GitLab). | Imposibilidad de revertir a una versión anterior si un nuevo despliegue introduce un bug crítico. |
| **Acceso de Admin a Consolas** | `MUST HAVE` | El equipo técnico/fundador debe tener acceso a las consolas de Firebase, Google Cloud y Stripe. | Incapacidad de responder a una emergencia (revisar logs, restaurar backup, gestionar pagos). |
