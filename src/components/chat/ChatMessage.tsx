'use client'

import { cn } from '@/lib/utils'
import type { MessageSource } from '@/lib/chat-types'
import { SourceChip } from './SourceChip'

interface ChatMessageProps {
  role: 'user' | 'assistant'
  text: string
  sources?: MessageSource[]
  timestamp?: string | Date
}

function formatTime(ts?: string | Date) {
  if (!ts) return null
  const d = typeof ts === 'string' ? new Date(ts) : ts
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
}

export function ChatMessage({ role, text, sources, timestamp }: ChatMessageProps) {
  const isUser = role === 'user'
  const time = formatTime(timestamp)

  return (
    <div
      className={cn(
        'group flex w-full animate-fade-in-up',
        isUser ? 'justify-end' : 'justify-start'
      )}
    >
      <div className={cn('flex max-w-[70%] flex-col gap-1', isUser && 'items-end')}>
        <div
          className={cn(
            'rounded-md px-4 py-3 text-base whitespace-pre-wrap break-words',
            isUser
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-foreground'
          )}
        >
          {text}
        </div>

        {!isUser && sources && sources.length > 0 && (
          <div className="mt-1 flex w-full flex-col gap-2">
            <span className="text-xs text-muted-foreground">출처:</span>
            <div className="flex flex-wrap gap-1.5">
              {sources.map((s, i) => (
                <SourceChip key={`${s.source_type}-${s.source_id}-${i}`} source={s} />
              ))}
            </div>
          </div>
        )}

        {time && (
          <span className="px-1 text-xs text-muted-foreground">{time}</span>
        )}
      </div>
    </div>
  )
}
