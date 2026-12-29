// Retired destinations stay registered for old deep links, backups and storage.
const retired = new Set(['flashcards','huqooq'])
const parents = new Map([
  ['debts','finance'], ['prayer','sakina'], ['adhkar','sakina'],
  ['zakat','sakina'], ['packing','travel'],
])
const titles = new Map([
  ['finance','راتب وحسابات'], ['sakina','سكينة'],
  ['prayer','الصلاة'], ['adhkar','الأذكار'],
])
export const suiteTitle = m => titles.get(m.id) || m.title
export const isRetired = m => retired.has(m.id)
const integrations = new Map([['agenda','Notes'], ['finance','Salary']])
export function suiteGroups(enabled) {
  const items = enabled.filter(m => !m.core && m.id !== 'example' && !isRetired(m) && m.navPlacement !== 'hidden')
  const targets = new Map()
  for (const m of items) {
    if (parents.has(m.id)) continue
    targets.set(m.id, {...m,title:suiteTitle(m),integration:integrations.get(m.id),children:[]})
  }
  for (const m of items) {
    if (!parents.has(m.id)) continue
    const host = targets.get(parents.get(m.id))
    const child = {...m,title:suiteTitle(m)}
    if (host) host.children.push(child)
    else if (!['prayer','adhkar'].includes(m.id)) targets.set(m.id,{...child,legacy:true,children:[]})
  }
  return [
    ...targets.values(),
    {id:'blog',title:'مدونة 3BOT',href:'https://blog.3bot.dev/',children:[]},
    {id:'hafizati',title:'حافظتي',href:'https://hafizati.3bot.dev/',children:[]},
  ]
}
export const installationName = app => app.id === 'sakina' ? app.title : app.title+' · 3BOT'
