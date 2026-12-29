import React, { useLayoutEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { notifyAll, useStore, readJSON, writeJSON, storageKey } from '../core/storage.js'
import { useAuth } from '../core/auth.jsx'
import { useSyncStatus, syncOwner, syncNow } from '../core/sync.js'
import { useLocation } from 'react-router-dom'

const empty = []
export function useList(ns, key) {
  const [rows] = useStore(ns, key, empty)
  if (!Array.isArray(rows)) throw Error('تعذّر قراءة السجلات')
  return { ns, key, rows }
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export function persist(changes) {
  const stamp = new Date().toISOString()
  const pending = []
  for (const [{ ns, key, rows }, items] of changes) {
    if (same(rows, items)) continue
    const old = new Map(rows.map((x) => [x.id, x]))
    if (new Set(items.map((x) => x.id)).size !== items.length || items.some((x) => !x.id))
      throw Error('تعارض المعرّفات')
    if (!same(readJSON(ns, key, null) ?? [], rows)) throw Error('تغيّرت البيانات في نافذة أخرى')
    const value = items.map((x) => (same(old.get(x.id), x) ? x : { ...x, updatedAt: stamp }))
    pending.push({ ns, key, value })
  }
  if (!pending.length) return
  const keys = [...pending.map((x) => storageKey(x.ns, x.key)), storageKey('core', 'deletedItems'), 'rafeqi-sync:mtime']
  const before = keys.map((k) => [k, localStorage.getItem(k)])
  try {
    for (const p of pending)
      if (!writeJSON(p.ns, p.key, p.value)) throw Error('تعذّر الحفظ. تحقّق من مساحة الجهاز.')
  } catch (e) {
    // Free only new bytes first. Never delete a pre-existing key during recovery.
    const changed = before.filter(([k,v]) => localStorage.getItem(k) !== v)
    const growth = ([k,v]) => (localStorage.getItem(k)?.length || 0) - (v?.length || 0)
    for (const [k,v] of changed.sort((a,b) => growth(b)-growth(a))) {
      if (v === null) localStorage.removeItem(k)
      else localStorage.setItem(k,v)
    }
    notifyAll()
    throw e
  }
}
export function Status({ id }) {
  const { user } = useAuth()
  const { phase, lastSyncedAt, error } = useSyncStatus()
  const linked = user && syncOwner() === user.id
  const label = !linked
    ? 'محفوظ على الجهاز'
    : phase === 'syncing'
      ? 'جارٍ التزامن…'
      : phase === 'offline'
        ? 'دون اتصال'
        : error
          ? 'تعذّرت المزامنة'
          : lastSyncedAt
            ? 'آخر مزامنة ' +
              new Date(lastSyncedAt).toLocaleTimeString('ar-SA', { hour: 'numeric', minute: '2-digit' })
            : 'زامن الآن'
  return (
    <div className="syncbar" data-revision={__CENTER_REVISION__}>
      <a href="/apps">{__CENTERS_TRIAL__ ? 'تجربة محلية' : 'التطبيقات'}</a>
      {__CENTERS_TRIAL__ ? (
        <a href={id === 'family' ? '/apps/goals/' : '/apps/family/'}>
          {id === 'family' ? 'جرّب أهدافي' : 'جرّب عائلتي'} ↗
        </a>
      ) : linked ? (
        <button disabled={phase === 'syncing'} onClick={() => syncNow()}>
          {label} ↻
        </button>
      ) : (
        <a href="/account">{label} · الحساب</a>
      )}
      <a href={'/' + id + '?classic=1'}>العرض السابق</a>
    </div>
  )
}
export function Gate({ css, Classic, children }) {
  const { ready, user } = useAuth(),
    { search } = useLocation()
  const host = useRef(),
    [root, mount] = useState(null)
  const classic = ['classic', 'new', 'id', 'edit'].some((k) => new URLSearchParams(search).has(k))
  const owner = syncOwner(),
    blocked = owner && owner !== user?.id
  useLayoutEffect(() => {
    if (!host.current) return
    const el = host.current
    mount(el.shadowRoot || el.attachShadow({ mode: 'open' }))
    const old = document.body.style.overflow
    const hidden = [...el.parentElement.children].filter((n) => n !== el && n.matches('nav') && !n.inert)
    hidden.forEach((n) => (n.inert = true))
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = old
      hidden.forEach((n) => (n.inert = false))
    }
  }, [classic, ready, blocked])
  if (!ready) return <p>جارٍ التحميل…</p>
  if (blocked) return <a href="/account">راجع حساب الجهاز قبل فتح البيانات</a>
  if (classic) return <Classic />
  return (
    <div ref={host} style={{ position: 'fixed', inset: 0, zIndex: 60 }}>
      {root &&
        createPortal(
          <>
            <style>
              {css.replace(/:root|\bbody\{/g, (m) => (m === ':root' ? ':host' : '.surface{')) +
                `
 :host{display:block;background:var(--bg);color-scheme:light}
 .surface{height:100%;overflow:auto;overscroll-behavior:contain;padding-top:env(safe-area-inset-top)}
 .syncbar{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:12px;margin:0 0 14px;color:var(--muted)}
 .syncbar a,.syncbar button{color:inherit;text-decoration:none;padding:6px 0;font-weight:700}
 .syncbar button{color:var(--accent,var(--teal))}
 `}
            </style>
            <div className="surface" dir="rtl">
              {children}
            </div>
          </>,
          root,
        )}
    </div>
  )
}
