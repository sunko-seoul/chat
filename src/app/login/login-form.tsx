'use client'

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AlertCircle, Eye, EyeOff, Loader2, MessageSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { createClient } from '@/lib/supabase/client'

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = searchParams.get('next') || '/chat'

  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const canSubmit = email.length > 0 && password.length >= 8 && !submitting

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!canSubmit) return

    setSubmitting(true)
    setError(null)

    const supabase = createClient()
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (authError) {
      setError('이메일 또는 비밀번호가 올바르지 않습니다.')
      setSubmitting(false)
      return
    }

    router.replace(nextPath)
    router.refresh()
  }

  return (
    <div className="w-full max-w-[400px] rounded-lg border border-border bg-card p-8 shadow-sm">
      {/* Logo + wordmark */}
      <div className="mb-6 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <MessageSquare className="h-4 w-4" />
        </div>
        <span className="text-lg font-semibold">AX Academy</span>
      </div>

      {/* Heading */}
      <h1 className="text-xl font-semibold leading-tight">
        다시 오신 것을 환영해요
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        회사 데이터에 질문하세요
      </p>

      {/* Form */}
      <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2 rounded-sm border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="email">이메일</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">비밀번호</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              minLength={8}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              className="pr-10"
            />
            <button
              type="button"
              data-action="ui:toggle-password-visibility"
              aria-label="비밀번호 표시 전환"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-2 flex items-center justify-center rounded-sm p-1 text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <a
            href="mailto:admin@jocodingax.ai?subject=비밀번호 재설정"
            data-action="auth:request-reset"
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            비밀번호를 잊으셨나요?
          </a>
        </div>

        <Button
          type="submit"
          data-action="auth:sign-in"
          disabled={!canSubmit}
          className="w-full h-11"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? '로그인 중...' : '로그인'}
        </Button>
      </form>

      <Separator className="my-6" />

      <p className="text-sm text-muted-foreground">
        계정이 없으신가요?{' '}
        <a
          href="mailto:admin@jocodingax.ai?subject=계정 신청"
          className="text-foreground underline-offset-4 hover:underline"
        >
          관리자에게 문의해 주세요.
        </a>
      </p>
    </div>
  )
}
