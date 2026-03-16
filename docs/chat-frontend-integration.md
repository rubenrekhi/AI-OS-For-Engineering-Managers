# Sevvy Chat — Frontend Integration Architecture

> **Branch:** `shivamsuri/sev-16-demo-v1-wire-up-sevvy-chat-ui-with-backend`
> **Depends on:** Chat backend (complete) — `POST /api/chat` with streaming, Composio tools, session persistence

---

## 1. What We're Building

Wire the existing Sevvy chat UI to the live backend, adding:

1. **Streaming chat with a thinking panel** — a collapsible panel per assistant message that shows reasoning + tool calls in real time, followed by the final answer streaming word-by-word
2. **Multi-session management** — users can have multiple chat sessions, switch between them, and create new ones
3. **Sidebar session list** — recent sessions appear under "Sevvy" in the sidebar, titled by the first user message (truncated)
4. **Session deletion** — users can delete sessions from the sidebar

---

## 2. Streaming UX — Thinking Panel + Final Answer

### 2.1 AI SDK v6 Parts Model

The AI SDK v6 `useChat` hook returns messages with a `parts` array. Each part has a `type` and a `state` (`'streaming'` | `'done'`):

```typescript
message.parts = [
  { type: 'reasoning', text: '...', state: 'done' },
  { type: 'tool-LINEAR_LIST_LINEAR_ISSUES', toolCallId: '...', state: 'output-available', input: {...}, output: {...} },
  { type: 'tool-GITHUB_LIST_PULL_REQUESTS', toolCallId: '...', state: 'output-available', input: {...}, output: {...} },
  { type: 'text', text: 'Here are the blocked issues...', state: 'done' },
]
```

### 2.2 Part-to-UI Mapping

| Part type | UI zone | Behavior |
|---|---|---|
| `reasoning` | Inside collapsible thinking panel | Streams reasoning text in real time |
| `tool-*` (any state) | Inside collapsible thinking panel | Shows tool name + status (calling → done), expandable to show input/output |
| `step-start` | Inside thinking panel | Visual separator between multi-step rounds |
| `text` | Main response area (below panel) | Streams final answer word-by-word |

### 2.3 UX States Per Assistant Message

**Phase 1 — Thinking (no `text` part yet)**
- Collapsed panel visible with label (e.g. "Thinking...")
- Animated spinner below the panel
- User can expand panel to watch reasoning + tool calls stream in

**Phase 2 — Answering (`text` part begins streaming)**
- Thinking panel stays (collapsed by default, expandable)
- Spinner disappears
- Final answer streams word-by-word below the panel

**Phase 3 — Complete (`status === 'ready'`)**
- Thinking panel remains expandable (for review)
- Full answer rendered with markdown

### 2.4 Thinking Panel — Expanded View

When expanded, the panel shows a vertical list of activity items:

```
▾ Thinking...
  ├─ [reasoning] Let me look up the open PRs and check for stale reviews...
  ├─ [tool] GITHUB_LIST_PULL_REQUESTS ✓
  │    └─ { owner: "acme-corp", repo: "api", state: "open" }  ← input (collapsed)
  │    └─ 12 results                                           ← output summary
  ├─ [tool] GITHUB_LIST_REVIEWS_FOR_A_PULL_REQUEST ✓
  │    └─ ...
  └─ [tool] LINEAR_LIST_LINEAR_ISSUES ⏳ (streaming)
```

Each tool call shows:
- **Tool name** — human-readable label derived from the tool slug (e.g. `GITHUB_LIST_PULL_REQUESTS` → "List pull requests")
- **Status icon** — spinner while `input-streaming` / `input-available`, checkmark when `output-available`, red X on `output-error`
- **Input/output** — collapsed by default, expandable to inspect raw data

### 2.5 Backend Change: Extended Thinking (Optional)

To get `reasoning` parts, the `streamText()` call in `src/app/api/chat/route.ts` needs:

```typescript
providerOptions: {
  anthropic: {
    thinking: { type: 'enabled', budgetTokens: 5000 }
  }
}
```

Without this, the thinking panel will only show tool calls (no reasoning text). Tool calls alone may be sufficient for v1 since the "thinking" Sevvy does is visible through which tools it calls and what data it fetches. Extended thinking adds latency and token cost.

