import { useStore } from './storage.js'

export const firstPath = m => '/' + (m.routes[0]?.path || m.id).replace(/\/\*$/, '').replace(/\/:.*$/, '')

export function useLayout(modules, kind) {
  const nav = kind === 'shortcuts'
  const [saved, save] = useStore('core', kind, null)
  const options = nav
    ? modules.filter(m => m.id !== 'home' && (m.navPlacement !== 'hidden' || m.id === 'settings'))
      .flatMap(m => m.navItems.length ? m.navItems : [{ path: firstPath(m), label: m.title, icon: m.icon }])
      .map(item => ({ ...item, id: item.path }))
    : modules.filter(m => m.homeWidget && m.id !== 'home')
  const index = new Map(options.map(item => [item.id, item]))
  const limit = nav ? 3 : options.length
  const resolve = ids => [...new Set(ids)].map(id => index.get(id)).filter(Boolean).slice(0, limit)
  const defaults = resolve(nav ? ['/places', '/agenda', '/appointments'] : ['tasks', 'agenda', 'appointments'])
  const selected = Array.isArray(saved?.ids) ? resolve(saved.ids) : defaults
  return { options, selected, defaults, limit, save: items => save({ ids: items.map(item => item.id) }) }
}
