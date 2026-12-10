import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import { NOUAKCHOTT } from '../lib/types'

export type MapPharmacy = { id: string; name: string; lat: number; lng: number; is_open: boolean }

const OPEN = '#1E7A46'
const CLOSED = '#A3A39D'

export default function CitizenMap({
  pharmacies,
  activeId,
  fitKey,
  onSelect,
}: {
  pharmacies: MapPharmacy[]
  activeId: string | null
  /** يتغيّر عندما يجب إعادة ضبط الإطار على النتائج */
  fitKey: string
  onSelect: (id: string) => void
}) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const latest = useRef({ pharmacies, onSelect })

  useEffect(() => {
    latest.current = { pharmacies, onSelect }
  }, [pharmacies, onSelect])

  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { center: NOUAKCHOTT, zoom: 13, zoomControl: false })
    L.control.zoom({ position: 'bottomleft' }).addTo(m)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m)
    layer.current = L.layerGroup().addTo(m)
    map.current = m
    return () => {
      m.remove()
      map.current = null
      layer.current = null
    }
  }, [])

  // العلامات: المغلقة أولاً ثم المفتوحة فوقها
  useEffect(() => {
    const g = layer.current
    if (!g) return
    g.clearLayers()
    const ordered = [...pharmacies].sort((a, b) => Number(a.is_open) - Number(b.is_open))
    for (const p of ordered) {
      const active = p.id === activeId
      L.circleMarker([p.lat, p.lng], {
        radius: active ? 12 : 8,
        color: active ? '#1C1C1A' : '#FFFFFF',
        weight: active ? 3 : 2,
        fillColor: p.is_open ? OPEN : CLOSED,
        fillOpacity: 1,
      })
        .bindTooltip(p.name, { direction: 'top', offset: [0, -8] })
        .on('click', () => latest.current.onSelect(p.id))
        .addTo(g)
    }
  }, [pharmacies, activeId])

  // إعادة الإطار عند تغيير البحث
  useEffect(() => {
    const m = map.current
    const list = latest.current.pharmacies
    if (!m || list.length === 0) return
    // بدون بحث: لا نقترب أكثر من مستوى المدينة
    const maxZoom = fitKey.startsWith('all:') ? 13 : 15
    if (list.length === 1) m.setView([list[0].lat, list[0].lng], maxZoom)
    else m.fitBounds(L.latLngBounds(list.map((p) => [p.lat, p.lng])), { padding: [48, 48], maxZoom })
  }, [fitKey])

  // التمركز على الصيدلية المختارة من القائمة
  useEffect(() => {
    const m = map.current
    const p = latest.current.pharmacies.find((x) => x.id === activeId)
    if (m && p) m.panTo([p.lat, p.lng])
  }, [activeId])

  return <div ref={el} dir="ltr" className="map-muted h-full w-full" />
}
