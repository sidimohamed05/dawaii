import { useState, type FormEvent } from 'react'
import { btnPrimary, card, input, label } from '../components/ui'
import { arError } from '../lib/errors'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'

export default function AuthForm() {
  const { t } = useI18n()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    const creds = { email: email.trim(), password }
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword(creds)
      if (error) setError(arError(error))
    } else {
      const { data, error } = await supabase.auth.signUp(creds)
      if (error) setError(arError(error))
      else if (!data.session) setInfo('تم إنشاء الحساب. سجّل الدخول الآن.')
    }
    setBusy(false)
  }

  const isLogin = mode === 'login'

  return (
    <div className={`${card} mx-auto mt-6 max-w-sm`}>
      <h2 className="text-xl font-semibold">{isLogin ? t('تسجيل الدخول') : t('إنشاء حساب صيدلي')}</h2>
      <p className="mt-1 text-sm text-fg-muted">
        {isLogin ? 'ادخل لإدارة صيدليتك ومخزونها.' : 'حساب واحد لكل صيدلية.'}
      </p>

      <form onSubmit={submit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="email" className={label}>{t('البريد الإلكتروني')}</label>
          <input
            id="email" type="email" required autoComplete="email" dir="ltr"
            className={`${input} text-left`} value={email} onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="password" className={label}>{t('كلمة السر')}</label>
          <input
            id="password" type="password" required minLength={6} dir="ltr"
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            className={`${input} text-left`} value={password} onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && <p role="alert" className="text-sm text-closed">{error}</p>}
        {info && <p className="text-sm text-open">{info}</p>}

        <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
          {busy ? t('لحظة…') : isLogin ? t('دخول') : t('إنشاء الحساب')}
        </button>
      </form>

      <button
        type="button"
        onClick={() => { setMode(isLogin ? 'signup' : 'login'); setError(null); setInfo(null) }}
        className="mt-4 w-full text-sm font-medium text-primary hover:underline"
      >
        {isLogin ? t('ليس لديك حساب؟ أنشئ حساباً') : t('لديك حساب؟ سجّل الدخول')}
      </button>
    </div>
  )
}
