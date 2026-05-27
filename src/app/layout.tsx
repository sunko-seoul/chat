import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'AX Academy',
  description: '회사 내부 데이터에 자연어로 질문하는 AI 챗봇',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko" className="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground font-sans">
        {children}
      </body>
    </html>
  )
}
