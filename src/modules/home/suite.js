// Only navigation is grouped. An unavailable parent must never hide a child.
const apps = [
  ['blog', 'مدونة 3bot'], ['notes', '3bot Notes'],
  ['hafizati', 'حافظتي'], ['salary', '3bot Salary'],
]
const parent = new Map([
  ['agenda', 'notes'], ['debts', 'salary'], ['finance', 'salary'],
  ['prayer', 'sakina'], ['adhkar', 'sakina'], ['packing', 'travel'],
])

export function suiteGroups(enabled) {
  const items = enabled.filter(m => !m.core && m.id !== 'example' && m.navPlacement !== 'hidden')
  const targets = new Map(apps.map(([id, title]) =>
    [id, { id, title, href: 'https://' + id + '.3bot.dev/', children: [] }]))
  for (const m of items) {
    if (!parent.has(m.id)) targets.set(m.id, { ...m, children: [] })
  }
  for (const m of items) {
    if (!parent.has(m.id)) continue
    const group = targets.get(parent.get(m.id))
    if (group) group.children.push(m)
    else targets.set(m.id, { ...m, children: [] })
  }
  return [...targets.values()]
}
