import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { ConnectionsList } from '@/components/connections/ConnectionsList'
import type { ConnectionStatus, SourceType } from '@/lib/chat-types'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '연결 관리 · AX Academy',
}

const ALL_SOURCES: SourceType[] = ['notion', 'slack', 'google_calendar', 'ruido']

export default async function ConnectionsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: rows } = await supabase
    .from('data_source_connections')
    .select('source_type, synced_at')

  const byType = new Map((rows ?? []).map((r) => [r.source_type as SourceType, r]))
  const connections: ConnectionStatus[] = ALL_SOURCES.map((type) => {
    const row = byType.get(type)
    return {
      source_type: type,
      connected: !!row,
      synced_at: row?.synced_at ?? null,
    }
  })

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-[800px] px-6 py-8 sm:px-8 sm:py-10">
        <Link
          href="/chat"
          data-action="nav:chat"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          채팅으로
        </Link>

        <header className="mt-6">
          <h1 className="text-xl font-semibold">설정</h1>
        </header>

        <nav className="mt-6 flex flex-col gap-1" aria-label="설정 탭">
          <a
            href="/settings/connections"
            data-action="nav:settings-connections"
            className="relative rounded-sm px-3 py-2 text-sm font-medium bg-accent"
          >
            <span className="absolute left-0 top-1 bottom-1 w-0.5 rounded-full bg-primary" />
            연결 관리
          </a>
          <a
            href="/settings/profile"
            data-action="nav:settings-profile"
            className="rounded-sm px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            프로필
          </a>
        </nav>

        <section className="mt-8">
          <h2 className="text-lg font-semibold">데이터 소스</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            회사 데이터에 챗봇이 접근할 수 있도록 연결하세요.
          </p>

          <div className="mt-6">
            <ConnectionsList initialConnections={connections} />
          </div>
        </section>
      </div>
    </div>
  )
}
