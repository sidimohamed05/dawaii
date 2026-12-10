import { Search, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import CitizenMap from '../citizen/CitizenMap'
import PharmacyCard, { type PublicPharmacy } from '../citizen/PharmacyCard'
import { arError } from '../lib/errors'
import { matchesMedicine } from '../lib/medicines'
import { supabase } from '../lib/supabase'
import type { Medicine } from '../lib/types'

type AvailabilityRow = { pharmacy_id: string; medicine_id: string; in_stock: boolean }

const PHARMACY_COLUMNS = 'id, name, quartier, phone, lat, lng, is_open, updated_at'

export default function Citizen() {
  const [pharmacies, setPharmacies] = useState<Map<string, PublicPharmacy>>(new Map())
  const [catalog, setCatalog] = useState<Medicine[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [medicine, setMedicine] = useState<Medicine | null>(null)
  /** الصيدليات التي يتوفر فيها الدواء المختار (null = لا بحث أو قيد التحميل) */
  const [inStock, setInStock] = useState<Set<string> | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const medicineRef = useRef<string | null>(null)

  // تحميل أولي
  useEffect(() => {
    Promise.all([
      supabase.from('pharmacies').select(PHARMACY_COLUMNS),
      supabase.from('medicines').select('*').order('name'),
    ]).then(([ph, meds]) => {
      if (ph.error || meds.error) setError(arError(ph.error ?? meds.error))
      setPharmacies(new Map(((ph.data ?? []) as PublicPharmacy[]).map((p) => [p.id, p])))
      setCatalog((meds.data ?? []) as Medicine[])
      setLoaded(true)
    })
  }, [])

  // Realtime
  useEffect(() => {
    const channel = supabase
      .channel('citizen-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pharmacies' }, (payload) => {
        setPharmacies((prev) => {
          const next = new Map(prev)
          if (payload.eventType === 'DELETE') next.delete((payload.old as { id: string }).id)
          else {
            const { owner_id: _o, created_at: _c, ...p } = payload.new as PublicPharmacy & { owner_id: string; created_at: string }
            next.set(p.id, p)
          }
          return next
        })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'availability' }, (payload) => {
        const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as Partial<AvailabilityRow>
        if (!row.pharmacy_id || row.medicine_id !== medicineRef.current) return
        const available = payload.eventType !== 'DELETE' && !!row.in_stock
        setInStock((prev) => {
          if (!prev) return prev
          const next = new Set(prev)
          if (available) next.add(row.pharmacy_id!)
          else next.delete(row.pharmacy_id!)
          return next
        })
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [])

  // التوفر للدواء المختار
  useEffect(() => {
    medicineRef.current = medicine?.id ?? null
    if (!medicine) return
    let alive = true
    supabase
      .from('availability')
      .select('pharmacy_id')
      .eq('medicine_id', medicine.id)
      .eq('in_stock', true)
      .then(({ data, error }) => {
        if (!alive) return
        if (error) setError(arError(error))
        setInStock(new Set((data ?? []).map((r) => r.pharmacy_id as string)))
      })
    return () => { alive = false }
  }, [medicine])

  const visible = useMemo(() => {
    let list = [...pharmacies.values()]
    if (medicine) list = inStock ? list.filter((p) => inStock.has(p.id)) : []
    return list.sort((a, b) => Number(b.is_open) - Number(a.is_open) || a.name.localeCompare(b.name, 'ar'))
  }, [pharmacies, medicine, inStock])

  const openCount = visible.filter((p) => p.is_open).length
  const suggestions = useMemo(
    () => (query.trim() && suggestOpen ? catalog.filter((m) => matchesMedicine(m, query)).slice(0, 6) : []),
    [catalog, query, suggestOpen],
  )

  const focusFromMap = useCallback((id: string) => {
    setActiveId(id)
    document.getElementById(`ph-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [])

  function selectMedicine(m: Medicine | null) {
    setInStock(null)
    setMedicine(m)
  }

  function choose(m: Medicine) {
    selectMedicine(m)
    setQuery(m.name)
    setSuggestOpen(false)
    setActiveId(null)
  }

  function clear() {
    selectMedicine(null)
    setQuery('')
    setActiveId(null)
  }

  const searching = !!medicine && inStock === null

  return (
    <div>
      {/* الخريطة */}
      <div className="relative h-[calc(100svh-4.5rem)] min-h-80">
        <CitizenMap
          pharmacies={visible}
          activeId={activeId}
          fitKey={`${medicine?.id ?? 'all'}:${loaded}:${searching}`}
          onSelect={focusFromMap}
        />

        <div className="absolute inset-x-3 top-3 z-10 mx-auto max-w-xl">
          <div className="rounded-xl border border-line bg-surface p-2 shadow-sm">
            <div className="flex items-center justify-between px-1 pb-2">
              <p className="text-lg font-bold text-primary">دوائي</p>
              <p className="text-xs text-fg-muted">صيدليات المناوبة · نواكشوط</p>
            </div>
            <div className="relative">
              <Search aria-hidden className="pointer-events-none absolute inset-y-0 start-3 my-auto size-5 text-fg-muted" />
              <input
                type="search"
                role="combobox"
                aria-expanded={suggestions.length > 0}
                aria-controls="med-suggestions"
                aria-label="ابحث عن دواء"
                placeholder="ابحث عن دواء… مثلاً Doliprane"
                className="w-full rounded-lg border border-line bg-bg py-3 ps-10 pe-10 text-base outline-none focus:border-primary focus:ring-2 focus:ring-accent/40"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setSuggestOpen(true); if (medicine) selectMedicine(null) }}
                onFocus={() => setSuggestOpen(true)}
                onKeyDown={(e) => { if (e.key === 'Enter' && suggestions[0]) choose(suggestions[0]) }}
              />
              {query && (
                <button type="button" aria-label="مسح البحث" onClick={clear}
                  className="absolute inset-y-0 end-2 my-auto grid size-8 place-items-center rounded-md text-fg-muted hover:bg-line/60">
                  <X aria-hidden className="size-4" />
                </button>
              )}
            </div>
            {suggestions.length > 0 && (
              <ul id="med-suggestions" role="listbox" className="mt-1 max-h-72 overflow-auto">
                {suggestions.map((m) => (
                  <li key={m.id} role="option" aria-selected={false}>
                    <button type="button" onClick={() => choose(m)} className="block w-full rounded-md px-3 py-2 text-start hover:bg-bg">
                      <span dir="ltr" className="font-medium">{m.name}</span>
                      <span dir="ltr" className="block text-sm text-fg-muted">{m.dci} · {m.form}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {query.trim() && suggestOpen && suggestions.length === 0 && !medicine && (
              <p className="px-3 py-2 text-sm text-fg-muted">لا يوجد دواء بهذا الاسم في الكتالوج.</p>
            )}
          </div>
        </div>
      </div>

      {/* القائمة */}
      <section className="mx-auto max-w-xl px-3 pb-10">
        <div className="sticky top-0 z-10 -mx-3 border-b border-line bg-bg/95 px-3 py-3 backdrop-blur">
          <p className="font-semibold">
            {!loaded || searching
              ? 'جارٍ التحميل…'
              : medicine
                ? `${openCount} مفتوحة من ${visible.length} صيدلية فيها الدواء`
                : `${openCount} صيدلية مفتوحة الآن`}
          </p>
          {error && <p role="alert" className="text-sm text-closed">{error}</p>}
        </div>

        {loaded && !searching && medicine && openCount === 0 && (
          <p className="mt-4 rounded-xl border border-line bg-surface p-4 text-fg-muted">
            لا توجد صيدلية مفتوحة فيها هذا الدواء الآن.
            {visible.length > 0 && ' هذه صيدليات مغلقة لديها الدواء:'}
          </p>
        )}
        {loaded && !medicine && visible.length === 0 && (
          <p className="mt-4 rounded-xl border border-line bg-surface p-4 text-fg-muted">لا توجد صيدليات مسجّلة بعد.</p>
        )}

        <div className="mt-4 space-y-3">
          {visible.map((p) => (
            <PharmacyCard key={p.id} pharmacy={p} medicine={medicine} active={p.id === activeId} onFocus={() => setActiveId(p.id)} />
          ))}
        </div>
      </section>
    </div>
  )
}
