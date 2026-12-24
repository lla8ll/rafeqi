import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MapPin, Plus, Dices, Heart, LocateFixed, Navigation, Pencil, ExternalLink, CheckCircle2, Compass, Search, Map as MapIcon, List, FolderHeart } from 'lucide-react'
import { Page, Card, Button, IconButton, Chip, Empty, Stars, BlobImage, DeleteButton, DemoBadge, Input } from '../../components/ui.jsx'
import { usePlaces, catOf, useLists, placeLists, linkSource } from './store.js'
import PlaceMap from './PlaceMap.jsx'
import PlaceForm from './PlaceForm.jsx'
import PlaceCard from './PlaceCard.jsx'
import PickForMe from './PickForMe.jsx'
import { useNewParam, usePosition } from '../../core/hooks.js'
import { distanceKm, formatKm, directionsLink } from '../../core/geo.js'
import { fmtShortDate, TIME_LABELS } from '../../core/format.js'
import { deleteBlob } from '../../core/storage.js'

export function PlacesPage() {
  const { items, add } = usePlaces()
  const { lists, custom, removeList } = useLists()
  const [formOpen, setFormOpen] = useNewParam()
  const [pickOpen, setPickOpen] = useState(false)
  const [filter, setFilter] = useState('all')
  const [list, setList] = useState('all')
  const [view, setView] = useState('map')
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const shown = items
    .filter((p) => filter === 'all' || p.status === filter)
    .filter((p) => list === 'all' || placeLists(p).includes(list))
    .filter((p) => !q.trim() || p.name.includes(q.trim()) || (p.note || '').includes(q.trim()))
  const visited = items.filter((p) => p.status === 'visited').length
  const curList = lists.find((l) => l.id === list)
  return (
    <Page title="أماكني" subtitle="مطاعم وكافيهات وطلعات — زرتها أو تبي تزورها" icon={MapPin}
      actions={<><IconButton label="اختر لي مكان" onClick={() => setPickOpen(true)}><Dices size={20} /></IconButton><IconButton label="إضافة مكان" onClick={() => setFormOpen(true)}><Plus size={22} /></IconButton></>}>
      <div className="flex gap-2 mb-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute top-3.5 start-3 text-ink/40" />
          <Input className="ps-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="دوّر بالاسم…" aria-label="بحث في أماكني" />
        </div>
        <div className="flex gap-1 p-1 bg-sand-100 rounded-xl shrink-0">
          {[['map', 'خريطة', MapIcon], ['list', 'قائمة', List]].map(([k, l, I]) => (
            <button key={k} onClick={() => setView(k)} className={`flex items-center gap-1 px-2.5 rounded-lg text-sm font-bold ${view === k ? 'bg-white text-maroon-700 shadow-sm' : 'text-ink/60'}`}><I size={15} />{l}</button>
          ))}
        </div>
      </div>
      <div className="flex gap-2 mb-3 overflow-x-auto no-scrollbar">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>كل أماكني · {items.length}</Chip>
        <Chip active={filter === 'visited'} onClick={() => setFilter('visited')}>زرتها · {visited}</Chip>
        <Chip active={filter === 'wish'} onClick={() => setFilter('wish')}>أريد زيارتها · {items.length - visited}</Chip>
      </div>
      {view === 'map' && <>
        <PlaceMap places={shown} className="h-64" onSelect={(p) => nav(`/places/${p.id}`)} />
        <div className="flex items-center gap-4 text-xs text-ink/60 mt-2 mb-3">
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-maroon-700" />زرته</span>
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-full bg-ember-500" />أريد زيارته</span>
          <span className="ms-auto">الخريطة: OpenStreetMap</span>
        </div>
      </>}
      <button onClick={() => setPickOpen(true)} className="w-full text-start mb-4">
        <Card className="p-4 flex items-center gap-3 bg-gradient-to-l from-ember-50 to-white">
          <span className="grid place-items-center size-11 rounded-xl bg-ember-500 text-white"><Dices size={22} /></span>
          <div className="flex-1"><p className="font-extrabold">عندي وقت الحين؟ اقترح مكان</p><p className="text-xs text-ink/60">حسب الساعة والمسافة</p></div>
        </Card>
      </button>
      <h2 className="font-extrabold mb-2 flex items-center gap-1.5"><FolderHeart size={18} className="text-maroon-600" />القوائم</h2>
      <div className="grid grid-cols-3 gap-2 mb-4">
        <button onClick={() => setList('all')}><Card className={`p-2.5 text-center h-full ${list === 'all' ? 'ring-2 ring-maroon-600 bg-maroon-50' : ''}`}><p className="text-2xl">📍</p><p className="text-xs font-extrabold">الكل</p><p className="text-[11px] text-ink/50">{items.length}</p></Card></button>
        {lists.map((l) => (
          <button key={l.id} onClick={() => setList(list === l.id ? 'all' : l.id)}>
            <Card className={`p-2.5 text-center h-full ${list === l.id ? 'ring-2 ring-maroon-600 bg-maroon-50' : ''}`}><p className="text-2xl">{l.emoji}</p><p className="text-xs font-extrabold truncate">{l.name}</p><p className="text-[11px] text-ink/50">{items.filter((p) => placeLists(p).includes(l.id)).length}</p></Card>
          </button>
        ))}
      </div>
      {curList && !curList.builtin && custom.some((c) => c.id === curList.id) && (
        <div className="flex justify-end mb-2"><DeleteButton label={`حذف قائمة «${curList.name}»`} onConfirm={() => { removeList(curList.id); setList('all') }} /></div>
      )}
      <div className="space-y-2">
        {shown.map((p) => <PlaceCard key={p.id} place={p} />)}
        {shown.length === 0 && <Empty icon={MapPin} title={items.length ? 'لا توجد أماكن بهذا الفلتر' : 'لا توجد أماكن بعد'} text="الصق رابط تيك توك أو خرائط Google، أو حدّد المكان على الخريطة." action={<Button onClick={() => setFormOpen(true)}><Plus size={18} />أضف مكانًا</Button>} />}
      </div>
      <PlaceForm open={formOpen} onClose={() => setFormOpen(false)} onSave={(p) => add({ ...p, listIds: p.listIds?.length ? p.listIds : list !== 'all' ? [list] : [], visitedAt: p.status === 'visited' ? new Date().toISOString() : null })} />
      <PickForMe open={pickOpen} onClose={() => setPickOpen(false)} />
    </Page>
  )
}

