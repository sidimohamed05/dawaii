import { CircleX, MessageCircle, Navigation, Phone } from 'lucide-react'
import type { Medicine, Pharmacy } from '../lib/types'

export type PublicPharmacy = Omit<Pharmacy, 'owner_id' | 'created_at'>

const action =
  'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-2.5 text-sm font-medium text-fg hover:border-fg-muted'

export default function PharmacyCard({
  pharmacy: p,
  medicine,
  active,
  flash,
  index,
  onFocus,
}: {
  pharmacy: PublicPharmacy
  medicine: Medicine | null
  active: boolean
  /** عدّاد الوميض: كل زيادة = وميض جديد */
  flash: number
  index: number
  onFocus: () => void
}) {
  const digits = p.phone.replace(/\D/g, '')
  const text = medicine
    ? `السلام عليكم، هل يتوفر لديكم دواء ${medicine.name}؟`
    : 'السلام عليكم، هل صيدليتكم مفتوحة الآن؟'

  return (
    <article
      id={`ph-${p.id}`}
      data-flip={p.id}
      tabIndex={0}
      aria-label={`${p.name}، ${p.is_open ? 'مفتوحة الآن' : 'مغلقة'}`}
      onClick={onFocus}
      onKeyDown={(e) => { if (e.key === 'Enter') onFocus() }}
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
      className={`rise relative cursor-pointer scroll-my-3 rounded-xl border bg-surface p-4 outline-none transition-[border-color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-primary ${
        active ? 'border-primary ring-2 ring-accent/40' : 'border-line hover:border-fg-muted/50'
      }`}
    >
      {flash > 0 && (
        <span key={flash} aria-hidden className="flash pointer-events-none absolute inset-0 rounded-xl bg-accent-soft" />
      )}

      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold">{p.name}</h3>
            <p className="text-sm text-fg-muted">{p.quartier}</p>
          </div>
          {p.is_open ? (
            <span key="open" className="badge-in inline-flex shrink-0 items-center gap-1.5 rounded-full bg-open px-2.5 py-1 text-xs font-semibold text-white">
              <span className="live-dot" aria-hidden /> مفتوحة الآن
            </span>
          ) : (
            <span key="closed" className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs font-medium text-fg-muted">
              <CircleX aria-hidden className="size-3.5" /> مغلقة
            </span>
          )}
        </div>

        {medicine && (
          <p className="mt-2 text-sm">
            <span className="font-semibold text-open">متوفر</span>
            <span className="text-fg-muted"> · </span>
            <span dir="ltr">{medicine.name}</span>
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
      </div>
    </article>
  )
}
