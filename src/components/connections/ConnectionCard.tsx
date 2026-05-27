'use client'

import * as React from 'react'
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Circle,
  FileText,
  Loader2,
  MessageCircle,
  RotateCw,
  Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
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

const DESCRIPTION: Record<SourceType, string> = {
  notion: '워크스페이스 페이지를 챗봇에 연결합니다.',
  slack: '참여 채널의 메시지를 챗봇에 연결합니다.',
  google_calendar: '캘린더 일정을 챗봇에서 조회합니다.',
  ruido: '할일·태스크 데이터를 챗봇에 연결합니다.',
}

function formatRelative(iso: string | null): string | null {
  if (!iso) return null
  const synced = new Date(iso)
  if (Number.isNaN(synced.getTime())) return null
  const diffMs = Date.now() - synced.getTime()
  const min = Math.round(diffMs / 60000)
  if (min < 1) return '방금 전'
  if (min < 60) return `${min}분 전`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr}시간 전`
  const day = Math.round(hr / 24)
  return `${day}일 전`
}

interface ConnectionCardProps {
  connection: ConnectionStatus
  onChange?: () => void
}

export function ConnectionCard({ connection, onChange }: ConnectionCardProps) {
  const { source_type, connected, synced_at } = connection
  const Icon = ICON[source_type]
  const [busy, setBusy] = React.useState<'connect' | 'sync' | 'disconnect' | null>(null)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [ruidoOpen, setRuidoOpen] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  function startConnect() {
    setError(null)
    // 뤼이도는 OAuth 미지원 — 인라인 API Key 다이얼로그로 등록한다.
    if (source_type === 'ruido') {
      setRuidoOpen(true)
      return
    }
    setBusy('connect')
    // Redirect to provider OAuth (302 from server).
    window.location.assign(`/api/connections/${source_type}/oauth`)
  }

  async function submitRuidoKey(fields: { api_key: string; workspace_id: string; team_id: string }) {
    setBusy('connect')
    setError(null)
    try {
      const res = await fetch('/api/connections/ruido', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as
          | { error?: { message?: string } }
          | null
        throw new Error(body?.error?.message ?? '등록에 실패했어요.')
      }
      setRuidoOpen(false)
      onChange?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : '등록에 실패했어요.')
    } finally {
      setBusy(null)
    }
  }

  async function sync() {
    setBusy('sync')
    setError(null)
    try {
      const res = await fetch(`/api/connections/${source_type}/sync`, {
        method: 'POST',
      })
      if (!res.ok) throw new Error(await res.text())
      onChange?.()
    } catch {
      setError('동기화에 실패했어요. 잠시 후 다시 시도해 주세요.')
    } finally {
      setBusy(null)
    }
  }

  async function disconnect() {
    setBusy('disconnect')
    setError(null)
    try {
      const res = await fetch(`/api/connections/${source_type}`, {
        method: 'DELETE',
      })
      if (!res.ok && res.status !== 204) throw new Error(await res.text())
      onChange?.()
    } catch {
      setError('연결 해제에 실패했어요.')
    } finally {
      setBusy(null)
      setConfirmOpen(false)
    }
  }

  const relativeSynced = formatRelative(synced_at)
  const label = SOURCE_LABEL[source_type]

  return (
    <article className="rounded-md border border-border bg-muted p-6">
      <div className="flex items-start gap-4">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-background">
          <Icon className={cn('h-5 w-5', COLOR[source_type])} />
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="text-base font-semibold">{label}</h3>

          <p
            className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"
            aria-label={connected ? `${label} 연결됨` : `${label} 미연결`}
          >
            {connected ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden />
                <span>
                  연결됨
                  {relativeSynced && ` · 마지막 동기화 ${relativeSynced}`}
                </span>
              </>
            ) : (
              <>
                <Circle className="h-3.5 w-3.5" aria-hidden />
                <span>미연결</span>
              </>
            )}
          </p>

          {!connected && (
            <p className="mt-2 text-sm text-muted-foreground">
              {DESCRIPTION[source_type]}
            </p>
          )}

          {connected && (source_type === 'notion' || source_type === 'slack') && (
            <p className="mt-2 text-xs text-muted-foreground">
              현재는 연결 상태만 저장됩니다. 페이지/메시지 인덱싱은 곧 지원 예정입니다.
            </p>
          )}

          {error && (
            <p
              role="alert"
              className="mt-3 flex items-start gap-1.5 rounded-sm bg-destructive/10 px-2 py-1.5 text-xs text-destructive"
            >
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              {error}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2">
        {connected ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              data-action="connection:sync"
              data-source={source_type}
              onClick={sync}
              disabled={busy !== null}
            >
              {busy === 'sync' ? (
                <RotateCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCw className="h-3.5 w-3.5" />
              )}
              {busy === 'sync' ? '동기화 중...' : '동기화'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              data-action="connection:disconnect"
              data-source={source_type}
              onClick={() => setConfirmOpen(true)}
              disabled={busy !== null}
              className="text-destructive hover:text-destructive"
            >
              해제
            </Button>
          </>
        ) : (
          <Button
            data-action="connection:connect"
            data-source={source_type}
            onClick={startConnect}
            disabled={busy !== null}
          >
            {busy === 'connect' && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy === 'connect' ? '연결 중...' : '연결'}
          </Button>
        )}
      </div>

      {confirmOpen && (
        <DisconnectDialog
          label={label}
          busy={busy === 'disconnect'}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={disconnect}
        />
      )}

      {ruidoOpen && (
        <RyidoApiKeyDialog
          busy={busy === 'connect'}
          onCancel={() => {
            setRuidoOpen(false)
            setError(null)
          }}
          onConfirm={submitRuidoKey}
        />
      )}
    </article>
  )
}

interface RyidoApiKeyDialogProps {
  busy: boolean
  onCancel: () => void
  onConfirm: (fields: { api_key: string; workspace_id: string; team_id: string }) => void
}

function RyidoApiKeyDialog({ busy, onCancel, onConfirm }: RyidoApiKeyDialogProps) {
  const [apiKey, setApiKey] = React.useState('')
  const [workspaceId, setWorkspaceId] = React.useState('')
  const [teamId, setTeamId] = React.useState('')
  const inputRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const canSubmit = apiKey.trim().length > 0 && workspaceId.trim().length > 0 && teamId.trim().length > 0

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    onConfirm({
      api_key: apiKey.trim(),
      workspace_id: workspaceId.trim(),
      team_id: teamId.trim(),
    })
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ruido-title"
      aria-describedby="ruido-desc"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onCancel}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-[480px] rounded-lg border border-border bg-card p-6 shadow-md animate-modal-in"
      >
        <h2 id="ruido-title" className="text-lg font-semibold">
          뤼이도 연결
        </h2>
        <p id="ruido-desc" className="mt-2 text-sm text-muted-foreground">
          뤼이도 워크스페이스의 API Key와 ID를 입력하세요.
          ID는 브라우저 개발자도구(F12) → Network 탭에서
          <code className="mx-1 text-xs text-foreground">api.riido.io</code>
          요청 URL을 확인하면 찾을 수 있습니다.
        </p>

        <label htmlFor="ruido-api-key" className="mt-4 block text-sm font-medium">
          API Key
        </label>
        <input
          ref={inputRef}
          id="ruido-api-key"
          type="password"
          autoComplete="off"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          disabled={busy}
          className="mt-1.5 w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          placeholder="rdo_..."
          required
        />

        <label htmlFor="ruido-workspace-id" className="mt-3 block text-sm font-medium">
          Workspace ID
        </label>
        <input
          id="ruido-workspace-id"
          type="text"
          autoComplete="off"
          value={workspaceId}
          onChange={(e) => setWorkspaceId(e.target.value)}
          disabled={busy}
          className="mt-1.5 w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          placeholder="wsp_..."
          required
        />

        <label htmlFor="ruido-team-id" className="mt-3 block text-sm font-medium">
          Team ID
        </label>
        <input
          id="ruido-team-id"
          type="text"
          autoComplete="off"
          value={teamId}
          onChange={(e) => setTeamId(e.target.value)}
          disabled={busy}
          className="mt-1.5 w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          placeholder="tem_..."
          required
        />

        <div className="mt-6 flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={busy}
          >
            취소
          </Button>
          <Button
            type="submit"
            data-action="connection:submit-ruido-key"
            disabled={busy || !canSubmit}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? '검증 중...' : '연결'}
          </Button>
        </div>
      </form>
    </div>
  )
}

interface DisconnectDialogProps {
  label: string
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}

function DisconnectDialog({ label, busy, onCancel, onConfirm }: DisconnectDialogProps) {
  // Inline dialog (escape hatch — DialogTrigger isn't needed since open state is controlled).
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="disconnect-title"
      aria-describedby="disconnect-desc"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] rounded-lg border border-border bg-card p-6 shadow-md animate-modal-in"
      >
        <h2 id="disconnect-title" className="text-lg font-semibold">
          {label} 연결을 해제하시겠어요?
        </h2>
        <p id="disconnect-desc" className="mt-2 text-sm text-muted-foreground">
          연결을 해제하면 챗봇이 {label} 데이터를 더 이상 검색할 수 없습니다.
          기존 대화는 유지되지만 출처 링크가 만료될 수 있어요.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel} disabled={busy}>
            취소
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={busy}>
            {busy ? '해제 중...' : '해제하기'}
          </Button>
        </div>
      </div>
    </div>
  )
}