export function WishlistPage() {
  const { items, add, update } = usePlaces()
  const [formOpen, setFormOpen] = useNewParam()
  const wish = items.filter((p) => p.status === 'wish')
  return (
    <Page title="أريد زيارته" subtitle="رأيت مكانًا على تيك توك أو إنستا؟ احفظه هنا" icon={Heart} accent="#f2711c"
      actions={<IconButton label="إضافة" onClick={() => setFormOpen(true)}><Plus size={22} /></IconButton>}>
      {wish.length > 0 && <PlaceMap places={wish} className="h-48 mb-4" />}
      <div className="space-y-2">
        {wish.map((p) => (
          <div key={p.id} className="relative">
            <PlaceCard place={p} />
            <Button size="sm" variant="soft" className="absolute bottom-3 end-10" onClick={() => update(p.id, { status: 'visited', visitedAt: new Date().toISOString() })}><CheckCircle2 size={15} />زرته</Button>
          </div>
        ))}
      </div>
      {wish.length === 0 && <Empty icon={Heart} title="قائمتك فارغة" text="الصق رابط المكان أو حدّده على الخريطة ولن تنساه." action={<Button variant="ember" onClick={() => setFormOpen(true)}><Plus size={18} />أضف مكانًا تريد زيارته</Button>} />}
      <PlaceForm open={formOpen} onClose={() => setFormOpen(false)} defaultStatus="wish" onSave={add} />
    </Page>
  )
}

