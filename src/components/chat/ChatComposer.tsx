'use client'

import * as React from 'react'
import { ArrowUp, Square } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ChatComposerProps {
  value: string
  onChange: (v: string) => void
  onSubmit: () => void
  onStop?: () => void
  isStreaming?: boolean
  disabled?: boolean
  placeholder?: string
}

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  isStreaming = false,
  disabled = false,
  placeholder = 'Notion, Slack, 캘린더, 뤼이도에 무엇이든 물어보세요',
}: ChatComposerProps) {
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)

  // Auto-resize textarea between 48px and 200px.
  React.useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = '0px'
    const next = Math.min(Math.max(el.scrollHeight, 48), 200)
    el.style.height = `${next}px`
  }, [value])

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      if (!disabled && value.trim().length > 0) {
        onSubmit()
      }
    }
  }

  const canSend = !disabled && value.trim().length > 0 && !isStreaming

  return (
    <div className="w-full">
      <div
        className={cn(
          'flex items-end gap-2 rounded-[12px] border border-border bg-muted px-3 py-2',
          'focus-within:ring-2 focus-within:ring-ring/40 focus-within:border-ring/40',
          disabled && 'opacity-60'
        )}
      >
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          rows={1}
          aria-describedby="composer-help"
          className={cn(
            'flex-1 resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground',
            'outline-none focus:outline-none',
            'leading-6 py-2 min-h-[48px] max-h-[200px]'
          )}
        />

        {isStreaming ? (
          <button
            type="button"
            data-action="chat:stop"
            onClick={onStop}
            aria-label="응답 생성 중지"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background hover:opacity-90 transition-opacity"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>
        ) : (
          <button
            type="button"
            data-action="chat:send"
            onClick={onSubmit}
            disabled={!canSend}
            aria-label="메시지 전송"
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity',
              !canSend && 'opacity-50 cursor-not-allowed',
              canSend && 'hover:opacity-90'
            )}
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        )}
      </div>

      <p id="composer-help" className="mt-2 px-2 text-xs text-muted-foreground">
        Enter 전송 · Shift+Enter 줄바꿈
      </p>
    </div>
  )
}
