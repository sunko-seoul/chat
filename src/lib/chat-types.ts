/**
 * Shared chat types — mirrors the snake_case shapes from
 * `_workspace/02_backend_api-contracts.md`. Keep names aligned with the API.
 */

import type { UIMessage } from 'ai'

export type SourceType = 'notion' | 'slack' | 'google_calendar' | 'ruido'

export interface MessageSource {
  source_type: SourceType
  source_id: string
  title?: string
  url?: string
  snippet?: string
}

/**
 * Per-message metadata. Used by `rowToUIMessage` when hydrating DB rows so
 * that past messages have the same shape as streaming messages.
 */
export interface ChatMessageMetadata {
  conversation_id?: string
  /** Cited sources. Streaming messages receive these via the server's
   *  `messageMetadata` callback (`toUIMessageStreamResponse`); DB-hydrated
   *  messages get them mapped here by `rowToUIMessage` so both paths share
   *  one shape. */
  sources?: MessageSource[]
}

/**
 * Custom UI message type for our app.
 * The server uses `messageMetadata` (not custom data parts), so the default
 * DATA_PARTS generic is sufficient.
 */
export type ChatUIMessage = UIMessage<ChatMessageMetadata>

/**
 * Rows persisted in Supabase `messages` — what the server returns on initial load.
 * The frontend converts these to `ChatUIMessage` before passing to `useChat`.
 */
export interface ChatMessageRow {
  id: string
  conversation_id?: string
  role: 'user' | 'assistant'
  content: string
  sources?: MessageSource[]
  created_at: string
}

export interface ConversationSummary {
  id: string
  title: string
  updated_at: string
}

export interface ConnectionStatus {
  source_type: SourceType
  connected: boolean
  synced_at: string | null
}

export const SOURCE_LABEL: Record<SourceType, string> = {
  notion: 'Notion',
  slack: 'Slack',
  google_calendar: 'Google Calendar',
  ruido: '뤼이도',
}

/**
 * Convert a DB row into a `ChatUIMessage`. The text body becomes a single
 * `text` part; persisted sources are attached as `metadata.sources` so the
 * shape matches what the server streams via `messageMetadata`.
 */
export function rowToUIMessage(row: ChatMessageRow): ChatUIMessage {
  const metadata: ChatMessageMetadata = {}
  if (row.conversation_id) metadata.conversation_id = row.conversation_id
  if (row.role === 'assistant' && row.sources && row.sources.length > 0) {
    metadata.sources = row.sources
  }
  return {
    id: row.id,
    role: row.role,
    parts: [{ type: 'text', text: row.content }],
    metadata,
  } as ChatUIMessage
}

/**
 * Pull the rendered text out of a UI message's parts.
 */
export function getMessageText(message: ChatUIMessage): string {
  return message.parts
    .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
    .map((p) => p.text)
    .join('')
}

/**
 * Pull assistant sources out of a UI message's metadata.
 *
 * The server attaches sources via `messageMetadata` on the `finish` part
 * (`toUIMessageStreamResponse`). `rowToUIMessage` stores DB-row sources in
 * the same field so both paths share one shape.
 */
export function getMessageSources(message: ChatUIMessage): MessageSource[] {
  return Array.isArray(message.metadata?.sources) ? (message.metadata!.sources as MessageSource[]) : []
}