const RADII = [{ v: 2, l: '٢ كم' }, { v: 10, l: '١٠ كم' }, { v: 30, l: '٣٠ كم' }, { v: Infinity, l: 'الكل' }]
export function NearbyPage() {
  const { items } = usePlaces()
  const { pos, loading, locate } = usePosition(true)
  const [r, setR] = useState(Infinity)
  const list = useMemo(() => items.map((p) => ({ p, km: pos ? distanceKm(pos, p) : null })).filter((x) => x.km == null || x.km <= r).sort((a, b) => (a.km ?? 0) - (b.km ?? 0)), [items, pos, r])
  return (
    <Page title="حولي" subtitle="أماكنك المحفوظة مرتّبة حسب القرب" icon={Compass}
      actions={<IconButton label="تحديث موقعي" onClick={locate}><LocateFixed size={20} className={loading ? 'animate-pulse' : ''} /></IconButton>}>
      {pos?.fallback && <Card className="p-3 mb-3 text-sm bg-ember-50 border-ember-100">📍 {pos.reason}، لذلك نحسب المسافة من وسط الرياض. اسمح بالوصول للموقع من إعدادات المتصفح ثم اضغط زر التحديث.</Card>}
      <div className="flex gap-2 mb-3">{RADII.map((x) => <Chip key={x.l} active={r === x.v} onClick={() => setR(x.v)}>{x.l}</Chip>)}</div>
      {pos && <PlaceMap places={list.map((x) => x.p)} me={pos} className="h-48 mb-4" />}
      {loading && !pos && <p className="text-center text-sm text-ink/60 py-6">جارٍ تحديد موقعك…</p>}
      <div className="space-y-2">{list.map(({ p, km }) => <PlaceCard key={p.id} place={p} km={km} />)}</div>
      {pos && list.length === 0 && <Empty icon={Compass} title="لا يوجد شيء ضمن هذا النطاق" text="وسّع المسافة أو أضف أماكن جديدة." />}
    </Page>
  )
}

function PlaceListsLine({ place }) {
  const { lists } = useLists()
  const mine = lists.filter((l) => placeLists(place).includes(l.id))
  if (!mine.length) return null
  return <div className="flex flex-wrap gap-1.5 my-2">{mine.map((l) => <span key={l.id} className="text-[11px] font-bold rounded-full bg-sand-100 px-2 py-0.5">{l.emoji} {l.name}</span>)}</div>
}

