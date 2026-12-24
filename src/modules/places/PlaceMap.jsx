import { useEffect, useMemo } from 'react'
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { catOf } from './store.js'
import { DEFAULT_CENTER } from '../../core/geo.js'

const COLORS = { visited: '#7a1f2b', wish: '#f2711c', pick: '#2563eb' }
const iconCache = new Map()
export function pinIcon(status, emoji = '') {
  const key = `${status}:${emoji}`
  if (!iconCache.has(key)) {
    iconCache.set(key, L.divIcon({
      className: 'rafeqi-pin',
      html: `<div class="pin" style="background:${COLORS[status] || COLORS.visited}"><span>${emoji}</span></div>`,
      iconSize: [30, 30], iconAnchor: [15, 30],
    }))
  }
  return iconCache.get(key)
}
const meIcon = L.divIcon({ className: '', html: '<div class="rafeqi-me"></div>', iconSize: [18, 18], iconAnchor: [9, 9] })

function Fit({ points, me }) {
  const map = useMap()
  const key = points.map((p) => `${p.lat},${p.lng}`).join('|') + (me ? `|${me.lat},${me.lng}` : '')
  useEffect(() => {
    const all = [...points, ...(me && !me.fallback ? [me] : [])]
    if (all.length === 0) return
    if (all.length === 1) map.setView([all[0].lat, all[0].lng], 14)
    else map.fitBounds(L.latLngBounds(all.map((p) => [p.lat, p.lng])), { padding: [36, 36], maxZoom: 15 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map])
  return null
}

function Resize() {
  const map = useMap()
  useEffect(() => { const t = setTimeout(() => map.invalidateSize(), 250); return () => clearTimeout(t) }, [map])
  return null
}

function ClickToPick({ onPick }) {
  useMapEvents({ click: (e) => onPick?.({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }) })
  return null
}

export default function PlaceMap({ places = [], me, onSelect, onPick, picked, className = 'h-64', interactive = true, fit = true }) {
  const center = useMemo(() => {
    const p = picked || places[0] || me || DEFAULT_CENTER
    return [p.lat, p.lng]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-sand-200 isolate ${className}`} dir="ltr">
      <MapContainer center={center} zoom={12} className="size-full" zoomControl={interactive} dragging={interactive} scrollWheelZoom={interactive} touchZoom={interactive} doubleClickZoom={interactive} keyboard={interactive} attributionControl>
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
        <Resize />
        {fit && <Fit points={picked ? [picked] : places} me={me} />}
        {places.map((p) => (
          <Marker key={p.id} position={[p.lat, p.lng]} icon={pinIcon(p.status, catOf(p.category).emoji)} interactive={interactive} keyboard={interactive} eventHandlers={{ click: () => onSelect?.(p) }} />
        ))}
        {picked && <Marker position={[picked.lat, picked.lng]} icon={pinIcon('pick', '✓')} interactive={interactive} keyboard={interactive} />}
        {me && !me.fallback && <Marker position={[me.lat, me.lng]} icon={meIcon} interactive={false} keyboard={false} />}
        {onPick && <ClickToPick onPick={onPick} />}
      </MapContainer>
    </div>
  )
}
