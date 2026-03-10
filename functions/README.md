# Social Connect Backend (Firebase App Hosting Compatible)

A standalone Node.js + TypeScript Express backend designed for Firebase App Hosting (container/server runtime).

## Stack
- Node.js 18+
- TypeScript
- Express
- axios
- dotenv (local development)
- Firebase Admin SDK (Firestore)

## Project Structure

```txt
functions/
  package.json
  tsconfig.json
  .env.example
  src/
    server.ts
    config/
      env.ts
      firebase.ts
      logger.ts
    controllers/
      messagesController.ts
      webhookController.ts
# Messaging Backend (Firebase Functions v2)

## Stack
- Node.js + TypeScript
- Firebase Cloud Functions v2
- Express (mounted in HTTPS function)
- Firebase Admin SDK + Firestore
- dotenv for local env loading
- axios for Meta Graph API calls

## Folder structure

```txt
functions/
  src/
    app.ts
    index.ts
    config/
      env.ts
      firebase.ts
    controllers/
      messagesController.ts
      webhookController.ts
    middleware/
      errorMiddleware.ts
    routes/
      messageRoutes.ts
      webhookRoutes.ts
    services/
      firestoreService.ts
      metaMessagingService.ts
      webhookService.ts
    middleware/
      errorMiddleware.ts
    types/
      messaging.ts
```

Build output:

```txt
dist/server.js
```

## API

### `POST /api/messages`

    types/
      messaging.ts
  .env.example
```

## Environment variables
Copy `.env.example` to `.env` for local development:

```bash
cp .env.example .env
```

Required:
- `META_ACCESS_TOKEN`
- `META_PHONE_NUMBER_ID`
- `META_PAGE_ID`
- `META_WEBHOOK_VERIFY_TOKEN`

Optional:
- `META_APP_SECRET` (for `x-hub-signature-256` validation)

## API

### `POST /api/messages`
Request body:

```json
{
  "platform": "facebook",
  "recipientId": "USER_ID_OR_PHONE",
  "message": "Hello from App Hosting"
}
```

Supported platform values:
- `facebook`
- `instagram`
- `whatsapp`

### `GET /webhook`
Meta verification endpoint. Validates:
- `hub.mode`
- `hub.verify_token`
- returns `hub.challenge`

### `POST /webhook`
Receives inbound Meta events:
- optional `x-hub-signature-256` validation when `META_APP_SECRET` is configured
- logs payload
- persists parsed inbound messages to Firestore

## Firestore Document Shape
Used by Meta for webhook verification (`hub.mode`, `hub.verify_token`, `hub.challenge`).

### `POST /webhook`
Receives incoming events from Meta, validates signature when `META_APP_SECRET` is set, logs payloads, and stores incoming messages in Firestore.

## Example Firestore document
Collection: `messages`

```json
{
  "platform": "whatsapp",
  "recipientId": "15551234567",
  "message": "Hello",
  "status": "sent",
  "direction": "outgoing",
  "timestamp": "serverTimestamp()",
  "metaMessageId": "wamid..."
}
```

Incoming messages are saved with:
  "message": "Hi there!",
  "status": "sent",
  "direction": "outgoing",
  "timestamp": "serverTimestamp()",
  "metaMessageId": "wamid.HBgLN..."
}
```

Incoming messages include:

```json
{
  "status": "received",
  "direction": "incoming",
  "rawEvent": {
    "...": "full webhook payload"
  }
}
```

## Local Setup

```bash
cd functions
cp .env.example .env
npm install
npm run build
npm start
```

Server starts on:
- `process.env.PORT`
- fallback: `8080`

## cURL Examples

Send message:

```bash
curl -X POST http://localhost:8080/api/messages \
  "rawEvent": { "...": "full webhook payload" }
}
```

## cURL examples

```bash
curl -X POST "http://127.0.0.1:5001/<PROJECT_ID>/us-central1/api/api/messages" \
  -H "Content-Type: application/json" \
  -d '{
    "platform": "whatsapp",
    "recipientId": "15551234567",
    "message": "Hello from local"
  }'
```

Verify webhook:

```bash
curl "http://localhost:8080/webhook?hub.mode=subscribe&hub.verify_token=your_verify_token&hub.challenge=12345"
```

Inbound webhook simulation:

```bash
curl -X POST http://localhost:8080/webhook \
  -H "Content-Type: application/json" \
  -d '{"object":"whatsapp_business_account","entry":[]}'
```

## Firebase App Hosting Deployment Notes
- App Hosting expects a standard Node server process and injects `PORT`.
- This project uses `npm run build` then `npm start` (`node dist/server.js`).
- Do **not** use Firebase Functions SDK for request handling in this backend.
- Configure env vars/secrets in Firebase App Hosting settings (or linked secret manager).
- Ensure runtime identity/service account has Firestore read/write permissions.
    "message": "Hello from emulator"
  }'
```

```bash
curl "http://127.0.0.1:5001/<PROJECT_ID>/us-central1/api/webhook?hub.mode=subscribe&hub.verify_token=your_verify_token&hub.challenge=12345"
```

## Deploy

```bash
npm run build
firebase deploy --only functions:api
```

Set production env vars with Firebase secrets/variables before deploy.
