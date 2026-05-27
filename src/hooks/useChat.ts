'use client'

import * as React from 'react'
import { useChat as useVercelChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
import {
  rowToUIMessage,
  type ChatMessageRow,
  type ChatUIMessage,
} from '@/lib/chat-types'

interface UseChatOptions {
  conversationId: string | null
  initialMessages?: ChatMessageRow[]
  sourceFilter?: string[]
  onConversationCreated?: (id: string) => void
}

/**
 * Thin wrapper around v6 `useChat` that:
 *  - Hydrates from server-rendered DB rows.
 *  - Sends `conversation_id` and `source_filter` as request body.
 *  - Watches assistant messages for `metadata.conversation_id` so the client
 *    can learn the id the server assigned on the first turn.
 *
 * Sources are NOT extracted here — they live on `message.metadata.sources`
 * (attached by the server's `messageMetadata` callback). Consumers should
 * use `getMessageSources(message)` from `chat-types`.
 */
export function useChat({
  conversationId,
  initialMessages,
  sourceFilter,
  onConversationCreated,
}: UseChatOptions) {
  const seededRef = React.useRef<string | null>(null)

  const initial = React.useMemo<ChatUIMessage[]>(
    () => (initialMessages ?? []).map(rowToUIMessage),
    [initialMessages]
  )

  // Keep latest values in refs so the transport's body() callback always
  // reads fresh data without forcing the transport to be recreated.
  const conversationIdRef = React.useRef(conversationId)
  const sourceFilterRef = React.useRef(sourceFilter)
  React.useEffect(() => {
    conversationIdRef.current = conversationId
  }, [conversationId])
  React.useEffect(() => {
    sourceFilterRef.current = sourceFilter
  }, [sourceFilter])

  const transport = React.useMemo(
    () =>
      new DefaultChatTransport<ChatUIMessage>({
        api: '/api/chat',
        body: () => ({
          conversation_id: conversationIdRef.current,
          source_filter: sourceFilterRef.current,
        }),
      }),
    []
  )

  const chat = useVercelChat<ChatUIMessage>({
    // Only pass `id` when we have a real conversation ID.
    // Passing `id: undefined` still counts as "id" in options, which causes
    // useVercelChat to recreate the Chat instance on every re-render (since
    // chatRef.current.id (auto-generated) !== undefined), wiping out messages.
    ...(conversationId ? { id: conversationId } : {}),
    messages: initial,
    transport,
  })

  // Watch the latest assistant message for `metadata.conversation_id`. The
  // server attaches it on the `start` part, so this fires on the first chunk
  // of the first turn.
  const onConversationCreatedRef = React.useRef(onConversationCreated)
  React.useEffect(() => {
    onConversationCreatedRef.current = onConversationCreated
  }, [onConversationCreated])

  React.useEffect(() => {
    for (let i = chat.messages.length - 1; i >= 0; i--) {
      const m = chat.messages[i]
      if (m.role !== 'assistant') continue
      const newId = m.metadata?.conversation_id
      if (
        newId &&
        newId !== seededRef.current &&
        newId !== conversationIdRef.current
      ) {
        seededRef.current = newId
        onConversationCreatedRef.current?.(newId)
      }
      break
    }
  }, [chat.messages])

  return chat
}
