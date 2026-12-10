import { CircleX } from 'lucide-react'
import { useState } from 'react'
import { arError } from '../lib/errors'
import { supabase } from '../lib/supabase'
import { useI18n } from '../lib/i18n'
import type { Pharmacy } from '../lib/types'

export default function OpenToggle({ pharmacy, onChange }: { pharmacy: Pharmacy; onChange: (p: Pharmacy) => void }) {
  const { t } = useI18n()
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
    <section
      aria-label="حالة الصيدلية"
      className={`rounded-xl border p-5 transition-colors duration-500 ease-out sm:p-6 ${
        open ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-fg'
      }`}
    >
      <div aria-live="polite" key={String(open)} className="fade-in">
        <p className="flex items-center gap-3 text-xl font-semibold">
          {open ? <span className="live-dot live-dot-lg" aria-hidden /> : <CircleX aria-hidden className="size-6 text-closed" />}
          {open ? t('مفتوحة الآن · يراها المواطنون') : t('الصيدلية مغلقة')}
        </p>
        <p className={`mt-1 text-sm ${open ? 'text-white/80' : 'text-fg-muted'}`}>
          {open ? t('صيدليتك ظاهرة الآن على خريطة المواطنين باللون الأخضر.') : t('المواطنون يرون صيدليتك مغلقة على الخريطة.')}
        </p>
      </div>

      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={open}
        className={`mt-5 w-full rounded-xl px-4 py-4 text-lg font-semibold transition-colors duration-500 disabled:opacity-60 ${
          open ? 'border border-white/40 text-white hover:bg-white/10' : 'bg-primary text-white hover:bg-primary/90'
        }`}
      >
        {busy ? t('لحظة…') : open ? t('أغلقت الصيدلية') : t('أنا في الصيدلية الآن')}
      </button>
      {error && <p role="alert" className={`mt-2 text-sm ${open ? 'text-white' : 'text-closed'}`}>{error}</p>}
    </section>
  )
}
