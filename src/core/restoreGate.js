// تنسيق داخل التبويب فقط. تبقى مزامنة الحساب وتسجيل الخروج بترتيبهما المعتاد.
let pending = null
let syncing = 0

export async function duringRestore(run) {
  if (pending || syncing) throw new Error('توجد استعادة أو مزامنة جارية. أعد المحاولة بعد انتهائها.')
  let release
  pending = new Promise(resolve => { release = resolve })
  try { return await run() }
  finally { pending = null; release() }
}

export async function duringSync(run) {
  while (pending) await pending
  syncing++
  try { return await run() }
  finally { syncing-- }
}
