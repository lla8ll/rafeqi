import React, { useEffect, useState, useRef } from 'react'
import { Gate, Status, useList, persist } from '../bridge.jsx'
import Classic from '../../modules/family/ui.jsx'
import css from './style.css?inline'
export default function Center() {
  return (
    <Gate css={css} Classic={Classic}>
      <App />
    </Gate>
  )
}
import {
  House,
  CalendarDays,
  Users,
  ShoppingBasket,
  HeartPulse,
  Check,
  Plus,
  ChevronLeft,
  ChevronRight,
  Wallet,
  Phone,
  School,
  Camera,
  NotebookTabs,
  ClipboardCheck,
  Gift,
  Share2,
  FolderLock,
  Settings2,
  Bell,
  ShieldCheck,
  Trash2,
  Search,
  Clock,
  TreePine,
  LayoutGrid,
  X,
  ArrowRight,
  Pencil,
  CalendarPlus,
  Sun,
  Download,
  Contact,
  Menu,
  Star,
  MapPin,
  Network,
  ArrowUpLeft,
} from 'lucide-react'

import Art from './Art.jsx'
function Share({ rows, notify }) {
  const [kind, select] = useState('shop')
  const text = rows
    .filter((x) => x.k === kind && !x.done)
    .map((x) => [x.title, x.qty, x.date, x.time].filter(Boolean).join(' · '))
    .join('\n')
  return (
    <article>
      <h3>مشاركة قائمة</h3>
      <div className="tabs">
        {['shop', 'calendar', 'tasks'].map((k) => (
          <button key={k} className={k === kind ? 'active' : ''} onClick={() => select(k)}>
            {screens[k][0]}
          </button>
        ))}
      </div>
      {text ? (
        <>
          <p style={{ whiteSpace: 'pre-line' }}>{text}</p>
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text)
                notify('نُسخت القائمة')
              } catch {
                window.prompt('انسخ القائمة', text)
              }
            }}
          >
            نسخ النص
          </button>
        </>
      ) : (
        <p>ما عندك عناصر مفتوحة في القائمة.</p>
      )}
    </article>
  )
}
import { day, date, shift, fmt, money, id, agenda, unpack, merge, validParents } from './data.js'
import { encryptBackup, decryptBackup } from '../../core/backup.js'
import { RELATIONS, GIFT_STATUSES, giftStatusLabel } from '../../modules/family/logic.js'
const family = 'people',
  member = ['member', 'فرد العائلة', 'person'],
  when = ['date', 'التاريخ', 'date'],
  time = ['time', 'الوقت', 'time'],
  note = ['note', 'ملاحظات', 'textarea'],
  img = ['photo', 'صورة', 'photo'],
  phone = ['phone', 'رقم التواصل', 'tel']
const screens = {
  home: ['اليوم', House],
  people: [
    'عائلتي',
    Users,
    'فرد',
    ['title', 'الاسم'],
    ['relation', 'صلة القرابة', RELATIONS],
    img,
    phone,
    ['birthDate', 'تاريخ الميلاد', 'date'],
    ['parents', 'الوالدان في الشجرة', 'parents'],
    ['clothes', 'مقاس الملابس'],
    ['shoes', 'مقاس الحذاء'],
    note,
  ],
  calendar: [
    'التقويم',
    CalendarDays,
    'موعد',
    ['title', 'المناسبة'],
    ['type', 'النوع', ['تجمّع', 'زيارة', 'إجازة', 'موعد', 'مناسبة']],
    ['date', 'التاريخ', 'date', true],
    time,
    ['place', 'المكان'],
    member,
    note,
  ],
  tasks: [
    'المهام',
    ClipboardCheck,
    'مهمة',
    ['title', 'المهمة'],
    ['member', 'المسؤول', 'person'],
    when,
    time,
    note,
  ],
  shop: [
    'المقاضي',
    ShoppingBasket,
    'صنف',
    ['title', 'اسم الصنف'],
    ['qty', 'الكمية'],
    ['type', 'الفئة', ['تموين', 'خضار وفواكه', 'مخبوزات', 'منظفات', 'أخرى']],
    member,
  ],
  money: [
    'الميزانية',
    Wallet,
    'حركة مالية',
    ['title', 'البيان'],
    ['type', 'النوع', ['مصروف', 'التزام', 'ميزانية', 'دخل']],
    ['amount', 'المبلغ بالريال', 'number', true],
    ['date', 'التاريخ', 'date', true],
    member,
    note,
  ],
  health: [
    'الصحة',
    HeartPulse,
    'سجل صحي',
    ['title', 'اسم الدواء أو السجل'],
    ['type', 'النوع', ['دواء', 'حساسية', 'تطعيم', 'موعد']],
    member,
    when,
    time,
    note,
  ],
  school: [
    'الأبناء',
    School,
    'نشاط',
    ['title', 'النشاط الدراسي'],
    ['type', 'النوع', ['واجب', 'حصة', 'اختبار', 'مكافأة']],
    member,
    when,
    time,
    ['points', 'نقاط عند الإنجاز', 'number'],
    note,
  ],
  docs: [
    'الوثائق',
    FolderLock,
    'وثيقة',
    ['title', 'اسم الوثيقة'],
    member,
    ['date', 'تاريخ الانتهاء', 'date', true],
    note,
  ],
  memories: [
    'الذكريات',
    Camera,
    'ذكرى',
    ['title', 'عنوان الذكرى'],
    img,
    ['album', 'الألبوم'],
    when,
    member,
    note,
  ],
  emergency: [
    'الطوارئ',
    Phone,
    'جهة طوارئ',
    ['title', 'اسم جهة الاتصال'],
    [...phone, true],
    ['place', 'العنوان'],
    note,
  ],
  gifts: [
    'الهدايا',
    Gift,
    'هدية',
    ['title', 'فكرة الهدية'],
    member,
    ['budget', 'التكلفة المتوقعة', 'number'],
    ['status', 'الحالة', ['idea', 'bought', 'given']],
    note,
  ],
  share: ['المشاركة', Share2],
  backup: ['النسخ والبيانات', ShieldCheck],
  alerts: ['التنبيهات', Bell],
  more: ['كل الأدوات', LayoutGrid],
}
const nav = ['home', 'people', 'calendar', 'tasks', 'more']
const colors = ['#f9d6b6', '#bfe4d9', '#dcd6f4', '#f5d4d7', '#d1e4f8']

