import { Navigate, Routes, Route, Link, useLocation, useNavigationType } from 'react-router-dom'
import { lazy, useEffect, Suspense } from 'react'
import { useAuth } from '../../core/auth.jsx'
import { syncOwner } from '../../core/sync.js'
import { firstPath } from '../../core/layout.js'
import ModuleErrorBoundary from '../../components/ModuleErrorBoundary.jsx'
import { suiteGroups } from './suite.js'

const Combined = lazy(()=>import('../unified/Combined.jsx'))

function Integrated({group}) {
  const name=group.integration
  return <main className="max-w-2xl mx-auto px-4 pt-safe pb-nav">
    <Link className="inline-block py-4 font-bold" to={firstPath(group)}>العودة إلى {group.title}</Link>
    <h1 className="text-2xl font-extrabold">{name}</h1>
    <p className="text-sm my-3">تظهر هنا البيانات المرتبطة أو المستوردة فقط. تبقى بيانات التطبيق الأصلي في مكانها.</p>
    <Combined notes={name==='Notes'} expanded />
    <a className="block py-3 underline" href={'https://'+name.toLowerCase()+'.3bot.dev/'}>فتح {name} الأصلي ↗</a>
  </main>
}

// Leave this app for deep links into other modules instead of losing the destination.
function Exit() {
  const {pathname,search,hash}=useLocation()
  useEffect(()=>{
    if (/^\/[a-z][a-z0-9-]*(?:\/[^\\]*)?$/.test(pathname) && !pathname.startsWith('/apps/'))
      window.location.replace(window.location.origin+pathname+search+hash)
    else window.location.replace('/apps')
  },[pathname,search,hash])
  return <a href="/apps">دليل التطبيقات</a>
}

export default function Standalone({modules,id}) {
  const {ready,user}=useAuth()
  const group=suiteGroups(modules).find(g=>g.id===id && !g.href)
  const owner=syncOwner()
  if(!ready) return <p role="status">جارٍ التحميل…</p>
  if(owner && owner!==user?.id) return <div className="p-6">بيانات الجهاز مرتبطة بحساب آخر. <a className="underline" href="/account">راجع حساب رفيقي</a></div>
  if(!group) return <div className="p-6">التطبيق غير متاح. <a className="underline" href="/settings">راجع إعدادات الأقسام</a></div>
  const parts=[group,...group.children]
  return <>
    <Suspense fallback={<p role="status">جارٍ التحميل…</p>}>
      <Routes>
        <Route path="/" element={<Start group={group}/>}/>
        {group.integration && <Route path={group.integration.toLowerCase()} element={<Integrated group={group}/>}/>}
        {parts.flatMap(m=>m.routes.map(r=><Route key={r.path} path={r.path}
          element={<ModuleErrorBoundary moduleId={m.id}><r.component module={m}/></ModuleErrorBoundary>}/>))}
        <Route path="*" element={<Exit/>}/>
      </Routes>
    </Suspense>
    <nav aria-label="تطبيقات 3BOT" className="fixed bottom-0 inset-x-0 z-40 bg-sand-100 border-t border-sand-200 flex justify-evenly text-sm font-bold" style={{paddingBottom:'env(safe-area-inset-bottom)'}}>
      <Link className="py-4" to={firstPath(group)}>{id==='sakina'?'سكينة':group.title}</Link>
      {group.integration && <Link className="py-4" to={'/'+group.integration.toLowerCase()}>{group.integration}</Link>}
      {group.children.filter(m=>!['prayer','adhkar'].includes(m.id)).map(m=><Link className="py-4" key={m.id} to={firstPath(m)}>{m.title}</Link>)}
      <a className="py-4" href="/apps">التطبيقات</a>
    </nav>
  </>
}

function Start({group}) {
  const action=useNavigationType()
  const {search,hash}=useLocation()
  if(action==="PUSH") return <DirectoryExit/>
  return <Navigate replace to={firstPath(group)+search+hash}/>
}

function DirectoryExit(){
  useEffect(()=>{window.location.replace('/apps')},[])
  return <a href="/apps">دليل التطبيقات</a>
}
