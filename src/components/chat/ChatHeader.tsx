'use client'

import { useRouter } from 'next/navigation'
import { AlertTriangle, Calendar, FileText, MessageCircle, Settings, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SOURCE_LABEL, type ConnectionStatus, type SourceType } from '@/lib/chat-types'

const ICON: Record<SourceType, React.ComponentType<{ className?: string }>> = {
  notion: FileText,
  slack: MessageCircle,
  google_calendar: Calendar,
  ruido: Sparkles,
}

const COLOR: Record<SourceType, string> = {
  notion: 'text-source-notion',
  slack: 'text-source-slack',
  google_calendar: 'text-source-gcal',
  ruido: 'text-source-ryido',
}

const ORDER: SourceType[] = ['notion', 'slack', 'google_calendar', 'ruido']

export function ChatHeader({ connections }: { connections: ConnectionStatus[] }) {
  const router = useRouter()
  const byType = new Map(connections.map((c) => [c.source_type, c]))

  return (
    <header className="flex h-12 items-center justify-between border-b border-border bg-background px-4">
      <div className="flex items-center gap-1.5 overflow-x-auto">
        {ORDER.map((type) => {
          const conn = byType.get(type)
          const connected = !!conn?.connected
          const Icon = ICON[type]
          return (
            <span
              key={type}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs',
                connected ? 'text-foreground' : 'text-muted-foreground'
              )}
              title={connected ? `${SOURCE_LABEL[type]} 연결됨` : `${SOURCE_LABEL[type]} 미연결`}
            >
              <Icon className={cn('h-3.5 w-3.5', connected ? COLOR[type] : 'opacity-60')} />
              <span>{SOURCE_LABEL[type]}</span>
              {!connected && <AlertTriangle className="h-3 w-3 text-muted-foreground" />}
            </span>
          )
        })}
      </div>

      <button
        type="button"
        data-action="nav:settings"
        aria-label="연결 설정"
        onClick={() => router.push('/settings/connections')}
        className="rounded-sm p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <Settings className="h-4 w-4" />
      </button>
    </header>
  )
}