**Recommendation:** Ship v1 with tool calls only in the thinking panel. Add extended thinking as a follow-up if the UX feels lacking.

---

## 3. Multi-Session Management

### 3.1 Database Changes

Add a `title` column to `chat_sessions`:

```sql
ALTER TABLE chat_sessions ADD COLUMN title text;
```

The title is set when the first user message is sent — extracted from the message text, truncated to 80 characters.

Updated schema:

| Column | Type | Null | Default | Description |
|---|---|---|---|---|
| `id` | uuid PK | NO | `gen_random_uuid()` | Session ID |
| `title` | text | YES | NULL | First user message, truncated. NULL until first message. |
| `messages` | jsonb | NO | `'[]'` | Full conversation history |
| `message_count` | integer | NO | `0` | Length of messages array |
| `created_at` | timestamptz | NO | `now()` | Session creation time |
| `updated_at` | timestamptz | NO | `now()` | Last activity time |

### 3.2 TypeScript Type Update

```typescript
// src/types/database.ts
export interface ChatSession {
  id: string;
  title: string | null;      // ← new
  messages: ChatMessage[];
  message_count: number;
  created_at: string;
  updated_at: string;
}

// Lightweight type for sidebar list (no messages payload)
export interface ChatSessionSummary {
  id: string;
  title: string | null;
  updated_at: string;
}
```

### 3.3 Repository Layer Additions

New functions in `src/repositories/chat.ts`:

```typescript
// List recent sessions (sidebar data — no messages, just id + title + timestamp)
listChatSessions(): Promise<ChatSessionSummary[]>
  // SELECT id, title, updated_at FROM chat_sessions
  // ORDER BY updated_at DESC LIMIT 50

// Load a full session (restoring a past chat)
getChatSession(id: string): Promise<ChatSession>
  // SELECT * FROM chat_sessions WHERE id = $1

// Delete a session
deleteChatSession(id: string): Promise<void>
  // DELETE FROM chat_sessions WHERE id = $1
```

Update the existing `createChatSession` to accept a title:

```typescript
createChatSession(title?: string): Promise<string>
  // INSERT INTO chat_sessions (title, messages, message_count) VALUES ($1, '[]', 0)
```

### 3.4 API Routes

| Route | Method | Purpose | Request | Response |
|---|---|---|---|---|
| `/api/chat/sessions` | GET | List all sessions for sidebar | — | `ChatSessionSummary[]` |
| `/api/chat/sessions/[id]` | GET | Load session with full messages | — | `ChatSession` |
| `/api/chat/sessions/[id]` | DELETE | Delete a session | — | `204 No Content` |

The existing `POST /api/chat` remains unchanged — it already creates sessions and returns the ID via `X-Session-ID` header. The title will be set on session creation by extracting the first user message text from the request body.

### 3.5 Session Lifecycle

```
1. User opens /dashboard/chat
     → Empty state. No session exists yet.

2. User types first message and hits send
     → Frontend calls POST /api/chat with { messages: [...], sessionId: null }
     → Backend creates session (title = first message text, truncated)
     → Backend returns X-Session-ID header
     → Frontend reads header, updates URL to /dashboard/chat/[id] (shallow router push)
     → Session appears in sidebar

3. User sends follow-up messages
     → Frontend calls POST /api/chat with { messages: [...], sessionId: currentId }
     → Backend appends to existing session

4. User clicks "New Chat" (+ button in sidebar)
     → Navigate to /dashboard/chat (no ID)
     → Empty state again

5. User clicks an existing session in sidebar
     → Navigate to /dashboard/chat/[id]
     → Frontend calls GET /api/chat/sessions/[id]
     → Messages loaded, conversation restored

6. User deletes a session (trash icon in sidebar)
     → Frontend calls DELETE /api/chat/sessions/[id]
     → Session removed from sidebar
     → If viewing that session, redirect to /dashboard/chat
```

---

## 4. Sidebar Session List

### 4.1 Location in Sidebar

Sessions appear as a submenu under the "Sevvy" menu item in the "Agents & Workflows" group, using the existing `SidebarMenuSub` / `SidebarMenuSubItem` / `SidebarMenuSubButton` components from shadcn.

