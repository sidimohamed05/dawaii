import { useState, type FormEvent } from 'react'
import LocationPicker from '../components/LocationPicker'
import { btnPrimary, card, input, label } from '../components/ui'
import { arError } from '../lib/errors'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { MOUGHATAAS, type Pharmacy } from '../lib/types'

export default function CreatePharmacy({ onCreated }: { onCreated: (p: Pharmacy) => void }) {
  const { t } = useI18n()
  const [name, setName] = useState('')
  const [quartier, setQuartier] = useState('')
  const [phone, setPhone] = useState('')
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const phoneOk = /^\d{8}$/.test(phone)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!phoneOk) return setError('رقم الهاتف يجب أن يتكوّن من 8 أرقام')
    if (!pos) return setError('اضغط على الخريطة لتحديد موقع الصيدلية')
    setBusy(true)
    setError(null)
    const { data, error } = await supabase.rpc('create_pharmacy', {
      p_name: name.trim(),
      p_quartier: quartier,
      p_phone: `+222${phone}`,
      p_lat: pos.lat,
      p_lng: pos.lng,
    })
    setBusy(false)
    if (error) return setError(arError(error))
    onCreated(data as Pharmacy)
  }

  return (
    <div className={`${card} mx-auto mt-6 max-w-lg`}>
      <h2 className="text-xl font-semibold">{t('سجّل صيدليتك')}</h2>
      <p className="mt-1 text-sm text-fg-muted">تظهر هذه المعلومات للمواطنين على الخريطة.</p>

      <form onSubmit={submit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="name" className={label}>اسم الصيدلية</label>
          <input id="name" required minLength={2} maxLength={120} className={input}
            value={name} onChange={(e) => setName(e.target.value)} placeholder="صيدلية الشفاء" />
        </div>

        <div>
          <label htmlFor="quartier" className={label}>المقاطعة</label>
          <select id="quartier" required className={input} value={quartier} onChange={(e) => setQuartier(e.target.value)}>
            <option value="" disabled>اختر المقاطعة</option>
            {MOUGHATAAS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="phone" className={label}>الهاتف</label>
          <div dir="ltr" className="flex">
            <span className="inline-flex items-center rounded-l-lg border border-r-0 border-line bg-bg px-3 text-fg-muted">+222</span>
            <input id="phone" required inputMode="numeric" autoComplete="tel-national" maxLength={8}
              className={`${input} rounded-l-none text-left tracking-wider`} placeholder="22123456"
              value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 8))} />
          </div>
        </div>

        <div>
          <span className={label}>الموقع</span>
          <LocationPicker value={pos} onChange={setPos} />
          <p className="mt-1 text-sm text-fg-muted">
            {pos ? 'تم تحديد الموقع. اضغط مجدداً لتعديله.' : 'اضغط على مكان الصيدلية في الخريطة.'}
          </p>
        </div>

        {error && <p role="alert" className="text-sm text-closed">{error}</p>}

        <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
          {busy ? t('لحظة…') : t('تسجيل الصيدلية')}
        </button>
      </form>
    </div>
  )
}