const options = Object.keys(screens).filter((k) => screens[k].length > 2)
const canTick = (r) => ['tasks', 'shop', 'school'].includes(r.k) || (r.k === 'money' && r.type === 'التزام')
function Avatar({ r, i = 0 }) {
  return (
    <span className="avatar" style={{ background: colors[i % 5] }}>
      {r.photo ? <img alt="" src={r.photo} /> : r.title.trim().slice(0, 1)}
    </span>
  )
}
function download(data, name, type = 'application/octet-stream') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
async function photo(file) {
  if (!file) return ''
  if (file.size > 16000000 || !/^image\/(jpeg|png|webp)$/.test(file.type))
    throw Error('اختر صورة JPEG أو PNG أو WebP أقل من 16 ميجابايت')
  const pic = await createImageBitmap(file),
    c = document.createElement('canvas'),
    ratio = Math.min(1, 980 / Math.max(pic.width, pic.height))
  c.width = Math.max(1, pic.width * ratio)
  c.height = Math.max(1, pic.height * ratio)
  c.getContext('2d').drawImage(pic, 0, 0, c.width, c.height)
  pic.close()
  return c.toDataURL('image/jpeg', 0.78)
}
function exportEvent(r) {
  const stamp = new Date().toISOString().replaceAll('-', '').replaceAll(':', '').split('.')[0] + 'Z'
  const clean = (x) =>
    String(x)
      .replace(/[\r\n]/g, ' ')
      .replace(/([,;\\])/g, '\\$1')
  const d = r.date.replaceAll('-', '')
  const start = r.time ? 'DTSTART:' + d + 'T' + r.time.replace(':', '') + '00' : 'DTSTART;VALUE=DATE:' + d
  download(
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//3BOT//Family//AR',
      'BEGIN:VEVENT',
      'UID:' + clean(r.id) + '@family.3bot.dev',
      'DTSTAMP:' + stamp,
      start,
      'SUMMARY:' + clean(r.title),
      'BEGIN:VALARM',
      'TRIGGER:-PT30M',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + clean(r.title),
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n'),
    'Family-event.ics',
    'text/calendar',
  )
}
function Form({ draft, people, save, close, remove }) {
  const [f, set] = useState(draft),
    [busy, wait] = useState(false),
    [err, bad] = useState('')
  const [, , name, ...fields] = screens[f.k],
    change = (k, v) => set((s) => ({ ...s, [k]: v }))
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        wait(true)
        try {
          if (!f.title?.trim()) throw Error('اكتب الاسم أو العنوان')
          if (f.k === 'money' && !(Number(f.amount) > 0)) throw Error('أدخل مبلغًا أكبر من صفر')
          if (f.k === 'people' && !validParents(people, f)) throw Error('لا يمكن جعل شخص من أسلاف نفسه')
          await save({ ...f, title: f.title.trim() })
          close()
        } catch (e) {
          bad(e.message)
        } finally {
          wait(false)
        }
      }}
    >
      <h2>
        {f.id ? 'تعديل' : 'إضافة'} {name}
      </h2>
      {fields.map(([k, label, kind, required]) => {
        const attrs = {
          value: f[k] ?? '',
          required: !!required || k === 'title',
          onChange: (e) => change(k, e.target.value),
        }
        if (kind === 'parents')
          return (
            <fieldset key={k}>
              <legend>{label}</legend>
              {people.length < 1 && <small>تقدر تربط الأفراد بعد إضافتهم</small>}
              {people
                .filter((p) => p.id !== f.id)
                .map((p) => (
                  <label key={p.id} className="inline">
                    <input
                      type="checkbox"
                      checked={!!f.parents?.includes(p.id)}
                      disabled={f.parents?.length >= 2 && !f.parents.includes(p.id)}
                      onChange={(e) =>
                        change(
                          k,
                          e.target.checked
                            ? [...(f.parents || []), p.id]
                            : f.parents.filter((v) => v !== p.id),
                        )
                      }
                    />
                    {p.title}
                  </label>
                ))}
            </fieldset>
          )
        if (kind === 'photo')
          return (
            <div key={k}>
              {f.photo && <img className="thumb" src={f.photo} alt="معاينة" />}
              <label>
                {label}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={async (e) => {
                    if (!e.target.files[0]) return
                    wait(true)
                    try {
                      change(k, await photo(e.target.files[0]))
                      bad('')
                    } catch (e) {
                      bad(e.message)
                    } finally {
                      wait(false)
                    }
                  }}
                />
              </label>
            </div>
          )
        return (
          <label key={k}>
            {label}
            {attrs.required ? ' *' : ''}
            {Array.isArray(kind) ? (
              <select {...attrs}>
                {[...new Set([...kind, ...(f[k] ? [f[k]] : [])])].map((v) => (
                  <option value={v} key={v}>
                    {k === 'status' ? giftStatusLabel(v) : v}
                  </option>
                ))}
              </select>
            ) : kind === 'person' ? (
              <select {...attrs}>
                <option value="">دون تحديد</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            ) : kind === 'textarea' ? (
              <textarea {...attrs} rows="3" maxLength="1500" />
            ) : (
              <input
                {...attrs}
                type={kind || 'text'}
                max={k === 'birthDate' ? day() : undefined}
                min={kind === 'number' ? 0 : undefined}
                step={kind === 'number' ? (k === 'points' ? 1 : 0.01) : undefined}
                maxLength={k === 'title' ? 120 : 200}
              />
            )}
          </label>
        )
      })}
      {err && <p role="alert">{err}</p>}
      <footer>
        <button disabled={busy} className="primary">
          حفظ
        </button>
        <button type="button" onClick={close}>
          إلغاء
        </button>
        {f.id && (
          <button className="danger" type="button" onClick={() => remove(f)}>
            <Trash2 />
            حذف
          </button>
        )}
      </footer>
    </form>
  )
}
function Backup({ rows, write, notify, mode, select, previous }) {
  const [pwd, key] = useState(''),
    [plan, set] = useState(null),
    [busy, lock] = useState(false),
    [error, bad] = useState('')
  async function action(fn) {
    lock(true)
    bad('')
    try {
      await fn()
    } catch (e) {
      bad(e.message)
    } finally {
      lock(false)
    }
  }
  return (
    <>
      <article>
        <h3>بيانات عائلتي</h3>
        <p>
          {__CENTERS_TRIAL__
            ? 'تجربة محلية ببيانات افتراضية.'
            : 'تُحفظ التعديلات على الجهاز وتتزامن مع حساب رفيقي بعد ربطه.'}{' '}
          النسخة أدناه تشمل سجلات عائلتي فقط.
        </p>
      </article>

      <article>
        <h3>نسخة احتياطية مشفّرة</h3>
        <p>احتفظ بكلمة المرور خارج التطبيق. لا يمكن فتح النسخة بدونها. </p>
        <label>
          كلمة مرور النسخة
          <input type="password" value={pwd} autoComplete="off" onChange={(e) => key(e.target.value)} />
        </label>
        <button
          className="primary"
          disabled={busy || pwd.length < 8}
          onClick={() =>
            action(async () => {
              const a = {
                app: 'rafeqi',
                version: 1,
                exportedAt: new Date().toISOString(),
                data: { 'rafeqi:family:previewV1': JSON.stringify(rows) },
                files: {},
              }
              const enc = await encryptBackup(a, pwd)
              if (
                (await decryptBackup(enc, pwd)).payload.data['rafeqi:family:previewV1'] !==
                a.data['rafeqi:family:previewV1']
              )
                throw Error('تعذر التحقق من النسخة')
              download(enc, 'Family-' + day() + '.rafeqi')
              notify('تم فحص النسخة قبل التنزيل')
            })
          }
        >
          <Download />
          تصدير {rows.length} سجلًا
        </button>
        <small>٨ أحرف على الأقل</small>
        {mode === 'personal' && (
          <>
            <h3>استيراد من عائلتي أو رفيقي</h3>
            <p>
              يُفك تشفير الملف على الجهاز. من رفيقي نقرأ الأفراد والهدايا وأنشطة البيت. تبقى السجلات المتعارضة
              دون تغيير.
            </p>
            <input
              disabled={busy || !pwd}
              type="file"
              accept=".rafeqi,.yawmi"
              onChange={(e) => {
                const file = e.target.files[0]
                e.target.value = ''
                set(null)
                if (file)
                  action(async () => {
                    if (file.size > 32 * 1024 * 1024) throw Error('الملف كبير')
                    const { payload } = await decryptBackup(new Uint8Array(await file.arrayBuffer()), pwd)
                    set(merge(rows, unpack(payload)))
                  })
              }}
            />
            {plan && (
              <>
                <p>
                  جديد {plan.fresh.length} · مطابق {plan.same} · تعارض {plan.conflicts}
                </p>
                <button
                  className="primary"
                  disabled={!plan.fresh.length || busy}
                  onClick={() =>
                    action(async () => {
                      await write([...rows, ...plan.fresh])
                      set(null)
                      key('')
                      notify('اكتملت الإضافة دون استبدال')
                    })
                  }
                >
                  إضافة الجديد فقط
                </button>
              </>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </article>
      {previous && (
        <article>
          <button
            className="soft"
            onClick={() =>
              action(async () => {
                if (confirm('استعادة الحالة قبل آخر عملية؟')) {
                  await write(previous)
                  set(null)
                  notify('تم التراجع')
                }
              })
            }
          >
            التراجع عن آخر عملية
          </button>
        </article>
      )}
    </>
  )
}
function Tree({ people, open }) {
  const box = useRef(null),
    [lines, draw] = useState([])
  useEffect(() => {
    const el = box.current
    const calculate = () => {
      const bounds = el.getBoundingClientRect()
      const pos = new Map(
        [...el.querySelectorAll('[data-node]')].map((n) => [n.dataset.node, n.getBoundingClientRect()]),
      )
      const all = []
      for (const child of people)
        for (const parent of child.parents || []) {
          const a = pos.get(parent),
            b = pos.get(child.id)
          if (!a || !b || a.bottom >= b.top) continue
          const x = a.left + a.width / 2 - bounds.left,
            y = a.bottom - bounds.top,
            X = b.left + b.width / 2 - bounds.left,
            Y = b.top - bounds.top
          all.push('M' + x + ' ' + y + ' V' + (y + Y) / 2 + ' H' + X + ' V' + Y)
        }
      draw(all)
    }
    calculate()
    const observer = new ResizeObserver(calculate)
    observer.observe(el)
    return () => observer.disconnect()
  }, [people])
  const seen = new Set()
  const levels = []
  let pending = people.slice()
  while (pending.length) {
    const level = pending.filter(
      (r) => !r.parents?.some((p) => people.some((a) => a.id === p) && !seen.has(p)),
    )
    if (!level.length) {
      levels.push(pending)
      break
    }
    levels.push(level)
    level.forEach((r) => seen.add(r.id))
    pending = pending.filter((r) => !seen.has(r.id))
  }
  return (
    <article className="tree">
      <div className="graph" ref={box}>
        <svg className="branches" aria-hidden="true">
          {lines.map((d, i) => (
            <path key={i} d={d} fill="none" stroke="#66a88f" strokeWidth="2" />
          ))}
        </svg>
        {levels.map((group, i) => (
          <div key={i} aria-label={'الجيل ' + (i + 1)}>
            <div className="nodes">
              {group.map((r, j) => (
                <button key={r.id} data-node={r.id} onClick={() => open(r)}>
                  <Avatar r={r} i={i + j} />
                  <b>{r.title}</b>
                  <small>
                    {r.parents
                      ?.map((p) => people.find((m) => m.id === p)?.title)
                      .filter(Boolean)
                      .join(' + ') || r.relation}
                  </small>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p>اختر فردًا لعرض ملفه أو ربطه بوالديه. تظهر أسماء الوالدين تحت كل ابن أو ابنة.</p>
    </article>
  )
}

function App() {
  const surface = useRef()
  const [page, setPage] = useState('home'),
    [t, tick] = useState(day),
    [focus, choose] = useState(day),
    [modal, show] = useState(null),
    [filter, filterBy] = useState('الكل'),
    [q, search] = useState(''),
    [toast, say] = useState('')
  const timer = useRef(),
    saving = useRef(false)
  function notify(s) {
    clearTimeout(timer.current)
    say(s)
    timer.current = setTimeout(() => say(''), 3400)
  }
  useEffect(() => {
    const timer = setInterval(() => tick(day()), 30000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!modal) return
    const esc = (e) => {
      if (e.key === 'Escape') show(null)
    }
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('keydown', esc)
    }
  }, [modal])
  const mode = 'personal'
  const members = useList('family', 'members'),
    gifts = useList('family', 'gifts'),
    extra = useList('family', 'activities')
  const state = {
    rows: [
      ...members.rows.map((x) => ({
        ...x,
        k: 'people',
        title: x.name,
        note: x.notes || '',
        clothes: x.sizes?.clothes || '',
        shoes: x.sizes?.shoes || '',
      })),
      ...gifts.rows.map((x) => ({ ...x, k: 'gifts', member: x.memberId })),
      ...extra.rows,
    ],
  }

  const { rows } = state,
    list = (k) => rows.filter((r) => r.k === k),
    people = list('people'),
    who = (n) => people.find((r) => r.id === n)?.title
  function go(p) {
    setPage(p)
    show(null)
    search('')
    filterBy('الكل')
    choose(t)
    surface.current?.closest('.surface')?.scrollTo(0, 0)
  }

  async function write(next) {
    if (saving.current) throw Error('انتظر اكتمال الحفظ')
    saving.current = true
    try {
      const raw = (a, k) =>
        next.filter((x) => x.k === k).map((x) => (rows.includes(x) ? a.rows.find((y) => y.id === x.id) : x))
      persist([
        [members, raw(members, 'people')],
        [gifts, raw(gifts, 'gifts')],
        [extra, next.filter((x) => !['people', 'gifts'].includes(x.k))],
      ])
    } catch (e) {
      throw Error(e.message.includes('نافذة') ? e.message : 'لم يتم الحفظ. تحقق من مساحة التخزين.')
    } finally {
      saving.current = false
    }
  }
  function add(k, patch = {}) {
    search('')
    filterBy('الكل')
    const obj = { k }
    for (const [key, , kind] of screens[k].slice(3)) {
      if (Array.isArray(kind)) obj[key] = kind[0]
      if (key === 'date' && k !== 'docs') obj.date = focus
    }
    show({ form: { ...obj, ...patch } })
  }
  const open = (r) => show({ detail: rows.find((a) => a.id === r.id) || r })
  async function save(r) {
    if (r.id && rows.find((x) => x.id === r.id)?.updatedAt !== r.updatedAt)
      throw Error('تغيّر السجل، افتحه مجددًا')
    if (r.id && !rows.some((x) => x.id === r.id)) throw Error('السجل لم يعد موجودًا')
    const entry = { ...r, id: r.id || id() }
    if (r.k === 'people') {
      entry.name = r.title
      entry.sizes = { ...r.sizes, shoes: r.shoes || '', clothes: r.clothes || '' }
      entry.notes = r.note || ''
    }
    if (r.k === 'gifts') entry.memberId = r.member
    await write(r.id ? rows.map((a) => (a.id === r.id ? entry : a)) : [...rows, entry])
    notify('تم الحفظ')
  }
  async function remove(r) {
    if (r.k === 'people' && rows.some((a) => a.member === r.id || a.parents?.includes(r.id))) {
      notify('افصل السجلات المرتبطة بهذا الشخص أولًا')
      return
    }
    if (confirm('حذف «' + r.title + '» من هذه المساحة؟'))
      try {
        await write(rows.filter((a) => a.id !== r.id))
        show(null)
        notify('تم الحذف')
      } catch (e) {
        notify(e.message)
      }
  }
  const toggle = (r) => save({ ...r, done: !r.done }).catch((e) => notify(e.message))
  const timeline = agenda(rows, t),
    due = timeline.filter((r) => r.date <= shift(t, r.k === 'docs' ? 30 : 1)),
    tasks = list('tasks'),
    done = tasks.filter((r) => r.done).length,
    shop = list('shop'),
    left = shop.filter((r) => !r.done).length
  const events = timeline.filter(
      (r) => r.date >= t && ['calendar', 'people', 'health', 'school'].includes(r.k),
    ),
    next = events[0]
  const month = focus.slice(0, 7),
    financial = list('money').filter((r) => r.date?.startsWith(month)),
    total = (type) => financial.filter((r) => r.type === type).reduce((n, r) => n + Number(r.amount || 0), 0)
  const spent = total('مصروف') + total('التزام'),
    budget = total('ميزانية')
  const [title, Icon, single] = screens[page]
  const raw = list(page),
    sorted = ['calendar', 'alerts'].includes(page)
      ? page === 'alerts'
        ? due
        : timeline.filter((r) => r.date === focus)
      : page === 'money'
        ? financial
        : page === 'memories'
          ? [...raw].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
          : raw
  const tabs =
    page === 'people'
      ? ['الكل', 'الشجرة', 'الهدايا']
      : page === 'memories'
        ? ['الكل', ...new Set(raw.map((r) => r.album).filter(Boolean))]
        : ['school', 'health', 'money', 'tasks', 'shop'].includes(page)
          ? [
              'الكل',
              ...(['tasks', 'shop'].includes(page)
                ? ['المتبقي', 'المكتمل']
                : [...new Set(raw.map((r) => r.type).filter(Boolean))]),
            ]
          : []
  const visible = sorted.filter(
    (r) =>
      (filter === 'الكل' ||
        (filter === 'المتبقي' && !r.done) ||
        (filter === 'المكتمل' && r.done) ||
        r.type === filter ||
        r.album === filter) &&
      [r.title, r.note, r.relation, who(r.member)].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  function row(r, i) {
    const Sym = screens[r.k][1],
      p = r.k === 'people'
    const info = [
      p ? r.relation : who(r.member),
      r.type,
      r.qty,
      r.k === 'gifts' ? giftStatusLabel(r.status) : null,
      r.date && fmt(r.date),
      r.time,
      r.k === 'school' && r.points && r.points + ' نقاط',
    ]
      .filter(Boolean)
      .join(' · ')
    return (
      <div className="row" key={r.id}>
        {canTick(r) ? (
          <button
            title="تغيير الحالة"
            aria-label={'إنجاز ' + r.title}
            aria-pressed={!!r.done}
            className={'check ' + (r.done ? 'done' : '')}
            onClick={() => toggle(rows.find((a) => a.id === r.id))}
          >
            {r.done && <Check />}
          </button>
        ) : p ? (
          <Avatar r={r} i={i} />
        ) : (
          <span className={'tile c' + (i % 5)}>
            <Sym />
          </span>
        )}
        <button className="rowbtn" onClick={() => open(r)}>
          <span>
            <b className={r.done ? 'strike' : ''}>{r.title}</b>
            {info && <small>{info}</small>}
          </span>
          {r.k === 'money' && <strong>{money(r.amount)}</strong>}
          {r.k === 'docs' && (
            <em>{r.date < t ? 'منتهية' : r.date <= shift(t, 30) ? 'قرب الانتهاء' : 'سارية'}</em>
          )}
          <ChevronLeft />
        </button>
      </div>
    )
  }
  const section = (k, caption) => (
    <button className="section" onClick={() => go(k)}>
      <h3>{caption || screens[k][0]}</h3>
      <span>
        عرض الكل <ChevronLeft />
      </span>
    </button>
  )
  const tools = (keys) => (
    <div className="tools">
      {keys.map((k, i) => {
        const [name, S] = screens[k]
        return (
          <button key={k} onClick={() => go(k)}>
            <span className={'tile c' + (i % 5)}>
              <S />
            </span>
            {name}
          </button>
        )
      })}
    </div>
  )
  function home() {
    return (
      <>
        <section className="hero">
          <Art />
          <div className="herotext">
            <small>
              <Sun />
              {fmt(t, { weekday: 'long', day: 'numeric', month: 'long' })}
            </small>
            <h1>{__CENTERS_TRIAL__ ? 'بيت الورد' : 'بيتنا'}</h1>
            <p>
              {next
                ? (next.date === t ? 'اليوم' : fmt(next.date)) + (next.time ? ' · ' + next.time : '')
                : 'كل العائلة في مكان واحد'}
            </p>
            <button onClick={() => (next ? open(next) : add('calendar'))}>
              {next ? next.title : 'أضف مناسبة'}
              <ChevronLeft />
            </button>
          </div>
        </section>
        {!tasks.length && !shop.length ? (
          <>
            <h3 style={{ margin: '20px 0 12px' }}>وش نرتّب اليوم؟</h3>
            {tools(['tasks', 'shop', 'school', 'money', 'health', 'docs'])}
          </>
        ) : (
          <div className="stats">
            <button onClick={() => go('tasks')}>
              <span className="metric">
                <ClipboardCheck />
                مهام البيت
              </span>
              <div className="numbers">
                <b>
                  {done} / {tasks.length}
                </b>
                <small>مكتملة</small>
              </div>
              <div className="track">
                <i style={{ width: (100 * done) / (tasks.length || 1) + '%' }} />
              </div>
            </button>
            <button onClick={() => go('shop')}>
              <span className="metric">
                <ShoppingBasket />
                المقاضي
              </span>
              <div className="numbers">
                <b>{left}</b>
                <small>للشراء</small>
              </div>
              <div className="track orange">
                <i style={{ width: (100 * (shop.length - left)) / (shop.length || 1) + '%' }} />
              </div>
            </button>
          </div>
        )}
        <div className="columns">
          <div>
            {section('people', 'أفراد العائلة')}
            <div className="people">
              {people.map((p, i) => (
                <button key={p.id} onClick={() => open(p)}>
                  <Avatar r={p} i={i} />
                  {p.title}
                </button>
              ))}
              <button onClick={() => add('people')}>
                <span className="avatar dotted">
                  <Plus />
                </span>
                إضافة
              </button>
            </div>
            {section('calendar', 'قريبًا')}
            <article className="pad">
              {events.slice(0, 3).map(row)}
              {!events.length && (
                <button className="soft" onClick={() => add('calendar')}>
                  جدولة موعد
                </button>
              )}
            </article>
          </div>
          <div>
            {section('more', 'أدوات البيت')}
            {tools(['money', 'school', 'health', 'memories', 'docs', 'emergency'])}
            {section('tasks', 'مهام اليوم')}
            <article className="pad">
              {tasks.filter((x) => x.date === t).map(row)}
              <button className="text" onClick={() => add('tasks')}>
                <Plus /> إضافة مهمة
              </button>
            </article>
          </div>
        </div>
      </>
    )
  }
  function calendar() {
    const start = month + '-01',
      n = new Date(+month.slice(0, 4), +month.slice(-2), 0).getDate()
    return (
      <article>
        <div className="between">
          <button aria-label="الشهر السابق" onClick={() => choose(shift(start, -1))}>
            <ChevronRight />
          </button>
          <b>{fmt(focus, { month: 'long', year: 'numeric' })}</b>
          <button aria-label="الشهر التالي" onClick={() => choose(shift(month + '-' + n, 1))}>
            <ChevronLeft />
          </button>
        </div>
        {page === 'calendar' && (
          <>
            <div className="grid">
              {'س ح ن ث ر خ ج'.split(' ').map((x) => (
                <small key={x}>{x}</small>
              ))}
              {Array((date(start).getDay() + 1) % 7)
                .fill(0)
                .map((_, i) => (
                  <i key={'e' + i} />
                ))}
              {Array.from({ length: n }, (_, i) => {
                const d = shift(start, i)
                return (
                  <button
                    key={d}
                    aria-label={d}
                    className={d === focus ? 'selected' : d === t ? 'now' : ''}
                    onClick={() => choose(d)}
                  >
                    {i + 1}
                    {timeline.some((x) => x.date === d) && <i />}
                  </button>
                )
              })}
            </div>
            <button className="text" onClick={() => choose(t)}>
              العودة لليوم
            </button>
          </>
        )}
      </article>
    )
  }
  function content() {
    if (page === 'home') return home()
    if (page === 'more') return <>{tools([...options, 'alerts', 'share', 'backup'])}</>
    if (page === 'share') return <Share notify={notify} rows={rows} />
    if (page === 'backup') return <Backup {...{ rows, write, notify, mode }} />
    return (
      <>
        {['money', 'calendar'].includes(page) && calendar()}
        {page === 'calendar' && <h3>{fmt(focus, { weekday: 'long', month: 'long', day: 'numeric' })}</h3>}
        {page === 'alerts' && <p>تنبيهات داخل التطبيق لليوم والغد والمتأخرات، والوثائق خلال 30 يومًا.</p>}
        {page === 'money' && (
          <article className="balance">
            <small>المتبقي بعد المصروفات والالتزامات</small>
            <h2>{money(budget - spent)}</h2>
            <div className="track">
              <i style={{ width: Math.min(100, budget ? (100 * spent) / budget : 0) + '%' }} />
            </div>
            <p>
              الميزانية {money(budget)} · المصروفات {money(total('مصروف'))} · الالتزامات{' '}
              {money(total('التزام'))} · الدخل {money(total('دخل'))}
            </p>
          </article>
        )}
        {page === 'school' && (
          <article>
            <h3>
              <Star /> نقاط الإنجاز
            </h3>
            {people
              .filter((p) => raw.some((r) => r.member === p.id))
              .map((p) => (
                <div key={p.id} className="between">
                  <b>{p.title}</b>
                  {raw
                    .filter((x) => x.done && x.member === p.id)
                    .reduce((n, r) => n + Number(r.points || 0), 0)}{' '}
                  نقطة
                </div>
              ))}
            <small>تُحسب النقاط عند تأشير النشاط كمكتمل.</small>
          </article>
        )}
        {page === 'shop' && (
          <article>
            <h3>أساسيات الأسبوع</h3>
            <p>اضغط على الصنف لإضافته إلى قائمة الشراء.</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['حليب', 'بيض', 'خبز', 'أرز', 'فواكه', 'ماء'].map((title) => {
                const exists = shop.some((x) => x.title.trim() === title && !x.done)
                return (
                  <button
                    className="soft"
                    key={title}
                    disabled={exists}
                    onClick={() => save({ k: 'shop', title, type: 'تموين' }).catch((e) => notify(e.message))}
                  >
                    {exists ? '✓' : '+'} {title}
                  </button>
                )
              })}
            </div>
          </article>
        )}
        {page === 'shop' && (
          <button className="soft" onClick={() => go('share')}>
            <Share2 />
            مشاركة قائمة المقاضي
          </button>
        )}
        {page === 'emergency' && <p>أضف أرقامًا موثوقة لتسهيل الاتصال بها من جوالك.</p>}
        {tabs.length > 0 && (
          <div className="tabs">
            {tabs.map((k) => (
              <button
                className={filter === k ? 'active' : ''}
                key={k}
                onClick={() => (k === 'الهدايا' && page === 'people' ? go('gifts') : filterBy(k))}
              >
                {k}
              </button>
            ))}
          </div>
        )}
        {page === 'people' && filter === 'الشجرة' ? (
          <Tree people={people} open={open} />
        ) : (
          <>
            {(sorted.length > 2 || q) && (
              <div className="search">
                <Search />
                <input value={q} onChange={(e) => search(e.target.value)} placeholder={'بحث في ' + title} />
              </div>
            )}
            {page === 'memories' ? (
              <div className="memories">
                {visible.map((r) => (
                  <button key={r.id} onClick={() => open(r)}>
                    {r.photo ? <img src={r.photo} alt="" /> : <Art />}
                    <b>{r.title}</b>
                    <small>
                      {r.album} · {fmt(r.date)}
                    </small>
                  </button>
                ))}
              </div>
            ) : (
              visible.length > 0 && <article className="pad">{visible.map(row)}</article>
            )}
            {!visible.length && (
              <article className="empty">
                <Icon />
                <h3>
                  {q
                    ? 'ما لقينا نتائج'
                    : page === 'calendar'
                      ? 'يوم بلا مواعيد'
                      : page === 'alerts'
                        ? 'ما عندك تنبيهات'
                        : 'لا سجلات هنا بعد'}
                </h3>
                {single && (
                  <button className="soft" onClick={() => add(page)}>
                    إضافة {single}
                  </button>
                )}
              </article>
            )}
          </>
        )}
      </>
    )
  }
  function details(r) {
    const linked = rows.filter((a) => a.member === r.id || a.parents?.includes(r.id))
    return (
      <>
        <small>{screens[r.k][0]}</small>
        <h2>{r.title}</h2>
        {r.photo && <img className="cover" src={r.photo} alt="" />}
        {screens[r.k].slice(4).map(
          ([k, label]) =>
            k !== 'photo' &&
            r[k]?.toString() && (
              <div className="line" key={k}>
                <small>{label}</small>
                <b>
                  {k === 'member' ? (
                    who(r.member)
                  ) : k === 'parents' ? (
                    r.parents.map(who).join('، ')
                  ) : k === 'phone' ? (
                    <a href={'tel:' + r.phone.replace(/[^0-9+]/g, '')}>{r.phone} ☏</a>
                  ) : k === 'status' ? (
                    giftStatusLabel(r.status)
                  ) : (
                    r[k]
                  )}
                </b>
              </div>
            ),
        )}
        {r.k === 'people' && r.birthDate && agenda([r], t).length > 0 && (
          <button className="soft" onClick={() => exportEvent(agenda([r], t)[0])}>
            <CalendarPlus />
            تنزيل موعد الميلاد القادم
          </button>
        )}
        {r.date && ['calendar', 'health', 'tasks', 'school', 'docs'].includes(r.k) && (
          <button className="soft" onClick={() => exportEvent(r)}>
            <CalendarPlus />
            تنزيل موعد للتقويم
          </button>
        )}
        {r.k === 'people' && (
          <>
            <div className="tabs">
              {['tasks', 'health', 'school', 'gifts', 'docs'].map((k) => (
                <button key={k} onClick={() => add(k, { member: r.id })}>
                  + {screens[k][2]}
                </button>
              ))}
            </div>
            {linked.length > 0 && <h3>مرتبط بالفرد</h3>}
            {linked.map(row)}
          </>
        )}
        {r.k === 'gifts' && (
          <button
            className="soft"
            onClick={async () => {
              try {
                await save({ ...r, status: { idea: 'bought', bought: 'given', given: 'idea' }[r.status] })
                show(null)
              } catch (e) {
                notify(e.message)
              }
            }}
          >
            {{ idea: 'اشتريتها', bought: 'أهديتها', given: 'إعادة للأفكار' }[r.status]}
          </button>
        )}
        <footer>
          <button className="primary" onClick={() => show({ form: r })}>
            <Pencil /> تعديل
          </button>
          <button onClick={() => show(null)}>إغلاق</button>
        </footer>
      </>
    )
  }

  return (
    <>
      <aside>
        <h2>
          <House /> عائلتي
        </h2>
        {[
          ...nav.slice(0, 4),
          'shop',
          'money',
          'school',
          'health',
          'docs',
          'memories',
          'emergency',
          'gifts',
          'share',
          'backup',
        ].map((k) => (
          <button key={k} className={page === k ? 'on' : ''} onClick={() => go(k)}>
            {React.createElement(screens[k][1])}
            {screens[k][0]}
          </button>
        ))}
      </aside>
      <main ref={surface}>
        <header>
          <button className="logo" onClick={() => go('home')}>
            <span>
              <House />
            </span>
            عائلتي
          </button>
          <button className="pill" onClick={() => go('backup')}>
            النسخ
          </button>
          <button className="bell" aria-label="التنبيهات" onClick={() => go('alerts')}>
            <Bell />
            {due.length > 0 && <i />}
          </button>
          <button aria-label="النسخ والبيانات" onClick={() => go('backup')}>
            <Settings2 />
          </button>
        </header>
        <Status id="family" />

        {page !== 'home' && (
          <div className="heading">
            <button aria-label="رجوع" onClick={() => go('home')}>
              <ArrowRight />
            </button>
            <h2>{title}</h2>
            {single && (
              <button className="primary" onClick={() => add(page)}>
                <Plus />
                {single}
              </button>
            )}
          </div>
        )}
        {content()}
      </main>
      <nav>
        {nav.map((k) => (
          <button
            key={k}
            className={(nav.includes(page) ? page : 'more') === k ? 'on' : ''}
            onClick={() => go(k)}
          >
            {React.createElement(screens[k][1])}
            {k === 'more' ? 'المزيد' : screens[k][0]}
          </button>
        ))}
      </nav>
      {modal && (
        <div className="veil" onClick={(e) => e.target === e.currentTarget && show(null)}>
          <section className="sheet" key={modal.detail?.id || modal.form?.k} role="dialog" aria-modal="true">
            <button aria-label="إغلاق النافذة" className="x" onClick={() => show(null)}>
              <X />
            </button>
            {modal.form ? (
              <Form draft={modal.form} {...{ people, save, remove }} close={() => show(null)} />
            ) : (
              details(modal.detail)
            )}
          </section>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  )
}
