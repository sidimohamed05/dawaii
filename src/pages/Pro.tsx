import { LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { btnOutline, card } from '../components/ui'
import { arError } from '../lib/errors'
import { supabase } from '../lib/supabase'
import type { Pharmacy } from '../lib/types'
import { useSession } from '../lib/useSession'
import AuthForm from '../pro/AuthForm'
import CreatePharmacy from '../pro/CreatePharmacy'
import Inventory from '../pro/Inventory'
import OpenToggle from '../pro/OpenToggle'

export default function Pro() {
  const session = useSession()

  return (
    <div className="mx-auto max-w-2xl px-4 pb-10">
      <header className="flex items-center justify-between py-4">
        <div>
          <p className="text-xl font-bold text-primary">دوائي</p>
          <p className="text-sm text-fg-muted">فضاء الصيدلي</p>
        </div>
        {session && (
          <button type="button" onClick={() => supabase.auth.signOut()} className={`${btnOutline} py-2 text-sm`}>
            <LogOut aria-hidden className="size-4" /> خروج
          </button>
        )}
      </header>

      {session === undefined ? (
        <p className="mt-10 text-center text-fg-muted">جارٍ التحميل…</p>
      ) : session ? (
        <ProHome key={session.user.id} userId={session.user.id} />
      ) : (
        <AuthForm />
      )}
    </div>
  )
}

function ProHome({ userId }: { userId: string }) {
  const [pharmacy, setPharmacy] = useState<Pharmacy | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase.from('pharmacies').select('*').eq('owner_id', userId).maybeSingle()
      .then(({ data, error }) => {
        if (error) setError(arError(error))
        setPharmacy((data as Pharmacy | null) ?? null)
      })
  }, [userId])

  if (error) return <p role="alert" className="mt-10 text-center text-closed">{error}</p>
  if (pharmacy === undefined) return <p className="mt-10 text-center text-fg-muted">جارٍ التحميل…</p>
  if (!pharmacy) return <CreatePharmacy onCreated={setPharmacy} />

  return (
    <div className="space-y-4">
      <section className={card}>
        <h1 className="text-2xl font-semibold">{pharmacy.name}</h1>
        <p className="text-fg-muted">
          {pharmacy.quartier} · <span dir="ltr">{pharmacy.phone}</span>
        </p>
        <div className="mt-4">
          <OpenToggle pharmacy={pharmacy} onChange={setPharmacy} />
        </div>
      </section>
      <Inventory pharmacyId={pharmacy.id} />
    </div>
  )
}
