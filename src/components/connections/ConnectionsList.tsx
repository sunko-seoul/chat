'use client'

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ConnectionCard } from './ConnectionCard'
import type { ConnectionStatus, SourceType } from '@/lib/chat-types'

const ORDER: SourceType[] = ['notion', 'slack', 'google_calendar', 'ruido']

interface ConnectionsListProps {
  initialConnections: ConnectionStatus[]
}

export function ConnectionsList({ initialConnections }: ConnectionsListProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [toast, setToast] = React.useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  // Surface OAuth callback result from query params (?source=...&status=success|error).
  // Also strip `?mode=api_key` — the legacy ruido fallback that the server may
  // redirect to. The inline ConnectionCard dialog handles ruido directly, so
  // this query is informational only.
  React.useEffect(() => {
    const status = searchParams.get('status')
    const source = searchParams.get('source')
    const mode = searchParams.get('mode')
    if (!status && !mode) return
    if (status === 'success' && source) {
      setToast({ type: 'success', text: `${source} 연결이 완료되었어요.` })
    } else if (status === 'error') {
      setToast({ type: 'error', text: '연결에 실패했어요. 다시 시도해 주세요.' })
    }
    // Clear the params from the URL so the toast doesn't replay.
    const params = new URLSearchParams(searchParams.toString())
    params.delete('status')
    params.delete('source')
    params.delete('mode')
    const query = params.toString()
    router.replace(`/settings/connections${query ? `?${query}` : ''}`)

    if (!status) return
    const timer = setTimeout(() => setToast(null), 5000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const byType = new Map(initialConnections.map((c) => [c.source_type, c]))

  function refresh() {
    router.refresh()
  }

  return (
    <>
      <div className="flex flex-col gap-3">
        {ORDER.map((type) => {
          const conn =
            byType.get(type) ?? { source_type: type, connected: false, synced_at: null }
          return <ConnectionCard key={type} connection={conn} onChange={refresh} />
        })}
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 right-6 z-50 rounded-md border px-4 py-3 text-sm shadow-md ${
            toast.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
              : 'border-destructive/30 bg-destructive/10 text-destructive'
          }`}
        >
          {toast.text}
        </div>
      )}
    </>
  )
}
