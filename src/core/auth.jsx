// حالة تسجيل الدخول (Supabase Auth) + تشغيل المزامنة + نافذة أول مزامنة
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase, cloudEnabled } from './supabase.js'
import { needsFirstSync, startAutoSync, stopAutoSync, onSignedOut } from './sync.js'
import { signOutOwnedSession } from './sessionSignOut.js'

const AuthCtx = createContext({ cloudEnabled: false, user: null, session: null, ready: true })

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(!cloudEnabled)
  const [pendingFirstSync, setPendingFirstSync] = useState(false)
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    if (!cloudEnabled) return
    let alive = true
    supabase.auth.getSession().then(({ data }) => { if (alive) { setSession(data.session); setReady(true) } })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
    })
    return () => { alive = false; sub.subscription.unsubscribe() }
  }, [])

  const user = session?.user ?? null
  useEffect(() => {
    if (!user) { stopAutoSync(); setPendingFirstSync(false); return }
    if (needsFirstSync(user.id)) { stopAutoSync(); setPendingFirstSync(true) }
    else { setPendingFirstSync(false); startAutoSync(user) }
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const signOut = useCallback(async ({ keep = false } = {}) => {
    await signOutOwnedSession(supabase, user?.id, onSignedOut, { keep })
  }, [user?.id])

  const firstSyncDone = useCallback(() => { setPendingFirstSync(false); if (user) startAutoSync(user) }, [user])

  const value = useMemo(() => ({ cloudEnabled, ready, session, user, signOut, pendingFirstSync, firstSyncDone, recovery, setRecovery }),
    [ready, session, user, signOut, pendingFirstSync, firstSyncDone, recovery])
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)