export function PlaceDetailPage() {
  const { id } = useParams()
  const nav = useNavigate()
  const { items, update, remove } = usePlaces()
  const [edit, setEdit] = useState(false)
  const p = items.find((x) => x.id === id)
  if (!p) return <Page title="المكان" back="/places"><Empty icon={MapPin} title="المكان غير موجود" action={<Button onClick={() => nav('/places')}>العودة لأماكني</Button>} /></Page>
  const c = catOf(p.category)
  return (
    <Page title={p.name} subtitle={c.label} back
      actions={<IconButton label="تعديل" onClick={() => setEdit(true)}><Pencil size={19} /></IconButton>}>
      <div className="rounded-2xl overflow-hidden h-48 bg-gradient-to-br from-ember-100 to-maroon-100 grid place-items-center text-6xl mb-4">
        <BlobImage id={p.photoId} className="size-full object-cover" alt={p.name} fallback={<span>{c.emoji}</span>} />
      </div>
      <div className="flex items-center gap-2 mb-1"><DemoBadge show={p.demo} />
        <span className={`text-xs font-bold rounded-full px-2 py-0.5 ${p.status === 'visited' ? 'bg-maroon-50 text-maroon-700' : 'bg-ember-50 text-ember-600'}`}>{p.status === 'visited' ? 'زرته' : 'أريد زيارته'}</span>
        {p.visitedAt && <span className="text-xs text-ink/50">{fmtShortDate(p.visitedAt)}</span>}
      </div>
      {p.status === 'visited' && <div className="my-2"><Stars value={p.rating} size={28} onChange={(rating) => update(p.id, { rating })} /></div>}
      <PlaceListsLine place={p} />
      {p.note && <p className="text-ink/80 leading-relaxed my-3 whitespace-pre-line">{p.note}</p>}
      {p.times?.length > 0 && <p className="text-sm text-ink/60 mb-3">أنسب وقت: {p.times.map((t) => TIME_LABELS[t]).join('، ')}</p>}
      <PlaceMap places={[p]} className="h-44 mb-4" />
      <div className="grid grid-cols-2 gap-2">
        <a href={directionsLink(p.lat, p.lng)} target="_blank" rel="noreferrer"><Button className="w-full"><Navigation size={17} />الاتجاهات</Button></a>
        {p.status === 'wish'
          ? <Button variant="ember" onClick={() => update(p.id, { status: 'visited', visitedAt: new Date().toISOString() })}><CheckCircle2 size={17} />زرته</Button>
          : <Button variant="soft" onClick={() => update(p.id, { status: 'wish' })}><Heart size={17} />أريد العودة</Button>}
        {p.link && /^https?:\/\//i.test(p.link) && <a href={p.link} target="_blank" rel="noreferrer" className="col-span-2"><Button variant="outline" className="w-full"><ExternalLink size={16} />فتح في {linkSource(p.link)?.label} {linkSource(p.link)?.emoji}</Button></a>}
      </div>
      <div className="mt-6 flex justify-center"><DeleteButton label="حذف المكان" onConfirm={() => { if (p.photoId) deleteBlob(p.photoId); remove(p.id); nav('/places') }} /></div>
      <PlaceForm open={edit} onClose={() => setEdit(false)} initial={p} onSave={(v) => update(p.id, v)} />
    </Page>
  )
}

export function PlacesWidget() {
  const { items } = usePlaces()
  const nav = useNavigate()
  const [pickOpen, setPickOpen] = useState(false)
  const visited = items.filter((p) => p.status === 'visited').length
  const unrated = items.filter((p) => p.status === 'visited' && !p.rating).length
  return (
    <>
      <Card className="p-3">
        <div className="flex items-center justify-between mb-2">
          <p className="font-extrabold flex items-center gap-1.5"><MapPin size={18} className="text-maroon-600" />خريطتي</p>
          <div className="flex gap-1.5 text-[11px] font-bold">
            <span className="rounded-full bg-maroon-50 text-maroon-700 px-2 py-0.5">زرته {visited}</span>
            <span className="rounded-full bg-ember-50 text-ember-700 px-2 py-0.5">أريد زيارته {items.length - visited}</span>
          </div>
        </div>
        <div className="relative isolate">
          <PlaceMap places={items} className="h-36" interactive={false} />
          {/* زر مستقل فوق المعاينة، يترك نسبة الخريطة وروابطها في الأسفل قابلة للوصول. */}
          <button type="button" className="absolute inset-x-0 top-0 bottom-5 z-10 rounded-t-2xl focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-maroon-600" onClick={() => nav('/places')} aria-label="فتح أماكني" />
        </div>
        {unrated > 0 && <p className="text-xs text-ember-600 font-bold mt-2">⭐ لديك {unrated} أماكن بدون تقييم</p>}
      </Card>
      <button onClick={() => setPickOpen(true)} className="w-full text-start">
        <Card className="p-4 flex items-center gap-3">
          <span className="grid place-items-center size-11 rounded-xl bg-ember-500 text-white"><Dices size={22} /></span>
          <div className="flex-1"><p className="font-extrabold">عندي وقت الحين؟ اقترح مكان</p><p className="text-xs text-ink/60">حسب الساعة والمسافة</p></div>
        </Card>
      </button>
      <PickForMe open={pickOpen} onClose={() => setPickOpen(false)} />
    </>
  )
}
