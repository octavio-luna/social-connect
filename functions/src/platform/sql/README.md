# SQL Platform Layer (Step 2)

This folder contains the SQL foundation for the backend reset.

## Included in Step 2
- `config.ts`: SQL runtime configuration parsing.
- `client.ts`: shared `pg` pool and connectivity checks.
- `types.ts`: shared SQL platform types.
- `migrations/`: migration files managed by `node-pg-migrate`.

## Step 3 Initial Schema
The first migration creates:
- `enterprises`
- `enterprise_users`
- `channel_connections`
- `credential_secrets`
- `contacts`
- `conversations`
- `messages`
- `comment_events`
- `webhook_events`

It also creates enum types, indexes, and update triggers for timestamp maintenance.

## Commands
Run from `functions/`:

- `npm run migrate:create -- <name>`
- `npm run migrate:up`
- `npm run migrate:down`
