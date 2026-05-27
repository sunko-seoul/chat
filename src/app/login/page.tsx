import { Suspense } from 'react'
import { LoginForm } from './login-form'

export const metadata = {
  title: '로그인 · AX Academy',
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  )
}
