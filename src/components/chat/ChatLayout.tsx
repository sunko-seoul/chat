'use client'

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChatHeader } from './ChatHeader'
import { ChatSidebar } from './ChatSidebar'
import { ChatMessages } from './ChatMessages'
import { ChatComposer } from './ChatComposer'
import { FirstChatEmptyState, NoConnectionsEmptyState } from './EmptyState'
import { useChat } from '@/hooks/useChat'
import type {
  ChatMessageRow,
  ConnectionStatus,
  ConversationSummary,
} from '@/lib/chat-types'

interface ChatLayoutProps {
  userEmail: string
  conversations: ConversationSummary[]
  connections: ConnectionStatus[]
  activeConversationId: string | null
  initialMessages: ChatMessageRow[]
}

export function ChatLayout({
  userEmail,
  conversations: initialConversations,
  connections,
  activeConversationId,
  initialMessages,
}: ChatLayoutProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [conversations, setConversations] = React.useState(initialConversations)
  const [input, setInput] = React.useState('')
  const hasConnections = connections.some((c) => c.connected)

  const { messages, sendMessage, stop, status, error } = useChat({
    conversationId: activeConversationId,
    initialMessages,
    onConversationCreated(newId) {
      // Update URL so the new conversation persists across refreshes.
      // Using history.replaceState instead of router.replace to avoid
      // triggering a server re-render that would reset in-progress chat state.
      const params = new URLSearchParams(searchParams.toString())
      params.set('c', newId)
      window.history.replaceState(null, '', `/chat?${params.toString()}`)
    },
  })

  const isStreaming = status === 'streaming' || status === 'submitted'

  function onSubmit() {
    const text = input.trim()
    if (text.length === 0 || isStreaming) return
    sendMessage({ text })
    setInput('')
  }

  function onPickSuggestion(text: string) {
    if (isStreaming) return
    sendMessage({ text })
  }

  function onConversationDeleted(id: string) {
    setConversations((prev) => prev.filter((c) => c.id !== id))
  }

  const isEmpty = messages.length === 0
  const composerDisabled = !hasConnections

  return (
    <div className="flex h-screen w-full bg-background">
      <ChatSidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        userEmail={userEmail}
        onDeleted={onConversationDeleted}
      />

      <main className="flex flex-1 flex-col">
        <ChatHeader connections={connections} />

        {!hasConnections ? (
          <NoConnectionsEmptyState />
        ) : isEmpty ? (
          <FirstChatEmptyState onPick={onPickSuggestion} />
        ) : (
          <ChatMessages messages={messages} status={status} />
        )}

        <div className="border-t border-border bg-background">
          <div className="mx-auto w-full max-w-[768px] px-4 py-4">
            {error && (
              <div
                role="alert"
                className="mb-3 rounded-sm border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                응답을 받아오지 못했습니다. 다시 시도해 주세요.
              </div>
            )}
            <ChatComposer
              value={input}
              onChange={setInput}
              onSubmit={onSubmit}
              onStop={stop}
              isStreaming={isStreaming}
              disabled={composerDisabled}
              placeholder={
                composerDisabled
                  ? '먼저 데이터 소스를 연결해 주세요'
                  : undefined
              }
            />
          </div>
        </div>
      </main>
    </div>
  )
}
