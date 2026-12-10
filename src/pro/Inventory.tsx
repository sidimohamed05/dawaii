import { Minus, Plus, ScanLine, Search } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from 'react'
import RollingNumber from '../components/RollingNumber'
import { btnOutline, btnPrimary, card, input } from '../components/ui'
import { arError } from '../lib/errors'
import { matchesMedicine } from '../lib/medicines'
import { supabase } from '../lib/supabase'
import { LOW_STOCK, type InventoryRow, type Medicine } from '../lib/types'

const stepBtn =
  'inline-flex h-10 w-12 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-fg hover:border-fg-muted disabled:cursor-not-allowed disabled:opacity-40'

const BarcodeScanner = lazy(() => import('./BarcodeScanner'))

export default function Inventory({ pharmacyId }: { pharmacyId: string }) {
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

  return (
    <section className={card}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">المخزون</h2>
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
          type="search" aria-label="ابحث في الكتالوج لإضافة دواء" placeholder="ابحث في الكتالوج لإضافة دواء…"
          className={`${input} ps-9`} value={query}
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
      <button type="button" onClick={() => setScannerOpen(true)} className={`${btnOutline} shrink-0`}>
        <ScanLine aria-hidden className="size-5" /><span className="hidden sm:inline">مسح الباركود</span><span className="sm:hidden">مسح</span>
      </button>
      </div>

      {selected && (
        <form onSubmit={add} className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-bg p-3">
          <span dir="ltr" className="me-auto font-medium">{selected.name}</span>
          <label className="flex items-center gap-2 text-sm">
            الكمية
            <input type="number" min={0} step={1} inputMode="numeric" className={`${input} w-20 py-1.5`}
              value={addQty} onChange={(e) => setAddQty(e.target.value)} />
          </label>
          <button type="submit" disabled={pending.has(selected.id)} className={`${btnPrimary} py-1.5`}>إضافة</button>
        </form>
      )}

      {error && <p role="alert" className="mt-3 text-sm text-closed">{error}</p>}

      {/* القائمة */}
      {loading ? (
        <p className="mt-6 text-fg-muted">جارٍ التحميل…</p>
      ) : items.length === 0 ? (
        <p className="mt-6 text-fg-muted">مخزونك فارغ. ابحث عن دواء أعلاه لإضافته.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {items.map(({ medicine: m, quantity: q }) => {
            const busy = pending.has(m.id)
            return (
              <li key={m.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span dir="ltr" className="font-medium">{m.name}</span>
                    {q === 0 ? (
                      <span key="out" className="badge-in rounded-full bg-closed px-2 py-0.5 text-xs font-semibold text-white">نفد</span>
                    ) : q <= LOW_STOCK ? (
                      <span key="low" className="badge-in rounded-full border border-closed px-2 py-0.5 text-xs font-semibold text-closed">قليل</span>
                    ) : null}
                  </div>
                  <span dir="ltr" className="block text-sm text-fg-muted">{m.dci} · {m.form}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button type="button" aria-label={`إنقاص ${m.name}`} disabled={busy || q === 0}
                    onClick={() => setQty(m.id, q - 1)} className={stepBtn}>
                    <Minus aria-hidden size={20} strokeWidth={2.25} className="text-fg" />
                  </button>
                  <span className="w-10 text-center text-lg font-semibold" aria-label={`الكمية ${q}`}>
                    <RollingNumber value={q} />
                  </span>
                  <button type="button" aria-label={`زيادة ${m.name}`} disabled={busy}
                    onClick={() => setQty(m.id, q + 1)} className={stepBtn}>
                    <Plus aria-hidden size={20} strokeWidth={2.25} className="text-fg" />
                  </button>
                  <button type="button" disabled={busy || q === 0} onClick={() => sell(m.id)}
                    className={`${btnPrimary} ms-auto py-2 sm:ms-2`}>
                    بيع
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
