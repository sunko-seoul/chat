'use client'

import * as React from 'react'
import { ArrowDown } from 'lucide-react'
import { ChatMessage } from './ChatMessage'
import { TypingIndicator } from './TypingIndicator'
import {
  getMessageSources,
  getMessageText,
  type ChatUIMessage,
} from '@/lib/chat-types'
import { cn } from '@/lib/utils'

interface ChatMessagesProps {
  messages: ChatUIMessage[]
  status: 'submitted' | 'streaming' | 'ready' | 'error'
}

export function ChatMessages({ messages, status }: ChatMessagesProps) {
  const scrollerRef = React.useRef<HTMLDivElement | null>(null)
  const [atBottom, setAtBottom] = React.useState(true)

  // Track whether the user is scrolled to bottom; only auto-stick if they are.
  React.useEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    function onScroll() {
      const el = scrollerRef.current
      if (!el) return
      const distance = el.scrollHeight - el.scrollTop - el.clientHeight
      setAtBottom(distance < 48)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  React.useEffect(() => {
    if (!atBottom) return
    const el = scrollerRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [messages, status, atBottom])

  function scrollToBottom() {
    const el = scrollerRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }

  // Show typing indicator while waiting for the first assistant chunk.
  const lastMessage = messages[messages.length - 1]
  const showTyping =
    (status === 'submitted' || status === 'streaming') &&
    (!lastMessage ||
      lastMessage.role === 'user' ||
      getMessageText(lastMessage).length === 0)

  return (
    <div
      ref={scrollerRef}
      role="log"
      aria-live="polite"
      className="relative flex-1 overflow-y-auto"
    >
      <div className="mx-auto flex max-w-[768px] flex-col gap-4 px-4 py-6">
        {messages.map((m) => (
          <ChatMessage
            key={m.id}
            role={m.role === 'assistant' ? 'assistant' : 'user'}
            text={getMessageText(m)}
            sources={m.role === 'assistant' ? getMessageSources(m) : undefined}
          />
        ))}
        {showTyping && <TypingIndicator />}
      </div>

      {!atBottom && (
        <button
          type="button"
          onClick={scrollToBottom}
          aria-label="새 메시지로 이동"
          className={cn(
            'absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs shadow-md',
            'hover:bg-accent transition-colors'
          )}
        >
          <ArrowDown className="h-3.5 w-3.5" />
          새 메시지
        </button>
      )}
    </div>
  )
}
