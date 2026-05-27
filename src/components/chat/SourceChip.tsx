'use client'

import { Calendar, ExternalLink, FileText, MessageCircle, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SOURCE_LABEL, type MessageSource, type SourceType } from '@/lib/chat-types'

const SOURCE_ICON: Record<SourceType, React.ComponentType<{ className?: string }>> = {
  notion: FileText,
  slack: MessageCircle,
  google_calendar: Calendar,
  ruido: Sparkles,
}

const SOURCE_COLOR: Record<SourceType, string> = {
  notion: 'text-source-notion',
  slack: 'text-source-slack',
  google_calendar: 'text-source-gcal',
  ruido: 'text-source-ryido',
}

function truncate(label: string, max = 24) {
  return label.length > max ? `${label.slice(0, max)}…` : label
}

export function SourceChip({ source }: { source: MessageSource }) {
  const Icon = SOURCE_ICON[source.source_type]
  const label = `${SOURCE_LABEL[source.source_type]}${source.title ? ` · ${truncate(source.title)}` : ''}`

  const inner = (
    <span
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 text-xs',
        'hover:bg-accent transition-colors'
      )}
    >
      <Icon className={cn('h-4 w-4', SOURCE_COLOR[source.source_type])} />
      <span className="text-foreground">{label}</span>
      {source.url && <ExternalLink className="h-3 w-3 text-muted-foreground" />}
    </span>
  )

  if (source.url) {
    return (
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        data-action="chat:open-source"
        title={source.snippet || label}
      >
        {inner}
      </a>
    )
  }

  return inner
}
