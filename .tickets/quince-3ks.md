---
id: quince-3ks
status: closed
deps: []
links: []
created: 2026-04-02T10:35:53+04:00
type: task
priority: 2
---
# feat: SSE event stream — real-time push notifications (M18)

Add GET /api/events endpoint that streams daemon events via
Server-Sent Events. Agents subscribe with a single curl call
instead of polling.

New files:
- src/events/bus.ts  — EventBus with 256-event ring buffer and
  Last-Event-Id replay support
- src/events/index.ts
- src/http/sse.ts    — SseManager: type filtering, backpressure,
  closeAll for graceful shutdown

Modified:
- src/http/server.ts  — stream handler slot; SSE route bypasses
  request/response cycle and keeps socket alive
- src/http/handlers.ts — optional sseManager on HttpContext
- src/index.ts        — wire EventBus + SseManager; publish events
  at all daemon hook points (message, peer, transfer, introduction)
- skill/SKILL.md      — document curl -N usage, event types, filters

Tests: 429 pass (20 new: EventBus ring buffer + SSE integration)
Integration: 38/38

## Notes

Reconstructed from commit 8da77e3. The date is the commit date. Closure confirmed in the April 2 lab journal. Type and priority use tk defaults pending verification.