```
Agents & Workflows
├─ Sevvy                         ← existing link, now also a parent
│  ├─ What are the open PRs...   ← session (truncated title)
│  ├─ Show me blocked tickets... ← session
│  └─ Who reviewed the most...   ← session
└─ Weekly Reports
```

### 4.2 New Chat Button

A `+` icon button using `SidebarMenuAction` on the Sevvy menu item. Clicking it navigates to `/dashboard/chat` (empty state).

### 4.3 Session Item UI

Each session in the submenu:
- **Title text** — truncated with CSS `truncate` (ellipsis after sidebar width limit)
- **Delete action** — trash icon appears on hover via `SidebarMenuAction`, calls `DELETE /api/chat/sessions/[id]`
- **Active state** — highlighted when `pathname === /dashboard/chat/[id]`
- **Link** — navigates to `/dashboard/chat/[id]`

### 4.4 Data Fetching

The sidebar is a client component. It fetches sessions on mount:

```typescript
// In AppSidebar or a child component
const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);

useEffect(() => {
  fetch('/api/chat/sessions').then(r => r.json()).then(setSessions);
}, []);
```

When a new session is created (detected via the `X-Session-ID` header in the chat response), the sidebar list is refreshed. This can be done via:
- A shared state/context between the chat page and sidebar
- Or a simple refetch trigger (e.g., `router.refresh()` or a custom event)

---

## 5. Frontend Routing

### 5.1 Route Structure

```
src/app/dashboard/chat/
├── page.tsx              ← New chat (empty state)
└── [id]/
    └── page.tsx          ← Existing session (loads messages)
```

Both pages share the same chat UI component — the difference is whether messages are pre-loaded.

### 5.2 Shared Chat Component

Extract the core chat UI into a reusable component:

```
src/components/chat/
├── chat-view.tsx           ← Main chat layout (messages area + input), used by both pages
├── chat-message.tsx        ← Single assistant/user message bubble
├── thinking-panel.tsx      ← Collapsible panel showing reasoning + tool calls
├── tool-call-item.tsx      ← Single tool call row within the thinking panel
├── chat-bubble.tsx         ← Existing floating widget (to be updated or removed)
└── chat-panel.tsx          ← Existing stub (to be replaced)
```

### 5.3 Chat Hook: `useChat` from `@ai-sdk/react`

Replace the stub `src/hooks/useChat.ts` with usage of the AI SDK's `useChat` hook:

```typescript
import { useChat } from '@ai-sdk/react';

// In chat-view.tsx or the page component
const {
  messages,      // UIMessage[] with parts array
  sendMessage,   // Send a user message
  status,        // 'submitted' | 'streaming' | 'ready' | 'error'
  stop,          // Cancel streaming
  error,         // Error object if failed
} = useChat({
  api: '/api/chat',
  // Initial messages loaded from GET /api/chat/sessions/[id] for existing sessions
  initialMessages,
  // Custom headers or body to pass sessionId
  body: { sessionId },
  // Callback to read the X-Session-ID header on first response
  onResponse: (response) => {
    const newSessionId = response.headers.get('X-Session-ID');
    if (newSessionId && !sessionId) {
      // Update URL and sidebar
    }
  },
});
```

---

## 6. Component Hierarchy

```
ChatPage (page.tsx or [id]/page.tsx)
└── ChatView
    ├── MessagesArea (scrollable)
    │   ├── EmptyState (when no messages)
    │   └── ChatMessage (per message)
    │       ├── UserMessage (simple text bubble, right-aligned)
    │       └── AssistantMessage
    │           ├── ThinkingPanel (collapsible)
    │           │   ├── ReasoningItem (reasoning text)
    │           │   └── ToolCallItem (per tool call)
    │           │       ├── ToolName + StatusIcon
    │           │       └── ToolDetail (expandable input/output)
    │           ├── Spinner (while status === streaming && no text part yet)
    │           └── AnswerContent (markdown-rendered text part)
    └── InputArea
        ├── Textarea (auto-grow)
        └── SendButton
```

---

## 7. Files Changed / Created

### New Files

