import { Search, X } from 'lucide-react'
import {
  useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type CSSProperties, type PointerEvent as ReactPointerEvent,
} from 'react'
import CitizenMap, { type Insets, type MapHandle } from '../citizen/CitizenMap'
import PharmacyCard, { type PublicPharmacy } from '../citizen/PharmacyCard'
import LangSwitch from '../components/LangSwitch'
import { useI18n } from '../lib/i18n'
import { arError } from '../lib/errors'
import { matchesMedicine } from '../lib/medicines'
import { reducedMotion } from '../lib/motion'
import { supabase } from '../lib/supabase'
import type { Medicine } from '../lib/types'

type AvailabilityRow = { pharmacy_id: string; medicine_id: string; in_stock: boolean }

const PHARMACY_COLUMNS = 'id, name, quartier, phone, lat, lng, is_open, updated_at'
const DESKTOP = 1024
const PANEL_W = 400
const PEEK = 0.42 // ارتفاع الـ sheet المطوي من ارتفاع الشاشة

function Logo() {
  return (
    <span aria-hidden className="grid size-10 place-items-center rounded-xl bg-white shadow-[0_4px_12px_-2px_rgb(0_0_0/0.25)]">
      <svg viewBox="0 0 24 24" className="size-5"><path d="M9.5 3h5v6.5H21v5h-6.5V21h-5v-6.5H3v-5h6.5z" fill="#0F5A3F" /></svg>
    </span>
  )
}

