import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'
import { NOUAKCHOTT } from '../lib/types'

type LatLng = { lat: number; lng: number }

export default function LocationPicker({
  value,
  onChange,
}: {
  value: LatLng | null
  onChange: (v: LatLng) => void
}) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.CircleMarker | null>(null)
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    if (!el.current) return
    const m = L.map(el.current, { center: NOUAKCHOTT, zoom: 13 })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(m)
    m.on('click', (e: L.LeafletMouseEvent) => onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }))
    map.current = m
    return () => {
      m.remove()
      map.current = null
      marker.current = null
    }
  }, [])

  useEffect(() => {
    const m = map.current
    if (!m) return
    if (!value) {
      marker.current?.remove()
      marker.current = null
      return
    }
    if (marker.current) {
      marker.current.setLatLng([value.lat, value.lng])
    } else {
      marker.current = L.circleMarker([value.lat, value.lng], {
        radius: 9,
        color: '#0F5A3F',
        weight: 3,
        fillColor: '#3DBE8B',
        fillOpacity: 1,
      }).addTo(m)
    }
  }, [value])

  return <div ref={el} dir="ltr" className="map-muted map-picker h-56 w-full overflow-hidden rounded-lg border border-line" />
}
