import { CircleX, MessageCircle, Navigation, Phone } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import type { Medicine, Pharmacy } from '../lib/types'

export type PublicPharmacy = Omit<Pharmacy, 'owner_id' | 'created_at'>

const action =
  'inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-line bg-surface px-2 py-2.5 text-sm font-semibold text-fg hover:border-primary hover:text-primary'
const whatsapp =
  'inline-flex flex-[1.3] items-center justify-center gap-1.5 rounded-xl bg-open px-2 py-2.5 text-sm font-bold text-white shadow-[0_6px_14px_-6px_rgb(30_122_70/0.8)] hover:bg-primary'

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
  const { t } = useI18n()
  const text = medicine
    ? t('السلام عليكم، هل يتوفر لديكم دواء {med}؟', { med: medicine.name })
    : t('السلام عليكم، هل صيدليتكم مفتوحة الآن؟')

  return (
    <article
      id={`ph-${p.id}`}
      data-flip={p.id}
      tabIndex={0}
      aria-label={`${p.name}, ${p.is_open ? t('مفتوحة الآن') : t('مغلقة')}`}
      onClick={onFocus}
      onKeyDown={(e) => { if (e.key === 'Enter') onFocus() }}
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
      className={`rise relative cursor-pointer scroll-my-3 overflow-hidden rounded-2xl border bg-surface p-4 ps-5 shadow-[0_4px_14px_-8px_rgb(10_61_43/0.35)] outline-none transition-[border-color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-primary ${
        active ? 'border-primary ring-2 ring-accent/50' : 'border-line hover:border-fg-muted/50'
      }`}
    >
      {flash > 0 && (
        <span key={flash} aria-hidden className="flash pointer-events-none absolute inset-0 rounded-xl bg-accent-soft" />
      )}

      <span aria-hidden className={`absolute inset-y-0 start-0 w-1.5 transition-colors duration-500 ${p.is_open ? 'bg-open' : 'bg-fg-muted/35'}`} />

      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-bold">{p.name}</h3>
            <p className="text-sm text-fg-muted">{p.quartier}</p>
          </div>
          {p.is_open ? (
            <span key="open" className="badge-in inline-flex shrink-0 items-center gap-1.5 rounded-full bg-open px-3 py-1 text-xs font-bold text-white shadow-[0_4px_10px_-4px_rgb(30_122_70/0.8)]">
              <span className="live-dot" aria-hidden /> {t('مفتوحة الآن')}
            </span>
          ) : (
            <span key="closed" className="inline-flex shrink-0 items-center gap-1 rounded-full bg-fg-muted px-3 py-1 text-xs font-bold text-white">
              <CircleX aria-hidden className="size-3.5" /> {t('مغلقة')}
            </span>
          )}
        </div>

        {medicine && (
          <p className="mt-2 text-sm">
            <span className="font-semibold text-open">{t('متوفر')}</span>
            <span className="text-fg-muted"> · </span>
            <span dir="ltr">{medicine.name}</span>
          </p>
        )}

        <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
          <a className={whatsapp} href={`https://wa.me/${digits}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
            <MessageCircle aria-hidden className="size-4" /> {t('واتساب')}
          </a>
          <a className={action} href={`tel:${p.phone}`}>
            <Phone aria-hidden className="size-4" /> {t('اتصال')}
          </a>
          <a className={action} href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`} target="_blank" rel="noreferrer">
            <Navigation aria-hidden className="size-4" /> {t('الاتجاهات')}
          </a>
        </div>
      </div>
    </article>
  )
}
