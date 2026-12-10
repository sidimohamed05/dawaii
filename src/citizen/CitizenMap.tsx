import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { reducedMotion } from '../lib/motion'
import { NOUAKCHOTT } from '../lib/types'

export type MapPharmacy = { id: string; name: string; lat: number; lng: number; is_open: boolean }
/** المساحة التي تغطيها الواجهة فوق الخريطة، بالبكسل */
export type Insets = { top: number; bottom: number; left: number; right: number }
export type MapHandle = { flyTo: (id: string) => void }

const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 3h5v6.5H21v5h-6.5V21h-5v-6.5H3v-5h6.5z" fill="#fff"/></svg>'

function markerIcon(open: boolean, active: boolean) {
  return L.divIcon({
    className: 'ph-marker-wrap',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    html: `<div class="ph-marker ${open ? 'is-open' : 'is-closed'}${active ? ' is-active' : ''}">${
      open ? '<span class="ph-ring"></span>' : ''
    }<span class="ph-dot">${CROSS}</span></div>`,
  })
}

/** حدود التكبير عند عرض كل الصيدليات: المدينة تبقى ظاهرة */
const CITY_MIN_ZOOM = 12
const CITY_MAX_ZOOM = 13

export default function CitizenMap({
  ref,
  pharmacies,
  activeId,
  changed,
  fitKey,
  insets,
  onSelect,
}: {
  ref?: Ref<MapHandle>
  pharmacies: MapPharmacy[]
  activeId: string | null
  /** id -> عدّاد: كلما زاد، تنبض العلامة */
  changed: Record<string, number>
  fitKey: string
  insets: Insets
  onSelect: (id: string) => void
}) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const markers = useRef(new Map<string, { marker: L.Marker; key: string }>())
  const popped = useRef<Record<string, number>>({})
  const latest = useRef({ pharmacies, onSelect, insets })

  useEffect(() => {
    latest.current = { pharmacies, onSelect, insets }
  }, [pharmacies, onSelect, insets])

  /** مركز يجعل النقطة في منتصف الجزء الظاهر من الخريطة */
  function centerFor(m: L.Map, ll: L.LatLngExpression, zoom: number) {
    const i = latest.current.insets
    const offset = L.point((i.left - i.right) / 2, (i.top - i.bottom) / 2)
    return m.unproject(m.project(ll, zoom).subtract(offset), zoom)
  }

  useImperativeHandle(ref, () => ({
    flyTo(id) {
      const m = map.current
      const p = latest.current.pharmacies.find((x) => x.id === id)
      if (!m || !p) return
      const zoom = Math.max(m.getZoom(), 15)
      const target = centerFor(m, [p.lat, p.lng], zoom)
      if (reducedMotion()) m.setView(target, zoom, { animate: false })
      else m.flyTo(target, zoom, { duration: 0.9 })
    },
  }), [])

  useEffect(() => {
    if (!el.current) return
    const calm = reducedMotion()
    const m = L.map(el.current, {
      center: NOUAKCHOTT,
      zoom: CITY_MAX_ZOOM,
      zoomControl: false,
      attributionControl: false, // الإسناد معروض في الشريط السفلي
      zoomAnimation: !calm,
      fadeAnimation: !calm,
      markerZoomAnimation: !calm,
    })
    L.control.zoom({ position: 'bottomleft' }).addTo(m)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(m)
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    const all = markers.current
    return () => {
      m.remove()
      map.current = null
      layer.current = null
      all.clear()
    }
  }, [])

  // مزامنة العلامات دون إعادة إنشائها (حتى لا تنقطع النبضة)
  useEffect(() => {
    const g = layer.current
    if (!g) return
    const seen = new Set<string>()
    for (const p of pharmacies) {
      seen.add(p.id)
      const active = p.id === activeId
      const key = `${p.is_open}|${active}`
      const z = active ? 2000 : p.is_open ? 1000 : 0
      const entry = markers.current.get(p.id)
      if (!entry) {
        const marker = L.marker([p.lat, p.lng], { icon: markerIcon(p.is_open, active), title: p.name, alt: p.name, zIndexOffset: z })
          .bindTooltip(p.name, { direction: 'top', offset: [0, -16] })
          .on('click', () => latest.current.onSelect(p.id))
          .addTo(g)
        markers.current.set(p.id, { marker, key })
      } else {
        entry.marker.setLatLng([p.lat, p.lng])
        if (entry.key !== key) {
          entry.marker.setIcon(markerIcon(p.is_open, active))
          entry.marker.setZIndexOffset(z)
          entry.key = key
        }
      }
    }
    for (const [id, entry] of markers.current) {
      if (!seen.has(id)) {
        g.removeLayer(entry.marker)
        markers.current.delete(id)
      }
    }
  }, [pharmacies, activeId])

  // نبضة "pop" عند تغيير Realtime
  useEffect(() => {
    for (const [id, n] of Object.entries(changed)) {
      if (popped.current[id] === n) continue
      popped.current[id] = n
      const node = markers.current.get(id)?.marker.getElement()?.querySelector<HTMLElement>('.ph-marker')
      if (!node) continue
      node.classList.remove('pop')
      void node.offsetWidth // إعادة تشغيل الحركة
      node.classList.add('pop')
    }
  }, [changed])

  // ضبط الإطار على النتائج
  useEffect(() => {
    const m = map.current
    const list = latest.current.pharmacies
    if (!m || list.length === 0) return
    const searching = !fitKey.startsWith('all:')
    const bounds = L.latLngBounds(list.map((p) => [p.lat, p.lng]))
    const i = latest.current.insets
    const pad = L.point(i.left + i.right + 64, i.top + i.bottom + 64)
    const fit = m.getBoundsZoom(bounds, false, pad)
    const zoom = searching ? Math.min(fit, 15) : Math.min(Math.max(fit, CITY_MIN_ZOOM), CITY_MAX_ZOOM)
    m.setView(centerFor(m, bounds.getCenter(), zoom), zoom, { animate: !reducedMotion() })
  }, [fitKey])

  return <div ref={el} dir="ltr" className="map-muted h-full w-full" />
}
