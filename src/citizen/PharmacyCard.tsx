import { CircleCheck, CircleX, MessageCircle, Navigation, Phone } from 'lucide-react'
import type { Medicine, Pharmacy } from '../lib/types'

export type PublicPharmacy = Omit<Pharmacy, 'owner_id' | 'created_at'>

const action =
  'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-medium text-fg hover:border-fg-muted'

export default function PharmacyCard({
  pharmacy: p,
  medicine,
  active,
  onFocus,
}: {
  pharmacy: PublicPharmacy
  medicine: Medicine | null
  active: boolean
  onFocus: () => void
}) {
  const digits = p.phone.replace(/\D/g, '')
  const text = medicine
    ? `السلام عليكم، هل يتوفر لديكم دواء ${medicine.name}؟`
    : 'السلام عليكم، هل صيدليتكم مفتوحة الآن؟'

  return (
    <article
      id={`ph-${p.id}`}
      onClick={onFocus}
      className={`scroll-mt-4 rounded-xl border bg-surface p-4 ${active ? 'border-primary ring-2 ring-accent/40' : 'border-line'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold">{p.name}</h3>
          <p className="text-sm text-fg-muted">{p.quartier}</p>
        </div>
        {p.is_open ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-open px-2.5 py-1 text-sm font-semibold text-white">
            <CircleCheck aria-hidden className="size-4" /> مفتوحة الآن
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-2.5 py-1 text-sm font-medium text-fg-muted">
            <CircleX aria-hidden className="size-4" /> مغلقة
          </span>
        )}
      </div>

      {medicine && (
        <p className="mt-2 text-sm text-open">
          <span className="font-semibold">متوفر:</span> <span dir="ltr">{medicine.name}</span>
        </p>
      )}

      <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
        <a className={action} href={`https://wa.me/${digits}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
          <MessageCircle aria-hidden className="size-4" /> واتساب
        </a>
        <a className={action} href={`tel:${p.phone}`}>
          <Phone aria-hidden className="size-4" /> اتصال
        </a>
        <a className={action} href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`} target="_blank" rel="noreferrer">
          <Navigation aria-hidden className="size-4" /> الاتجاهات
        </a>
      </div>
    </article>
  )
}