| File | Purpose |
|---|---|
| `src/app/dashboard/chat/[id]/page.tsx` | Existing session page (loads messages, passes to ChatView) |
| `src/app/api/chat/sessions/route.ts` | `GET` — list sessions |
| `src/app/api/chat/sessions/[id]/route.ts` | `GET` — load session, `DELETE` — delete session |
| `src/components/chat/chat-view.tsx` | Core chat layout shared between new/existing session pages |
| `src/components/chat/thinking-panel.tsx` | Collapsible thinking panel with reasoning + tool calls |
| `src/components/chat/tool-call-item.tsx` | Single tool call row in thinking panel |

### Modified Files

| File | Changes |
|---|---|
| `src/app/dashboard/chat/page.tsx` | Rewrite — render ChatView with no initial messages |
| `src/components/chat/chat-message.tsx` | Rewrite — render user/assistant messages with parts |
| `src/components/chat/chat-panel.tsx` | Remove or repurpose (stub) |
| `src/components/app-sidebar.tsx` | Add session list submenu under Sevvy, + New Chat button, delete action |
| `src/hooks/useChat.ts` | Remove — replaced by `@ai-sdk/react` useChat directly in ChatView |
| `src/repositories/chat.ts` | Add `listChatSessions`, `getChatSession`, `deleteChatSession`; update `createChatSession` to accept title |
| `src/types/database.ts` | Add `title` to `ChatSession`, add `ChatSessionSummary` type |
| `src/app/api/chat/route.ts` | Set title on session creation from first user message |
| `src/lib/i18n/eng.ts` | Add chat session i18n strings |
| `docs/database-schema.md` | Document `title` column addition |

---

## 8. Ticket Breakdown & Branch Strategy

Each ticket is a feature branch built off the previous one in sequence. Every branch is a PR into its parent branch.

```
main
 └── sev-16-base (base branch — this branch)
      └── sev-16-1-session-backend
           └── sev-16-2-session-api-routes
                └── sev-16-3-chat-view-streaming
                     └── sev-16-4-thinking-panel
                          └── sev-16-5-multi-session-routing
                               └── sev-16-6-sidebar-sessions
```

---

### Ticket 1: Session Backend — DB + Repository Layer

**Branch:** `sev-16-1-session-backend` off `sev-16-base`

**Scope:**
- Run SQL migration: `ALTER TABLE chat_sessions ADD COLUMN title text;`
- Update `src/types/database.ts` — add `title` to `ChatSession`, add `ChatSessionSummary` type
- Update `src/repositories/chat.ts`:
  - Update `createChatSession(title?: string)` to accept and store title
  - Add `listChatSessions()` → returns `ChatSessionSummary[]` ordered by `updated_at DESC`
  - Add `getChatSession(id)` → returns full `ChatSession`
  - Add `deleteChatSession(id)` → deletes row
- Update `src/app/api/chat/route.ts` — extract title from first user message, pass to `createChatSession(title)`
- Update `docs/database-schema.md` — document `title` column

**Depends on:** Nothing (pure backend)
**Validates:** Repository functions work against Supabase

---

### Ticket 2: Session API Routes

**Branch:** `sev-16-2-session-api-routes` off `sev-16-1-session-backend`

**Scope:**
- Create `src/app/api/chat/sessions/route.ts` — `GET` handler calling `listChatSessions()`
- Create `src/app/api/chat/sessions/[id]/route.ts` — `GET` handler calling `getChatSession(id)`, `DELETE` handler calling `deleteChatSession(id)`
- Add proper error handling (404 for missing session, 400 for invalid UUID)

**Depends on:** Ticket 1 (repository functions)
**Validates:** API routes return correct data, curl-testable

---

### Ticket 3: Chat View + Streaming Integration

**Branch:** `sev-16-3-chat-view-streaming` off `sev-16-2-session-api-routes`

**Scope:**
- Create `src/components/chat/chat-view.tsx` — core chat layout with messages area + input
- Rewrite `src/components/chat/chat-message.tsx` — render user messages (right-aligned) and assistant messages (left-aligned) with markdown support
- Integrate `useChat` from `@ai-sdk/react` in ChatView:
  - Wire to `POST /api/chat`
  - Pass `sessionId` in request body
  - Read `X-Session-ID` from response header
  - Handle `status` states (submitted, streaming, ready, error)
