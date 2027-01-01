// Supplemental UI screening, not a replacement for Supabase's server-side policy.
// SHA-1 is only the lookup format of the public k-anonymity corpus, never password storage.
export async function assertNewPasswordAllowed(password, { fetchImpl = globalThis.fetch, timeoutMs = 8000 } = {}) {
  if (typeof password !== 'string' || password.length < 8) throw { code: 'weak_password' }
  let controller
  let timer
  try {
    const digest = await globalThis.crypto.subtle.digest('SHA-1', new TextEncoder().encode(password))
    const hash = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase()
    const prefix = hash.slice(0, 5)
    const suffix = hash.slice(5)
    controller = new AbortController()
    timer = setTimeout(() => controller.abort(), timeoutMs)
    const response = await fetchImpl('https://api.pwnedpasswords.com/range/' + prefix, {
      method: 'GET',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      headers: { 'Add-Padding': 'true' },
      signal: controller.signal,
    })
    if (response.status !== 200) throw new Error('unavailable')
    const text = await response.text()
    if (text.length > 512 * 1024 || !text.trim()) throw new Error('invalid response')
    let exposed = false
    for (const row of text.trim().split(/\r?\n/)) {
      const match = /^([A-F0-9]{35}):([0-9]{1,12})$/i.exec(row)
      if (!match) throw new Error('invalid response')
      if (match[1].toUpperCase() === suffix && Number(match[2]) > 0) exposed = true
    }
    if (exposed) throw { code: 'compromised_password' }
  } catch (error) {
    if (error?.code === 'compromised_password') throw error
    // Never expose request URL, hash, password, or upstream error in logs/UI.
    throw { code: 'password_check_unavailable' }
  } finally {
    clearTimeout(timer)
  }
}