export default function Citizen() {
  const { t, dir, openNoun } = useI18n()
  // ---------------- البيانات ----------------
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

  // Realtime: عدّادات الوميض + آخر حدث
  const [changed, setChanged] = useState<Record<string, number>>({})
  const [liveEvent, setLiveEvent] = useState<{ key: string; vars: Record<string, string>; n: number } | null>(null)

  const live = useRef({ pharmacies, medicine, inStock })
  useEffect(() => {
    live.current = { pharmacies, medicine, inStock }
  }, [pharmacies, medicine, inStock])

  const bump = useCallback((id: string, key: string, vars: Record<string, string>) => {
    setChanged((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }))
    setLiveEvent((e) => ({ key, vars, n: (e?.n ?? 0) + 1 }))
  }, [])

  useEffect(() => {
    if (!liveEvent) return
    const timer = setTimeout(() => setLiveEvent(null), 4000)
    return () => clearTimeout(timer)
  }, [liveEvent])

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
        if (payload.eventType === 'DELETE') {
          const id = (payload.old as { id: string }).id
          setPharmacies((prev) => { const next = new Map(prev); next.delete(id); return next })
          return
        }
        const { owner_id: _o, created_at: _c, ...p } = payload.new as PublicPharmacy & { owner_id: string; created_at: string }
        const before = live.current.pharmacies.get(p.id)
        setPharmacies((prev) => new Map(prev).set(p.id, p))
        if (!before) bump(p.id, '{name} انضمّت إلى دوائي', { name: p.name })
        else if (before.is_open !== p.is_open) bump(p.id, p.is_open ? '{name} فتحت الآن' : '{name} أغلقت', { name: p.name })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'availability' }, (payload) => {
        const row = (payload.eventType === 'DELETE' ? payload.old : payload.new) as Partial<AvailabilityRow>
        const { medicine: med, inStock: set, pharmacies: phs } = live.current
        if (!row.pharmacy_id || !med || !set || row.medicine_id !== med.id) return
        const id = row.pharmacy_id
        const available = payload.eventType !== 'DELETE' && !!row.in_stock
        if (set.has(id) === available) return
        setInStock((prev) => {
          if (!prev) return prev
          const next = new Set(prev)
          if (available) next.add(id)
          else next.delete(id)
          return next
        })
        const name = phs.get(id)?.name ?? 'صيدلية'
        bump(id, available ? '{med} توفّر الآن في {name}' : '{med} نفد في {name}', { med: med.name, name })
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [bump])

  // التوفر للدواء المختار
  useEffect(() => {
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

  const openTotal = useMemo(() => [...pharmacies.values()].filter((p) => p.is_open).length, [pharmacies])
  const openVisible = visible.filter((p) => p.is_open).length
  const searching = !!medicine && inStock === null

  const suggestions = useMemo(
    () => (query.trim() && suggestOpen ? catalog.filter((m) => matchesMedicine(m, query)).slice(0, 6) : []),
    [catalog, query, suggestOpen],
  )

  // ---------------- التخطيط ----------------
  const barRef = useRef<HTMLDivElement>(null)
  const [barH, setBarH] = useState(132)
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))

  useEffect(() => {
    const el = barRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setBarH(el.offsetHeight))
    ro.observe(el)
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => { ro.disconnect(); window.removeEventListener('resize', onResize) }
  }, [])

  const isDesktop = vp.w >= DESKTOP
  const peekPx = Math.round(vp.h * PEEK)
  const fullPx = vp.h - barH - 24

  const insets = useMemo<Insets>(
    () => isDesktop
      ? (dir === 'rtl' ? { top: 24, bottom: 24, left: 24, right: PANEL_W + 36 } : { top: 24, bottom: 24, left: PANEL_W + 36, right: 24 })
      : { top: barH + 24, bottom: peekPx + 8, left: 16, right: 16 },
    [isDesktop, barH, peekPx, dir],
  )

  // ---------------- الـ bottom sheet ----------------
  const [expanded, setExpanded] = useState(false)
  const [dragH, setDragH] = useState<number | null>(null)
  const drag = useRef<{ startY: number; startH: number } | null>(null)

  function onHandleDown(e: ReactPointerEvent) {
    if (isDesktop || (e.target as HTMLElement).closest('a')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { startY: e.clientY, startH: expanded ? fullPx : peekPx }
  }
  function onHandleMove(e: ReactPointerEvent) {
    const d = drag.current
    if (!d) return
    const h = d.startH + (d.startY - e.clientY)
    setDragH(Math.max(120, Math.min(fullPx, h)))
  }
  function onHandleUp(e: ReactPointerEvent) {
    const d = drag.current
    if (!d) return
    drag.current = null
    if (Math.abs(e.clientY - d.startY) < 6) setExpanded((x) => !x)
    else setExpanded((dragH ?? d.startH) > (peekPx + fullPx) / 2)
    setDragH(null)
  }

  const sheetHeight = isDesktop ? undefined : dragH ?? (expanded ? fullPx : peekPx)

  // ---------------- الخريطة ↔ القائمة ----------------
  const mapRef = useRef<MapHandle>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const focusFromMap = useCallback((id: string) => {
    setActiveId(id)
    document.getElementById(`ph-${id}`)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'nearest' })
  }, [])

  function focusFromCard(id: string) {
    setActiveId(id)
    setExpanded(false)
    mapRef.current?.flyTo(id)
  }

  // FLIP: البطاقة التي فُتحت تنزلق إلى الأعلى
  const flipPrev = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const root = listRef.current
    if (!root) return
    const next = new Map<string, number>()
    const calm = reducedMotion()
    root.querySelectorAll<HTMLElement>('[data-flip]').forEach((el) => {
      const id = el.dataset.flip!
      const top = el.offsetTop
      next.set(id, top)
      const old = flipPrev.current.get(id)
      if (!calm && old !== undefined && old !== top) {
        el.animate([{ transform: `translateY(${old - top}px)` }, { transform: 'none' }], {
          duration: 600,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        })
      }
    })
    flipPrev.current = next
  }, [visible])

  // ---------------- البحث ----------------
  function selectMedicine(m: Medicine | null) {
    setInStock(null)
    setMedicine(m)
    setActiveId(null)
  }
  function choose(m: Medicine) {
    selectMedicine(m)
    setQuery(m.name)
    setSuggestOpen(false)
  }
  function clear() {
    selectMedicine(null)
    setQuery('')
  }

  const summary = !loaded || searching
    ? t('جارٍ التحميل…')
    : medicine
      ? t('{n} صيدلية لديها {med} · {open} مفتوحة', { n: visible.length, med: medicine.name, open: openVisible })
      : t('{n} صيدلية مسجّلة', { n: visible.length })

  return (
    <div className="relative h-svh overflow-hidden" style={{ '--bar-h': `${barH}px` } as CSSProperties}>
      <div className="absolute inset-0">
        <CitizenMap
          ref={mapRef}
          pharmacies={visible}
          activeId={activeId}
          changed={changed}
          fitKey={`${medicine?.id ?? 'all'}:${loaded}:${searching}`}
          insets={insets}
          onSelect={focusFromMap}
        />
      </div>

      {/* الشريط العلوي العائم */}
      <div ref={barRef} className="absolute inset-x-3 top-3 z-20 lg:inset-x-auto lg:start-3 lg:w-[400px]">
        <div className="overflow-hidden rounded-2xl shadow-[0_18px_40px_-14px_rgb(10_61_43/0.6),0_2px_6px_rgb(10_61_43/0.18)]">
          <div className="bg-linear-to-br from-primary to-primary-deep px-4 pb-4 pt-4 text-white">
          <div className="flex items-center gap-3">
            <Logo />
            <p className="text-3xl font-bold leading-none tracking-tight">دوائي</p>
            <span className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white ring-1 ring-inset ring-white/20">
              <span className="live-dot" aria-hidden /> {t('مباشر')}
            </span>
            <LangSwitch tone="dark" />
          </div>
          <p aria-live="polite" className="mt-3 flex items-baseline gap-2">
            {loaded ? (
              <span key={openTotal} className="fade-in inline-flex items-baseline gap-2">
                <span className="text-4xl font-bold leading-none tabular-nums text-accent">{openTotal}</span>
                <span className="text-base font-semibold">{openNoun(openTotal)}</span>
              </span>
            ) : (
              <span className="text-base font-semibold">{t('جارٍ التحميل…')}</span>
            )}
            <span className="text-sm text-white/60">· {t('نواكشوط')}</span>
          </p>

          <div className="relative mt-4">
            <Search aria-hidden className="pointer-events-none absolute inset-y-0 start-4 my-auto size-6 text-primary" />
            <input
              type="search"
              role="combobox"
              aria-expanded={suggestions.length > 0}
              aria-controls="med-suggestions"
              aria-autocomplete="list"
              aria-label={t('ابحث عن دواء')}
              placeholder={t('ابحث عن دواء… مثلاً Doliprane')}
              className="h-14 w-full rounded-2xl border-0 bg-white ps-13 pe-12 text-lg font-medium text-fg shadow-[0_8px_24px_-8px_rgb(0_0_0/0.35)] outline-none transition-shadow placeholder:font-normal placeholder:text-fg-muted/80 focus:ring-4 focus:ring-accent/50"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setSuggestOpen(true); if (medicine) selectMedicine(null) }}
              onFocus={() => setSuggestOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && suggestions[0]) choose(suggestions[0])
                if (e.key === 'Escape') setSuggestOpen(false)
              }}
            />
            {query && (
              <button type="button" aria-label={t('مسح البحث')} onClick={clear}
                className="absolute inset-y-0 end-3 my-auto grid size-9 place-items-center rounded-full bg-bg text-fg hover:bg-line">
                <X aria-hidden className="size-4" />
              </button>
            )}
          </div>
          </div>

          {suggestions.length > 0 && (
            <ul id="med-suggestions" role="listbox" className="fade-in max-h-72 overflow-auto bg-surface p-2">
              {suggestions.map((m) => (
                <li key={m.id} role="option" aria-selected={false}>
                  <button type="button" onClick={() => choose(m)} className="block w-full rounded-xl px-3 py-2.5 text-start hover:bg-accent-soft">
                    <span dir="ltr" className="font-medium">{m.name}</span>
                    <span dir="ltr" className="block text-sm text-fg-muted">{m.dci} · {m.form}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {query.trim() && suggestOpen && suggestions.length === 0 && !medicine && (
            <p className="bg-surface px-4 py-3 text-sm text-fg-muted">{t('لا يوجد دواء بهذا الاسم في الكتالوج.')}</p>
          )}
        </div>

        {liveEvent && (
          <p key={liveEvent.n} role="status"
            className="fade-in mx-auto mt-2 flex w-fit items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium shadow-[0_1px_3px_rgb(28_28_26/0.06)]">
            <span className="live-dot" aria-hidden /> {t(liveEvent.key, liveEvent.vars)}
          </p>
        )}
      </div>

      {/* الـ bottom sheet / اللوحة الجانبية */}
      <section
        aria-label={t('قائمة الصيدليات')}
        style={{ height: sheetHeight }}
        className={`absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-3xl border-t border-line bg-bg shadow-[0_-18px_48px_-12px_rgb(10_61_43/0.45),0_-2px_8px_rgb(10_61_43/0.12)] lg:inset-x-auto lg:start-3 lg:bottom-3 lg:top-[calc(var(--bar-h)+24px)] lg:w-[400px] lg:rounded-3xl lg:border lg:shadow-[0_18px_48px_-12px_rgb(10_61_43/0.45)] ${
          dragH === null ? 'transition-[height] duration-300 ease-out' : ''
        }`}
      >
        <div
          onPointerDown={onHandleDown}
          onPointerMove={onHandleMove}
          onPointerUp={onHandleUp}
          onPointerCancel={onHandleUp}
          className="shrink-0 touch-none select-none px-5 pb-3 pt-3 lg:pt-4"
        >
          <button
            type="button"
            aria-label={expanded ? t('طيّ القائمة') : t('توسيع القائمة')}
            aria-expanded={expanded}
            onClick={(e) => { if (e.detail === 0) setExpanded((x) => !x) /* لوحة المفاتيح فقط؛ اللمس يمرّ عبر pointerup */ }}
            className="mx-auto mb-3 block h-1.5 w-12 rounded-full bg-fg-muted/30 lg:hidden"
          />
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm font-semibold">{summary}</p>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer"
              className="shrink-0 text-[11px] text-fg-muted hover:underline" dir="ltr">
              © OpenStreetMap
            </a>
          </div>
          {error && <p role="alert" className="text-sm text-closed">{error}</p>}
        </div>

        <div ref={listRef} className="relative min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 pb-6">
          {loaded && !searching && medicine && openVisible === 0 && (
            <p className="rise rounded-xl border border-line bg-surface p-4 text-fg-muted">
              {t('لا توجد صيدلية مفتوحة فيها هذا الدواء الآن.')}
              {visible.length > 0 && t(' هذه صيدليات مغلقة لديها الدواء:')}
            </p>
          )}
          {loaded && !medicine && visible.length === 0 && (
            <p className="rounded-xl border border-line bg-surface p-4 text-fg-muted">{t('لا توجد صيدليات مسجّلة بعد.')}</p>
          )}

          {visible.map((p, i) => (
            <PharmacyCard
              key={p.id}
              pharmacy={p}
              medicine={medicine}
              active={p.id === activeId}
              flash={changed[p.id] ?? 0}
              index={i}
              onFocus={() => focusFromCard(p.id)}
            />
          ))}
        </div>
      </section>
    </div>
  )
}
