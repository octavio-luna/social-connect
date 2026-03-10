# Social Connect Backend (Reset: Step 1-2)

This backend was reset to a clean Express + SQL baseline.

## Current Scope
- Canonical runtime: Express server in `src/server.ts`
- App composition: `src/app.ts`
- Health endpoints: `GET /health`, `GET /readyz`
- SQL platform scaffold: `src/platform/sql/*`
- Migration tool: `node-pg-migrate`

Business routes (webhooks/messages/OAuth) are intentionally not implemented yet.

## Step 4 API Surface

- `POST /api/enterprises`
	- Creates a tenant enterprise.
	- Payload: `{ name, slug?, ownerAuthUserId?, ownerEmail?, ownerDisplayName? }`

- `POST /api/channel-connections`
	- Creates a channel connection for an enterprise.
	- Payload: `{ enterpriseId, channel, providerAccountId, providerPageId?, displayName?, status?, metadata? }`
	- Allowed channels: `whatsapp`, `facebook`, `instagram`

- `POST /api/webhooks/:channel`
	- Ingests raw webhook events with idempotency on `(channel, deliveryId)`.
	- Payload: `{ enterpriseId?, deliveryId?, eventType?, payload? }`
	- For `instagram`, parser writes incoming DMs into `messages` and comment updates into `comment_events`.

## Setup
From `functions/`:

```bash
cp .env.example .env
npm install
npm run build
npm run dev
```

## Environment Variables
- `NODE_ENV` (default `development`)
- `PORT` (default `8080`)
- `DATABASE_URL` (required for SQL readiness checks and migrations)
- `DATABASE_SSL` (`true`/`false`)
- `FRONTEND_APP_URL` (frontend base URL for OAuth callback redirects)
- `FACEBOOK_APP_ID`
- `FACEBOOK_APP_SECRET`
- `FACEBOOK_REDIRECT_URI` (must match Facebook app configuration)
- `INSTAGRAM_REDIRECT_URI` (must match Facebook app configuration)
- `CREDENTIALS_ENCRYPTION_KEY_ID`

## Facebook OAuth Endpoints

- `GET /api/auth/facebook/start?enterpriseId=<id>`
  - Starts Facebook OAuth flow.

- `GET /api/auth/facebook/callback`
  - Completes Facebook OAuth flow.
  - Creates a `facebook` channel connection and stores access token for that connection.

- `GET /api/auth/instagram/start?enterpriseId=<id>`
	- Starts Instagram OAuth flow.

- `GET /api/auth/instagram/callback`
	- Completes Instagram OAuth flow.
	- Creates an `instagram` channel connection (mapped from linked Facebook Page) and stores access token.

## Migration Commands
From `functions/`:

```bash
npm run migrate:create -- init_schema
npm run migrate:up
npm run migrate:down
```

## Instagram Webhook Quick Test

Post to `POST /api/webhooks/instagram` with payload wrapper:

```json
{
	"deliveryId": "ig-test-1",
	"eventType": "instagram_webhook",
	"payload": {
		"object": "instagram",
		"entry": [
			{
				"id": "<instagram_business_account_id>",
				"time": 1741500000,
				"messaging": [
					{
						"sender": { "id": "178900000000001" },
						"recipient": { "id": "<instagram_business_account_id>" },
						"timestamp": 1741500000123,
						"message": { "mid": "mid.123", "text": "Hello from IG" }
					}
				],
				"changes": [
					{
						"field": "comments",
						"value": {
							"id": "179000000000001",
							"text": "Great post!",
							"verb": "add",
							"created_time": 1741500000,
							"from": { "id": "178900000000001", "username": "sample_user" },
							"media": { "id": "180000000000001" }
						}
					}
				]
			}
		]
	}
}
```

## Legacy Archive
Previous backend code was archived under `functions/_legacy/` for rollback and reference.
