'use client'

import { cn } from '@/lib/utils'

interface TypingIndicatorProps {
  label?: string
  className?: string
}

export function TypingIndicator({ label = '검색 중...', className }: TypingIndicatorProps) {
  return (
    <div className={cn('flex justify-start', className)}>
      <div className="flex items-center gap-3 rounded-md bg-muted px-4 py-3 text-sm text-muted-foreground">
        <span className="flex gap-1" aria-hidden>
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground" />
        </span>
        <span>{label}</span>
      </div>
    </div>
  )
}
