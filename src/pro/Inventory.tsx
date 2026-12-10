import { Minus, Plus, ScanLine, Search } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from 'react'
import RollingNumber from '../components/RollingNumber'
import { btnPrimary, input } from '../components/ui'
import { arError } from '../lib/errors'
import { matchesMedicine } from '../lib/medicines'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import { LOW_STOCK, type InventoryRow, type Medicine } from '../lib/types'

const stepBtn =
  'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-line bg-surface text-fg hover:border-primary disabled:cursor-not-allowed disabled:opacity-40'

export type StockStats = { total: number; low: number; out: number }

/** المستوى المرئي للشريط: 30 علبة = ممتلئ */
const FULL = 30

const BarcodeScanner = lazy(() => import('./BarcodeScanner'))

export default function Inventory({ pharmacyId, onStats }: { pharmacyId: string; onStats?: (s: StockStats) => void }) {
  const { t } = useI18n()
  const [catalog, setCatalog] = useState<Medicine[]>([])
  const [stock, setStock] = useState<Map<string, number>>(new Map())
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Medicine | null>(null)
  const [addQty, setAddQty] = useState('10')
  const [scannerOpen, setScannerOpen] = useState(false)

  useEffect(() => {
    let alive = true
    Promise.all([
      supabase.from('medicines').select('*').order('name'),
      supabase.from('inventory').select('medicine_id, quantity').eq('pharmacy_id', pharmacyId),
    ]).then(([meds, inv]) => {
      if (!alive) return
      if (meds.error || inv.error) setError(arError(meds.error ?? inv.error))
      setCatalog((meds.data ?? []) as Medicine[])
      setStock(new Map((inv.data ?? []).map((r) => [r.medicine_id as string, r.quantity as number])))
      setLoading(false)
    })
    return () => { alive = false }
  }, [pharmacyId])

  const byId = useMemo(() => new Map(catalog.map((m) => [m.id, m])), [catalog])
  const items = useMemo(
    () =>
      [...stock.entries()]
        .map(([id, quantity]) => ({ medicine: byId.get(id), quantity }))
        .filter((i): i is { medicine: Medicine; quantity: number } => !!i.medicine)
        .sort((a, b) => a.medicine.name.localeCompare(b.medicine.name)),
    [stock, byId],
  )
  const results = useMemo(
    () => (query.trim() ? catalog.filter((m) => !stock.has(m.id) && matchesMedicine(m, query)).slice(0, 6) : []),
    [catalog, stock, query],
  )

  async function run(medicineId: string, call: () => PromiseLike<{ data: unknown; error: unknown }>) {
    setPending((s) => new Set(s).add(medicineId))
    setError(null)
    const { data, error } = await call()
    setPending((s) => { const n = new Set(s); n.delete(medicineId); return n })
    if (error) { setError(arError(error)); return false }
    const row = data as InventoryRow
    setStock((s) => new Map(s).set(row.medicine_id, row.quantity))
    return true
  }

  const setQty = (id: string, qty: number) =>
    run(id, () => supabase.rpc('set_stock', { p_medicine_id: id, p_qty: qty }))
  const sell = (id: string) =>
    run(id, () => supabase.rpc('sell_medicine', { p_medicine_id: id }))

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    const qty = Number(addQty)
    if (!Number.isInteger(qty) || qty < 0) return setError('كمية غير صالحة')
    if (await setQty(selected.id, qty)) { setSelected(null); setQuery(''); setAddQty('10') }
  }

  const outCount = items.filter((i) => i.quantity === 0).length
  const lowCount = items.filter((i) => i.quantity > 0 && i.quantity <= LOW_STOCK).length

  useEffect(() => {
    if (!loading) onStats?.({ total: items.length, low: lowCount, out: outCount })
  }, [loading, items.length, lowCount, outCount, onStats])

  return (
    <section>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-2xl font-bold">{t('المخزون')}</h2>
        {!loading && (
          <p className="text-sm text-fg-muted">
            {items.length} دواء{outCount > 0 && <> · <span className="text-closed">{outCount} نفد</span></>}
          </p>
        )}
      </div>

      {/* إضافة من الكتالوج */}
      <div className="mt-4 flex gap-2">
      <div className="relative flex-1">
        <Search aria-hidden className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-fg-muted" />
        <input
          type="search" aria-label={t('ابحث في الكتالوج لإضافة دواء…')} placeholder={t('ابحث في الكتالوج لإضافة دواء…')}
          className={`${input} h-12 rounded-xl ps-9`} value={query}
          onChange={(e) => { setQuery(e.target.value); setSelected(null) }}
        />
        {results.length > 0 && !selected && (
          <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
            {results.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => { setSelected(m); setQuery(m.name) }}
                  className="block w-full px-3 py-2 text-start hover:bg-bg">
                  <span dir="ltr" className="font-medium">{m.name}</span>
                  <span dir="ltr" className="block text-sm text-fg-muted">{m.dci} · {m.form}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {query.trim() && !selected && results.length === 0 && (
          <p className="mt-2 text-sm text-fg-muted">لا يوجد دواء بهذا الاسم في الكتالوج أو هو مضاف بالفعل.</p>
        )}
      </div>
      <button type="button" onClick={() => setScannerOpen(true)}
        className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-linear-to-br from-primary to-primary-deep px-4 font-bold text-white shadow-[0_10px_22px_-10px_rgb(10_61_43/0.9)] ring-1 ring-inset ring-white/10 hover:brightness-110">
        <ScanLine aria-hidden className="size-5 text-accent" /><span className="hidden sm:inline">{t('مسح الباركود')}</span><span className="sm:hidden">{t('مسح')}</span>
      </button>
      </div>

      {selected && (
        <form onSubmit={add} className="fade-in mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-accent/40 bg-accent-soft p-3">
          <span dir="ltr" className="me-auto font-medium">{selected.name}</span>
          <label className="flex items-center gap-2 text-sm">
            {t('الكمية')}
            <input type="number" min={0} step={1} inputMode="numeric" className={`${input} w-20 py-1.5`}
              value={addQty} onChange={(e) => setAddQty(e.target.value)} />
          </label>
          <button type="submit" disabled={pending.has(selected.id)} className={`${btnPrimary} py-1.5`}>{t('إضافة')}</button>
        </form>
      )}

      {error && <p role="alert" className="mt-3 text-sm text-closed">{error}</p>}

      {/* القائمة */}
      {loading ? (
        <p className="mt-6 text-fg-muted">{t('جارٍ التحميل…')}</p>
      ) : items.length === 0 ? (
        <p className="mt-6 text-fg-muted">{t('مخزونك فارغ. ابحث عن دواء أعلاه لإضافته.')}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map(({ medicine: m, quantity: q }, i) => {
            const busy = pending.has(m.id)
            const level = q === 0 ? 'bg-closed' : q <= LOW_STOCK ? 'bg-low' : 'bg-open'
            const width = q === 0 ? 100 : Math.max(6, Math.min(100, (q / FULL) * 100))
            return (
              <li key={m.id} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
                className="rise flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 shadow-[0_4px_14px_-8px_rgb(10_61_43/0.3)] sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span dir="ltr" className="text-lg font-bold">{m.name}</span>
                    {q === 0 ? (
                      <span key="out" className="badge-in rounded-full bg-closed px-2.5 py-0.5 text-xs font-bold text-white">{t('نفد')}</span>
                    ) : q <= LOW_STOCK ? (
                      <span key="low" className="badge-in rounded-full bg-low px-2.5 py-0.5 text-xs font-bold text-white">{t('قليل')}</span>
                    ) : null}
                  </div>
                  <span dir="ltr" className="block text-sm text-fg-muted">{m.dci} · {m.form}</span>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-bg" role="presentation">
                    <div className={`h-full rounded-full transition-[width,background-color] duration-500 ease-out ${level} ${q === 0 ? 'opacity-30' : ''}`}
                      style={{ width: `${width}%` }} />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button type="button" aria-label={`إنقاص ${m.name}`} disabled={busy || q === 0}
                    onClick={() => setQty(m.id, q - 1)} className={stepBtn}>
                    <Minus aria-hidden size={20} strokeWidth={2.25} className="text-fg" />
                  </button>
                  <span className="w-12 text-center text-2xl font-bold" aria-label={`الكمية ${q}`}>
                    <RollingNumber value={q} />
                  </span>
                  <button type="button" aria-label={`زيادة ${m.name}`} disabled={busy}
                    onClick={() => setQty(m.id, q + 1)} className={stepBtn}>
                    <Plus aria-hidden size={20} strokeWidth={2.25} className="text-fg" />
                  </button>
                  <button type="button" disabled={busy || q === 0} onClick={() => sell(m.id)}
                    className="ms-auto inline-flex h-12 items-center justify-center rounded-xl bg-open px-6 text-base font-bold text-white shadow-[0_8px_18px_-8px_rgb(30_122_70/0.9)] hover:bg-primary disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none sm:ms-2">
                    {t('بيع')}
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {scannerOpen && (
        <Suspense fallback={<div className="fixed inset-0 z-50 grid place-items-center bg-fg/60 text-white">جارٍ فتح الكاميرا…</div>}>
        <BarcodeScanner
          items={items}
          onClose={() => setScannerOpen(false)}
          onStock={(row) => setStock((st) => new Map(st).set(row.medicine_id, row.quantity))}
          onLinked={(m) => setCatalog((c) => c.map((x) => (x.id === m.id ? m : x)))}
        />
        </Suspense>
      )}
    </section>
  )
}
