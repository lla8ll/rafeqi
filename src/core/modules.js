// يقرأ السجل (registry) ويوفّر للتطبيق الوحدات المفعّلة ومساراتها وأزرارها
import { useMemo } from 'react'
import registry from '../modules/registry.js'
import { useStore, readJSON, writeJSON, uid, touchKeys } from './storage.js'

const ids = new Set()
for (const m of registry) {
  if (ids.has(m.id)) throw new Error(`Module id مكرر في registry: ${m.id}`)
  ids.add(m.id)
}

export const allModules = [...registry].sort((a, b) => a.order - b.order)

export function useModuleToggles() {
  return useStore('core', 'modules', {})
}

export function isEnabled(m, toggles) {
  if (m.core) return true
  return toggles[m.id] ?? m.defaultEnabled
}

export function useEnabledModules() {
  const [toggles] = useModuleToggles()
  return useMemo(() => allModules.filter((m) => isEnabled(m, toggles)), [toggles])
}

/** يملأ البيانات التجريبية مرة واحدة لكل وحدة */
export function seedDemoData() {
  const seeded = readJSON('core', 'seeded', {})
  let changed = false
  for (const m of allModules) {
    if (!m.seed || seeded[m.id]) continue
    const api = {
      get: (key, fb) => readJSON(m.storage, key, fb),
      set: (key, v) => writeJSON(m.storage, key, v),
      uid,
    }
    try { m.seed(api) } catch (e) { console.warn('seed failed', m.id, e) }
    seeded[m.id] = true
    changed = true
  }
  if (changed) writeJSON('core', 'seeded', seeded)
}

/** يحذف كل عنصر عليه demo:true داخل مصفوفات أي وحدة */
export function clearDemoData() {
  let removed = 0
  const strip = (v) => {
    if (Array.isArray(v)) {
      const out = v.filter((x) => !(x && typeof x === 'object' && x.demo === true))
      removed += v.length - out.length
      return out.map(strip)
    }
    if (v && typeof v === 'object') {
      const o = {}
      for (const [k, val] of Object.entries(v)) o[k] = strip(val)
      return o
    }
    return v
  }
  const keys = []
  for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i))
  for (const k of keys) {
    if (!k?.startsWith('rafeqi:') || k.startsWith('rafeqi:core:')) continue
    try {
      const v = JSON.parse(localStorage.getItem(k))
      if (v && !Array.isArray(v) && typeof v === 'object' && v.demo === true) { localStorage.removeItem(k); touchKeys([k]); removed++; continue }
      const next = JSON.stringify(strip(v))
      if (next !== localStorage.getItem(k)) { localStorage.setItem(k, next); touchKeys([k]) }
    } catch { /* not JSON */ }
  }
  return removed
}

export function hasDemoData() {
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k?.startsWith('rafeqi:') && !k.startsWith('rafeqi:core:') && localStorage.getItem(k)?.includes('"demo":true')) return true
  }
  return false
}
