// منطق «تجهيزاتي» النقي — قوائم تجهيز من قوالب جاهزة قابلة للتعديل تُنسخ
// لقوائم جديدة بتواريخ دون تعديل الأصل، عناصر بمجموعات وتأشير ونسبة جاهزية،
// وطباعة/مشاركة نصية. تعمل دون اتصال.
// قائمة: { id, title, templateId?, date?, linkedLabel?, createdAt }
// عنصر:  { id, listId, label, group, done }

export const NS = 'packing'
export const ACCENT = '#0369a1'
export const GROUPS = ['وثائق', 'ملابس', 'أدوية وعناية', 'إلكترونيات', 'أكل وشرب', 'أخرى']

export const TEMPLATES = [
  {
    id: 'travel', title: 'سفر', icon: '✈️',
    items: [
      ['وثائق', 'جواز السفر / الهوية'], ['وثائق', 'تذاكر وحجوزات'], ['وثائق', 'بطاقات بنكية ونقد'],
      ['ملابس', 'ملابس بعدد الأيام'], ['ملابس', 'ملابس نوم'], ['ملابس', 'حذاء مريح'],
      ['أدوية وعناية', 'أدوية شخصية'], ['أدوية وعناية', 'فرشاة ومعجون أسنان'], ['أدوية وعناية', 'مزيل عرق وعطر'],
      ['إلكترونيات', 'شاحن الجوال'], ['إلكترونيات', 'سماعات'], ['إلكترونيات', 'باور بانك'],
      ['أخرى', 'نظارة شمسية'], ['أخرى', 'كيس للملابس المتسخة'],
    ],
  },
  {
    id: 'umrah', title: 'عمرة / حج', icon: '🕋',
    items: [
      ['وثائق', 'جواز السفر / الهوية'], ['وثائق', 'تصريح العمرة / الحج'], ['وثائق', 'حجز السكن والنقل'],
      ['ملابس', 'ملابس الإحرام'], ['ملابس', 'عباية / ثياب مريحة'], ['ملابس', 'حذاء مشي مريح'], ['ملابس', 'جوارب'],
      ['أدوية وعناية', 'أدوية شخصية'], ['أدوية وعناية', 'كريم مرطب بلا عطر'], ['أدوية وعناية', 'مناديل ومعقم'],
      ['إلكترونيات', 'شاحن الجوال'], ['إلكترونيات', 'باور بانك'],
      ['أكل وشرب', 'تمر ومكسرات للطريق'], ['أخرى', 'مظلة شمسية'], ['أخرى', 'حقيبة ظهر خفيفة'],
    ],
  },
  {
    id: 'work', title: 'دوام', icon: '💼',
    items: [
      ['وثائق', 'بطاقة العمل / الهوية'], ['إلكترونيات', 'لابتوب وشاحنه'], ['إلكترونيات', 'سماعات'],
      ['أكل وشرب', 'وجبة أو سناك'], ['أكل وشرب', 'قارورة ماء'], ['أدوية وعناية', 'مناديل'],
      ['أخرى', 'مفاتيح'], ['أخرى', 'محفظة'],
    ],
  },
  {
    id: 'car', title: 'طوارئ سيارة', icon: '🚗',
    items: [
      ['وثائق', 'رخصة القيادة والاستمارة'], ['أخرى', 'إطار احتياطي ورافعة'], ['أخرى', 'كابل اشتراك بطارية'],
      ['أخرى', 'مثلث تحذير'], ['أخرى', 'مصباح يدوي'], ['أدوية وعناية', 'حقيبة إسعافات أولية'],
      ['أكل وشرب', 'ماء احتياطي'], ['إلكترونيات', 'شاحن سيارة'],
    ],
  },
  {
    id: 'visit', title: 'زيارة عائلية', icon: '🏡',
    items: [
      ['أخرى', 'هدية أو ضيافة'], ['ملابس', 'ملابس مناسبة'], ['ملابس', 'ملابس نوم إن بقيت'],
      ['أدوية وعناية', 'فرشاة أسنان'], ['إلكترونيات', 'شاحن الجوال'], ['وثائق', 'الهوية والمحفظة'],
    ],
  },
]
export const templateOf = (id) => TEMPLATES.find((t) => t.id === id) || null

const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))

export function normalizeList(l = {}) {
  return {
    ...l,
    title: String(l.title || '').trim().slice(0, 100),
    templateId: templateOf(l.templateId)?.id || null,
    date: isISODate(l.date) ? l.date : '',
    linkedLabel: String(l.linkedLabel || '').trim().slice(0, 100),
    createdAt: isISODate(l.createdAt) ? l.createdAt : '',
  }
}
export function normalizeItem(it = {}) {
  return {
    ...it, listId: String(it.listId || ''),
    label: String(it.label || '').trim().slice(0, 120),
    group: GROUPS.includes(it.group) ? it.group : 'أخرى',
    done: !!it.done,
  }
}

export const itemsOf = (items, listId) =>
  (items || []).map(normalizeItem).filter((i) => i.listId === listId)

export function readiness(items, listId) {
  const list = itemsOf(items, listId)
  const done = list.filter((i) => i.done).length
  return {
    done, total: list.length,
    pct: list.length ? Math.round((done / list.length) * 100) : 0,
    complete: list.length > 0 && done === list.length,
  }
}

// نسخ قالب لقائمة جديدة: عناصر جديدة غير مؤشرة، والأصل لا يُمسّ
export function instantiateTemplate(templateId, uidFn) {
  const t = templateOf(templateId)
  if (!t) return null
  const listId = uidFn()
  return {
    list: { id: listId, title: t.title, templateId: t.id },
    items: t.items.map(([group, label]) => ({ id: uidFn(), listId, group, label, done: false })),
  }
}

// نسخ قائمة قائمة لقائمة جديدة بعناصر غير مؤشرة
export function duplicateList(list, items, uidFn) {
  const src = normalizeList(list)
  const listId = uidFn()
  return {
    list: { id: listId, title: `${src.title} (نسخة)`, templateId: src.templateId, linkedLabel: src.linkedLabel },
    items: itemsOf(items, src.id).map((i) => ({ id: uidFn(), listId, group: i.group, label: i.label, done: false })),
  }
}

export function groupItems(items) {
  const out = []
  for (const g of GROUPS) {
    const inGroup = items.filter((i) => i.group === g)
    if (inGroup.length) out.push({ group: g, items: inGroup })
  }
  return out
}

// نص للمشاركة أو الطباعة
export function listToText(list, items) {
  const l = normalizeList(list)
  const r = readiness(items, l.id)
  const lines = [`قائمة تجهيز: ${l.title}${l.date ? ` — ${l.date}` : ''} (الجاهزية ${r.pct}٪)`]
  for (const { group, items: gi } of groupItems(itemsOf(items, l.id))) {
    lines.push(`\n${group}:`)
    for (const i of gi) lines.push(`${i.done ? '☑' : '☐'} ${i.label}`)
  }
  return lines.join('\n')
}

export function summary(lists, items) {
  const all = (lists || []).map(normalizeList)
  const active = all.filter((l) => !readiness(items, l.id).complete)
  return {
    count: all.length,
    activeCount: active.length,
    nearest: active.filter((l) => l.date).sort((a, b) => a.date.localeCompare(b.date))[0] || null,
  }
}
