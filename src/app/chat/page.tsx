import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ChatLayout } from '@/components/chat/ChatLayout'
import type {
  ChatMessageRow,
  ConnectionStatus,
  ConversationSummary,
  SourceType,
} from '@/lib/chat-types'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: '채팅 · AX Academy',
}

const ALL_SOURCES: SourceType[] = ['notion', 'slack', 'google_calendar', 'ruido']

interface ChatPageProps {
  searchParams: Promise<{ c?: string }>
}

export default async function ChatPage({ searchParams }: ChatPageProps) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { c: activeConversationId = null } = await searchParams

  // Conversations for the sidebar (RLS scoped to current user).
  const { data: convRows } = await supabase
    .from('conversations')
    .select('id, title, updated_at')
    .order('updated_at', { ascending: false })

  const conversations: ConversationSummary[] = (convRows ?? []).map((c) => ({
    id: c.id,
    title: c.title ?? '',
    updated_at: c.updated_at,
  }))

  // Initial messages for the active conversation (if any).
  let initialMessages: ChatMessageRow[] = []
  if (activeConversationId) {
    const { data: msgRows } = await supabase
      .from('messages')
      .select('id, conversation_id, role, content, sources, created_at')
      .eq('conversation_id', activeConversationId)
      .order('created_at', { ascending: true })

    initialMessages = (msgRows ?? []).map((m) => ({
      id: m.id,
      conversation_id: m.conversation_id,
      role: m.role as 'user' | 'assistant',
      content: m.content,
      sources: Array.isArray(m.sources) ? (m.sources as ChatMessageRow['sources']) : [],
      created_at: m.created_at,
    }))
  }

  // Connection statuses (always 4 entries, even if rows missing).
  const { data: connRows } = await supabase
    .from('data_source_connections')
    .select('source_type, synced_at')

  const connectionsByType = new Map(
    (connRows ?? []).map((r) => [r.source_type as SourceType, r])
  )
  const connections: ConnectionStatus[] = ALL_SOURCES.map((type) => {
    const row = connectionsByType.get(type)
    return {
      source_type: type,
      connected: !!row,
      synced_at: row?.synced_at ?? null,
    }
  })

  return (
    <ChatLayout
      userEmail={user.email ?? ''}
      conversations={conversations}
      connections={connections}
      activeConversationId={activeConversationId}
      initialMessages={initialMessages}
    />
  )
}
