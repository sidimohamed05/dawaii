import { CircleCheck, CircleX } from 'lucide-react'
import { useState } from 'react'
import { arError } from '../lib/errors'
import { supabase } from '../lib/supabase'
import type { Pharmacy } from '../lib/types'

export default function OpenToggle({ pharmacy, onChange }: { pharmacy: Pharmacy; onChange: (p: Pharmacy) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const open = pharmacy.is_open

  async function toggle() {
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc('set_open', { p_open: !open })
    setBusy(false)
    if (error) return setError(arError(error))
    onChange(data as Pharmacy)
  }

  return (
    <div>
      <p className={`flex items-center gap-2 text-lg font-semibold ${open ? 'text-open' : 'text-closed'}`}>
        {open ? <CircleCheck aria-hidden className="size-6" /> : <CircleX aria-hidden className="size-6" />}
        {open ? 'مفتوحة' : 'مغلقة'}
      </p>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={open}
        className={`mt-3 w-full rounded-xl px-4 py-5 text-lg font-semibold disabled:opacity-60 ${
          open ? 'border-2 border-closed bg-surface text-closed hover:bg-closed/5' : 'bg-primary text-white hover:bg-primary/90'
        }`}
      >
        {busy ? 'لحظة…' : open ? 'أغلقت الصيدلية' : 'أنا في الصيدلية الآن'}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-closed">{error}</p>}
    </div>
  )
}
