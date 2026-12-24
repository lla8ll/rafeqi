export class AccountDeletionError extends Error {
  constructor(stage, filesMayBeDeleted, rpcAttempted, cause) {
    super('تعذّر إكمال حذف الحساب', { cause })
    this.stage = stage
    this.filesMayBeDeleted = filesMayBeDeleted
    this.rpcAttempted = rpcAttempted
  }
}

// تستلزم Supabase إزالة الملفات عبر Storage API أولاً؛ لا نحذف صفوف records/profiles
// من العميل. دالة delete_my_account تحذف Auth وتتكفل علاقات FK بحذف الصفوف في معاملة DB.
// لا يمكن جعل Storage وAuth معاملة واحدة؛ نبلغ صراحة عن أي تنظيف جزئي أو نتيجة RPC غير مؤكدة.
export async function deleteOwnCloudAccount(client, id, { batchSize = 1000, maxListPages = 256 } = {}) {
  let stage = 'files', filesMayBeDeleted = false, rpcAttempted = false, pages = 0
  const safeSegment = value => typeof value === 'string' && value.length > 0 && value !== '.' && value !== '..' && !/[\/\\\0]/.test(value)
  const assertOwner = async () => {
    const { data, error } = await client.auth.getSession()
    if (error || data?.session?.user?.id !== id) throw new Error('تغيّر الحساب المصادق عليه')
  }
  try {
    if (!safeSegment(id) || !Number.isInteger(batchSize) || batchSize < 1 || batchSize > 1000 || !Number.isInteger(maxListPages) || maxListPages < 1) throw new Error('إعداد حذف غير صالح')
    const bucket = client.storage.from('files')
    const drain = async (prefix, depth = 0) => {
      if (depth > 32) throw new Error('تداخل مجلدات التخزين أكبر من الحد')
      let previous = null
      while (true) {
        if (++pages > maxListPages) throw new Error('تجاوز الحد الآمن لتنظيف الملفات')
        await assertOwner()
        // نقرأ الصفحة الأولى دائمًا بعد الحذف؛ زيادة offset ستتجاوز ملفات باقية.
        const { data, error } = await bucket.list(prefix, { limit: batchSize, offset: 0, sortBy: { column: 'name', order: 'asc' } })
        if (error || !Array.isArray(data) || data.length > batchSize) throw error || new Error('استجابة تخزين غير صالحة')
        if (!data.length) return
        if (data.some(item => !safeSegment(item?.name) || (item.id !== null && !item.id))) throw new Error('اسم أو نوع ملف غير صالح')
        const signature = JSON.stringify(data.map(item => [item.name, item.id]).sort((a, b) => a[0].localeCompare(b[0])))
        if (signature === previous) throw new Error('توقف تقدم تنظيف الملفات')
        previous = signature
        const files = []
        for (const item of data) {
          const path = `${prefix}/${item.name}`
          if (item.id === null) await drain(path, depth + 1)
          else files.push(path)
        }
        if (files.length) {
          await assertOwner()
          filesMayBeDeleted = true // حتى فشل الشبكة قد يعني أن الطلب وصل جزئيًا
          const { error: removeError } = await bucket.remove(files)
          if (removeError) throw removeError
        }
      }
    }
    await drain(id)
    stage = 'account'
    await assertOwner()
    rpcAttempted = true
    const { error } = await client.rpc('delete_my_account')
    if (error) throw error
    return { accountDeleted: true }
  } catch (cause) {
    throw new AccountDeletionError(stage, filesMayBeDeleted, rpcAttempted, cause)
  }
}
