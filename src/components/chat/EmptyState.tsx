'use client'

import { useRouter } from 'next/navigation'
import { Calendar, FileText, MessageCircle, Plug, CheckSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'

const SUGGESTIONS: { icon: React.ComponentType<{ className?: string }>; text: string }[] = [
  { icon: Calendar, text: '오늘 내 일정이 뭐야?' },
  { icon: MessageCircle, text: '지난주 마케팅팀 Slack에서 뭐 얘기했어?' },
  { icon: FileText, text: '우리 Q2 OKR 요약해줘' },
  { icon: CheckSquare, text: '이번 주 남은 할일 알려줘' },
]

export function NoConnectionsEmptyState() {
  const router = useRouter()
  return (
    <div className="flex h-full w-full items-center justify-center px-6">
      <div className="flex max-w-[480px] flex-col items-center text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <Plug className="h-6 w-6 text-muted-foreground" />
        </div>
        <h2 className="mt-4 text-lg font-semibold">아직 연결된 데이터가 없어요</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Notion, Slack, Google Calendar, 뤼이도를 연결하면 회사 데이터에 바로 질문할 수 있어요.
        </p>
        <Button
          className="mt-6"
          onClick={() => router.push('/settings/connections')}
          data-action="nav:settings"
        >
          데이터 소스 연결하기
        </Button>
      </div>
    </div>
  )
}

interface FirstChatEmptyStateProps {
  onPick: (text: string) => void
}

export function FirstChatEmptyState({ onPick }: FirstChatEmptyStateProps) {
  return (
    <div className="flex h-full w-full items-center justify-center px-6">
      <div className="w-full max-w-[560px]">
        <h2 className="text-center text-xl font-semibold">무엇을 도와드릴까요?</h2>

        <p className="mt-6 text-xs text-muted-foreground">추천 질문</p>
        <ul className="mt-2 flex flex-col gap-2">
          {SUGGESTIONS.map(({ icon: Icon, text }) => (
            <li key={text}>
              <button
                type="button"
                data-action="chat:send-suggested"
                onClick={() => onPick(text)}
                className="group flex w-full items-center gap-3 rounded-md border border-border bg-muted px-4 py-3 text-left text-sm hover:bg-accent transition-colors"
              >
                <Icon className="h-4 w-4 text-muted-foreground group-hover:text-foreground" />
                <span>{text}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
