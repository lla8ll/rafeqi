import { id, shift, day } from './family/data.js'
import { uid, draft, plus, task, total, achieved } from './goals/model.js'
export function demo(t) {
  let rows = []
  const add = (k, title, rest = {}) => rows.push({ id: id(), k, title, ...rest })
  ;[
    ['نور', 'أم'],
    ['عمر', 'أب'],
    ['ليان', 'ابنة'],
    ['سامي', 'ابن'],
  ].forEach(([title, relation], i) =>
    add('people', title, {
      relation,
      id: 'm' + i,
      parents: i >= 2 ? ['m0', 'm1'] : [],
      birthDate: i === 2 ? '2016' + shift(t, 6).slice(4) : '',
    }),
  )
  add('calendar', 'عشاء العائلة', { date: t, time: '19:30', type: 'تجمّع', note: 'في الحديقة' })
  add('calendar', 'زيارة الجدّة', { date: shift(t, 2), time: '17:00', type: 'زيارة' })
  add('calendar', 'رحلة نهاية الأسبوع', { date: shift(t, 4), type: 'إجازة' })
  add('tasks', 'ترتيب غرفة الألعاب', { member: 'm3', date: t })
  add('tasks', 'تجهيز طاولة العشاء', { member: 'm2', date: t })
  add('tasks', 'ريّ النباتات', { member: 'm1', date: t, done: true })
  ;['حليب', 'خبز أسمر', 'تفاح', 'قهوة'].forEach((title, i) =>
    add('shop', title, { qty: ['٢ لتر', 'كيس', '١ كجم', 'علبة'][i], done: i === 3 }),
  )
  add('money', 'ميزانية الشهر', { type: 'ميزانية', amount: 5000, date: t })
  add('money', 'تموين المنزل', { type: 'مصروف', amount: 850, date: t })
  add('money', 'اشتراك الإنترنت', { type: 'التزام', amount: 250, date: t })
  add('health', 'موعد طبيب الأسنان', { type: 'موعد', member: 'm3', date: shift(t, 1), time: '16:00' })
  add('school', 'قراءة قصة قصيرة', { type: 'واجب', member: 'm2', date: t, points: 5 })
  add('school', 'مراجعة جدول الضرب', { type: 'واجب', member: 'm3', date: t, points: 10, done: true })
  add('docs', 'جواز السفر', { member: 'm1', date: shift(t, 17) })
  add('memories', 'أول رحلة إلى البحر', {
    album: 'رحلاتنا',
    date: shift(t, -12),
    note: 'شاهدنا الغروب من الشاطئ.',
  })
  add('gifts', 'ألوان مائية', { member: 'm2', budget: 90, status: 'idea' })
  return rows
}
export function sample(t) {
  const goals = [0, 1, 2, 8, 7].map((k, i) => {
    const g = draft(k, t),
      n = [8, 31, 2700, 6, 21][i],
      start = plus(t, -[65, 16, 90, 20, 24][i])
    return {
      ...g,
      id: 'demo' + i,
      start,
      end: plus(t, [44, 12, 110, 56, -2][i]),
      pace: ['كتاب كل أسبوع', 'المشي بعد العصر', 'دفعة كل شهر', 'ثلاثة دروس في الأسبوع', 'كل مساء'][i],
      log: [
        { id: uid(), date: start, n: Math.floor(n * 0.4) },
        { id: uid(), date: plus(t, -6), n: Math.floor(n * 0.3) },
        { id: uid(), date: plus(t, -2), n: n - Math.floor(n * 0.4) - Math.floor(n * 0.3) },
      ],
      tasks:
        i === 4
          ? [task('المراجعة الختامية', plus(t, -2), 'المراجعة', true)]
          : [
              task(g.tasks[0].title, plus(t, -5), 'الانطلاق', true),
              task(
                ['قراءة 15 صفحة', 'المشي في الحديقة', 'مراجعة مصروفات الأسبوع', 'الدرس السابع'][i],
                i === 3 ? plus(t, 1) : t,
                'التنفيذ',
                i === 1,
              ),
              task(
                ['تلخيص الفصل', 'تسجيل المسافة', 'تحديد دفعة الشهر', 'تطبيق المفردات'][i],
                plus(t, 3 + i),
                'المراجعة',
              ),
            ],
    }
  })
  return {
    goals,
    wheel: [7, 8, 6, 7, 8, 5, 6, 7],
    challenges: [
      {
        id: uid(),
        title: 'ربع ساعة من القراءة',
        days: 21,
        start: plus(t, -5),
        checks: [1, 2, 3, 4, 5].map((n) => plus(t, -n)),
      },
    ],
    reviews: [],
  }
}

export function seedCenters() {
  const t = day(),
    family = demo(t),
    db = sample(t)
  const save = (k, v) => localStorage.setItem('rafeqi:' + k, JSON.stringify(v))
  save(
    'family:members',
    family.filter((x) => x.k === 'people').map((x) => ({ ...x, name: x.title })),
  )
  save(
    'family:gifts',
    family.filter((x) => x.k === 'gifts').map((x) => ({ ...x, memberId: x.member })),
  )
  save(
    'family:activities',
    family.filter((x) => !['people', 'gifts'].includes(x.k)),
  )
  save(
    'goals:items',
    db.goals.map((x) => ({
      ...x,
      center: 1,
      measure: 'number',
      createdAt: x.start,
      targetDate: x.end,
      current: total(x),
      status: achieved(x) ? 'achieved' : 'active',
    })),
  )
  save('goals:challenges', db.challenges)
  save(
    'goals:wheel',
    db.wheel.map((score, i) => ({ id: 'axis' + i, score })),
  )
}
