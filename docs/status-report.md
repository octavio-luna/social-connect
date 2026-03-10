# Social Connect — Backend & Frontend Status Report

## Executive Summary

- The project has a working MVP backbone: multi-tenant SQL backend, Facebook/Instagram connect flows, persisted channel credentials, and an inbox page reading real backend data.
- Current behavior is consistent with data state: account is connected, but no Facebook conversations/messages have been imported yet.
- The primary gap is ingestion coverage and operational reliability, not channel connectivity.

## Backend — Achieved

- **Platform reset completed** to Express + PostgreSQL with migrations and tenant model.
  - Core schema includes enterprises, enterprise users, channel connections, credential secrets, contacts, conversations, messages, comment events, webhook events.
- **OAuth onboarding implemented** for Facebook and Instagram.
  - Includes enterprise resolution logic from auth user id to enterprise UUID.
  - Includes fallback redirects and reason codes for common onboarding failures.
- **Reconnect-safe channel linking** is in place.
  - Channel connection creation is idempotent to avoid duplicate key failures.
- **Credential persistence per channel connection** is in place.
- **Inbox read API is live** and now returns diagnostics metadata.
  - Includes `enterpriseResolved`, `connectedChannelsCount`, and connected channel list.
- **Facebook pull-sync service exists**.
  - Reads conversations/messages from Graph API and persists contacts/conversations/messages.
- **Instagram webhook ingestion exists**.
  - Parses and persists messaging and comment events into SQL tables.
- **Dockerized local stack is operational**.
  - Frontend, backend, and PostgreSQL services are containerized and run locally.

## Backend — Pending / Gaps

- **Facebook webhook ingestion parity is missing**.
  - Facebook currently depends on pull-sync during inbox load, not webhook-driven real-time ingestion.
- **Outbound messaging API path is incomplete**.
  - Conversation reply path in UI is not fully wired to backend delivery APIs.
- **Security hardening pending**.
  - OAuth state anti-replay/session hardening.
  - Stronger token encryption strategy (current placeholder/base64 pattern).
  - Stricter tenant-scoped authorization across endpoints.
- **Production-grade operations pending**.
  - Background sync jobs/queues, retry strategy, rate-limit handling, observability/metrics.
- **WhatsApp integration is not yet end-to-end**.
- **Config hygiene risk exists**.
  - Docker compose currently contains placeholder app credentials in environment values, which may override expected runtime secrets depending on precedence.

## Frontend — Achieved

- **Channel connection pages are implemented and connected**.
  - Facebook connect page triggers backend OAuth start flow.
  - Instagram connect page triggers backend OAuth start flow.
  - Callback statuses and fallback guidance are displayed to users.
- **Inbox now fetches backend data**.
  - Inbox layout requests conversation data from backend and maps into existing UI models.
- **Empty state logic improved**.
  - Distinguishes among:
    - not connected,
    - enterprise mapping not found,
    - connected but no conversations/messages imported yet.

## Frontend — Pending / Gaps

- **Conversation actions remain partly demo/local-state**.
  - Reply/composer and some actions are not fully persisted through backend APIs.
- **No explicit “Sync now” control** in inbox UI.
- **Mixed demo-era assumptions remain** in parts of inbox UX.
  - Agent assignment/tagging/canned-response interactions are not fully SQL/API-backed end-to-end.
- **First-time connected UX can improve**.
  - Add guided “send test DM now” and display last successful sync timestamp.

## Current Reality (As of March 9, 2026)

- The system is in a **“connected + infrastructure ready”** stage.
- It is **not yet fully operational** as a complete omnichannel production inbox.
- Immediate next milestone for Facebook: make ingestion reliably produce conversations/messages in near real-time (webhook-first with sync fallback), then complete API-backed conversation actions in UI.

## Recommended Next Steps

1. Implement Facebook webhook ingestion route/service (same persistence model already used by Instagram ingestion).
2. Add background sync job with retries and logging (instead of relying only on page-load sync).
3. Wire outbound send/reply API and update conversation view to persist real outbound messages.
4. Add tenant-scoped auth middleware for protected API routes.
5. Replace placeholder token encoding with proper envelope encryption and key rotation strategy.
6. Add inbox UI controls: “Sync now”, “last sync status”, and error diagnostics panel.
