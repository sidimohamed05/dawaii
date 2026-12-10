import { LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import RollingNumber from '../components/RollingNumber'
import { btnOutline } from '../components/ui'

const glass = 'rounded-2xl bg-white/10 p-3 ring-1 ring-inset ring-white/20 backdrop-blur-md'
import { arError } from '../lib/errors'
import { supabase } from '../lib/supabase'
import type { Pharmacy } from '../lib/types'
import { useSession } from '../lib/useSession'
import LangSwitch from '../components/LangSwitch'
import { useI18n } from '../lib/i18n'
import AuthForm from '../pro/AuthForm'
import CreatePharmacy from '../pro/CreatePharmacy'
import Inventory, { type StockStats } from '../pro/Inventory'
import OpenToggle from '../pro/OpenToggle'

export default function Pro() {
  const { t } = useI18n()
  const session = useSession()

  return (
    <div className="mx-auto max-w-2xl px-4 pb-10">
      <header className="flex items-center justify-between py-4">
        <div>
          <p className="text-xl font-bold text-primary">دوائي</p>
          <p className="text-sm text-fg-muted">{t('فضاء الصيدلي')}</p>
        </div>
        <div className="flex items-center gap-2">
        <LangSwitch />
        {session && (
          <button type="button" onClick={() => supabase.auth.signOut()} className={`${btnOutline} py-2 text-sm`}>
            <LogOut aria-hidden className="size-4" /> {t('خروج')}
          </button>
        )}
        </div>
      </header>

      {session === undefined ? (
        <p className="mt-10 text-center text-fg-muted">{t('جارٍ التحميل…')}</p>
      ) : session ? (
        <ProHome key={session.user.id} userId={session.user.id} />
      ) : (
        <AuthForm />
      )}
    </div>
  )
}

function ProHome({ userId }: { userId: string }) {
  const { t } = useI18n()
  const [pharmacy, setPharmacy] = useState<Pharmacy | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [stats, setStats] = useState<StockStats | null>(null)

  useEffect(() => {
    supabase.from('pharmacies').select('*').eq('owner_id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (error) setError(arError(error))
        setPharmacy((data as Pharmacy | null) ?? null)
      })
  }, [userId])

  if (error) return <p role="alert" className="mt-10 text-center text-closed">{error}</p>
  if (pharmacy === undefined) return <p className="mt-10 text-center text-fg-muted">{t('جارٍ التحميل…')}</p>
  if (!pharmacy) return <CreatePharmacy onCreated={setPharmacy} />

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-3xl bg-linear-to-br from-primary to-primary-deep p-5 text-white shadow-[0_24px_48px_-20px_rgb(10_61_43/0.8)] sm:p-6">
        <p className="text-sm font-medium text-accent">{t('صيدليتي')}</p>
        <h1 className="mt-1 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">{pharmacy.name}</h1>
        <p className="mt-1 text-white/75">
          {pharmacy.quartier} · <span dir="ltr">{pharmacy.phone}</span>
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
          <div className={glass}>
            <p className="text-xs text-white/70">{t('الحالة')}</p>
            <p key={String(pharmacy.is_open)} className="fade-in mt-1 flex items-center gap-1.5 text-lg font-bold">
              {pharmacy.is_open && <span className="live-dot" aria-hidden />}
              {pharmacy.is_open ? t('مفتوحة') : t('مغلقة')}
            </p>
          </div>
          <div className={glass}>
            <p className="text-xs text-white/70">{t('الأدوية')}</p>
            <p className="mt-1 text-2xl font-bold leading-none"><RollingNumber value={stats?.total ?? 0} /></p>
          </div>
          <div className={glass}>
            <p className="text-xs text-white/70">{t('قليل / نفد')}</p>
            <p className="mt-1 text-2xl font-bold leading-none">
              <RollingNumber value={stats?.low ?? 0} className="text-[#F5B26B]" />
              <span className="mx-1 text-white/40">/</span>
              <RollingNumber value={stats?.out ?? 0} className="text-[#FF9C8F]" />
            </p>
          </div>
        </div>
      </section>
      <OpenToggle pharmacy={pharmacy} onChange={setPharmacy} />
      <Inventory pharmacyId={pharmacy.id} onStats={setStats} />
    </div>
  )
}