- Rewrite `src/app/dashboard/chat/page.tsx` — render ChatView with empty initial state
- Remove `src/hooks/useChat.ts` stub
- Add i18n strings for new chat UI labels

**Depends on:** Ticket 2 (API routes for session loading)
**Validates:** Can send a message, see streaming response, basic message rendering works

---

### Ticket 4: Thinking Panel

**Branch:** `sev-16-4-thinking-panel` off `sev-16-3-chat-view-streaming`

**Scope:**
- Create `src/components/chat/thinking-panel.tsx` — collapsible panel component
  - Collapsed: single row with label + chevron
  - Expanded: vertical list of reasoning + tool call items
  - Auto-collapses by default, user can toggle
- Create `src/components/chat/tool-call-item.tsx` — single tool call row
  - Shows tool name (human-readable), status icon (spinner/check/error)
  - Expandable to show input params and output data
- Update `src/components/chat/chat-message.tsx` — for assistant messages, render ThinkingPanel for non-text parts, then render text parts as the answer
- Add spinner animation below thinking panel while `status === 'streaming'` and no text part exists yet

**Depends on:** Ticket 3 (chat view with streaming)
**Validates:** Tool calls visible in real time during streaming, collapsible panel works, spinner shows during thinking phase

---

### Ticket 5: Multi-Session Routing

**Branch:** `sev-16-5-multi-session-routing` off `sev-16-4-thinking-panel`

**Scope:**
- Create `src/app/dashboard/chat/[id]/page.tsx` — loads session via `GET /api/chat/sessions/[id]`, passes messages to ChatView as `initialMessages`
- Update ChatView to handle `initialMessages` prop
- After first message in a new chat, shallow-push URL to `/dashboard/chat/[id]` using the session ID from `X-Session-ID` header
- Handle 404 (deleted/invalid session) — redirect to `/dashboard/chat`

**Depends on:** Ticket 4 (complete chat UI with thinking panel)
**Validates:** Can navigate to `/dashboard/chat/[id]`, see past messages, continue conversation, URL updates on new chat

---

### Ticket 6: Sidebar Session List + Delete

**Branch:** `sev-16-6-sidebar-sessions` off `sev-16-5-multi-session-routing`

**Scope:**
- Update `src/components/app-sidebar.tsx`:
  - Fetch sessions from `GET /api/chat/sessions` on mount
  - Render session list as `SidebarMenuSub` items under "Sevvy"
  - Each item: truncated title, link to `/dashboard/chat/[id]`, active state highlighting
  - Add `SidebarMenuAction` with `+` icon on "Sevvy" item → navigates to `/dashboard/chat`
  - Add delete action (trash icon on hover) per session → calls `DELETE /api/chat/sessions/[id]`, removes from list, redirects if viewing deleted session
- Add mechanism to refresh sidebar session list when a new session is created (context, event, or router refresh)
- Add i18n strings: `newChat`, `deleteSession`, etc.
- Clean up or remove `src/components/chat/chat-bubble.tsx` and `src/components/chat/chat-panel.tsx` stubs if unused

**Depends on:** Ticket 5 (routing works, sessions navigable)
**Validates:** Sessions appear in sidebar, clicking navigates to session, new chat button works, delete removes session and updates UI

---

## 9. Dependencies & Packages

**Already installed:**
- `ai` (v6.0.116) — core AI SDK
- `@ai-sdk/anthropic` (v3.0.58) — Anthropic provider
- `@composio/core` (v0.6.5) — Composio SDK
- `@composio/vercel` (v0.6.5) — Vercel AI SDK adapter

**Already installed (verify):**
- `@ai-sdk/react` — provides `useChat` hook (installed as dependency of `ai`)

**May need to install:**
- `react-markdown` + `remark-gfm` — for rendering markdown in assistant messages (if not already present)

---

## 10. Out of Scope (Future)

- Extended thinking (`providerOptions.anthropic.thinking`) — ship with tool-call-only thinking panel first
- Session renaming (editing the title)
- Session search/filter
- Session sharing/export
- Chat bubble widget integration (floating widget on other pages)
- Optimistic UI updates
- Session pagination (LIMIT 50 is enough for demo)
