'use client'

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { LogOut, MessageSquare, MoreHorizontal, Plus, Settings, Trash2 } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import type { ConversationSummary } from '@/lib/chat-types'

interface ChatSidebarProps {
  conversations: ConversationSummary[]
  activeConversationId: string | null
  userEmail: string
  onDeleted?: (id: string) => void
}

interface Bucket {
  key: string
  label: string
  items: ConversationSummary[]
}

function bucketize(conversations: ConversationSummary[]): Bucket[] {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const dayMs = 24 * 60 * 60 * 1000
  const yesterday = new Date(today.getTime() - dayMs)
  const sevenDaysAgo = new Date(today.getTime() - 7 * dayMs)

  const buckets: Bucket[] = [
    { key: 'today', label: '오늘', items: [] },
    { key: 'yesterday', label: '어제', items: [] },
    { key: 'week', label: '지난 7일', items: [] },
    { key: 'older', label: '이전', items: [] },
  ]

  for (const c of conversations) {
    const updated = new Date(c.updated_at)
    if (updated >= today) buckets[0].items.push(c)
    else if (updated >= yesterday) buckets[1].items.push(c)
    else if (updated >= sevenDaysAgo) buckets[2].items.push(c)
    else buckets[3].items.push(c)
  }

  return buckets.filter((b) => b.items.length > 0)
}

export function ChatSidebar({
  conversations,
  activeConversationId,
  userEmail,
  onDeleted,
}: ChatSidebarProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [deletingId, setDeletingId] = React.useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = React.useState<ConversationSummary | null>(null)

  const buckets = React.useMemo(() => bucketize(conversations), [conversations])

  function openConversation(id: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.set('c', id)
    router.push(`/chat?${params.toString()}`)
  }

  function newConversation() {
    router.push('/chat')
  }

  async function deleteConversation(id: string) {
    setDeletingId(id)
    try {
      await fetch(`/api/conversations/${id}`, { method: 'DELETE' })
      onDeleted?.(id)
      if (activeConversationId === id) {
        router.push('/chat')
      } else {
        router.refresh()
      }
    } finally {
      setDeletingId(null)
      setConfirmDelete(null)
    }
  }

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.replace('/login')
    router.refresh()
  }

  return (
    <aside className="flex h-full w-[280px] shrink-0 flex-col border-r border-border bg-muted">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <MessageSquare className="h-4 w-4" />
        </div>
        <span className="text-base font-semibold">AX Academy</span>
      </div>

      {/* New chat */}
      <div className="px-3 pb-3">
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={newConversation}
          data-action="chat:new"
        >
          <Plus className="h-4 w-4" />새 대화
        </Button>
      </div>

      {/* Conversation list */}
      <nav className="flex-1 overflow-y-auto px-2">
        {buckets.length === 0 ? (
          <p className="px-3 py-4 text-xs text-muted-foreground">
            아직 대화가 없어요. 새 대화를 시작해 보세요.
          </p>
        ) : (
          buckets.map((b) => (
            <section key={b.key} className="mb-4">
              <h3 className="px-3 py-1 text-xs text-muted-foreground">{b.label}</h3>
              <ul className="flex flex-col gap-0.5">
                {b.items.map((c) => {
                  const isActive = c.id === activeConversationId
                  return (
                    <li key={c.id} className="group/item relative">
                      <button
                        type="button"
                        data-action="chat:open"
                        onClick={() => openConversation(c.id)}
                        className={cn(
                          'relative flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left text-sm transition-colors',
                          'hover:bg-accent',
                          isActive && 'bg-accent'
                        )}
                      >
                        {isActive && (
                          <span className="absolute left-0 top-1 bottom-1 w-0.5 rounded-full bg-primary" />
                        )}
                        <span className="flex-1 truncate">{c.title || '새 대화'}</span>
                      </button>
                      <button
                        type="button"
                        data-action="chat:delete"
                        onClick={(e) => {
                          e.stopPropagation()
                          setConfirmDelete(c)
                        }}
                        aria-label="대화 삭제"
                        className="absolute right-1 top-1/2 hidden -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:bg-background hover:text-foreground group-hover/item:block"
                      >
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))
        )}
      </nav>

      {/* User menu */}
      <Separator />
      <div className="flex items-center gap-2 px-3 py-3">
        <Avatar className="h-7 w-7">
          <AvatarFallback>{userEmail.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
        <span className="flex-1 truncate text-sm text-foreground" title={userEmail}>
          {userEmail}
        </span>
        <button
          type="button"
          data-action="nav:settings"
          aria-label="설정"
          onClick={() => router.push('/settings/connections')}
          className="rounded-sm p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Settings className="h-4 w-4" />
        </button>
        <button
          type="button"
          data-action="auth:sign-out"
          aria-label="로그아웃"
          onClick={signOut}
          className="rounded-sm p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>

      {/* Delete confirmation */}
      <Dialog
        open={confirmDelete !== null}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>대화를 삭제할까요?</DialogTitle>
            <DialogDescription>
              &ldquo;{confirmDelete?.title || '새 대화'}&rdquo; 대화와 모든 메시지가
              영구적으로 삭제됩니다. 이 작업은 되돌릴 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              취소
            </Button>
            <Button
              variant="destructive"
              disabled={deletingId !== null}
              onClick={() => confirmDelete && deleteConversation(confirmDelete.id)}
            >
              <Trash2 className="h-4 w-4" />
              {deletingId ? '삭제 중...' : '삭제'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  )
}
