// نسخ احتياطية محلية قابلة للنقل بين النطاقات، دون اتصال بخادم.
import { STORAGE_KEY, normalizeState, toAmount } from "./logic.mjs";

export const BACKUP_FORMAT = "3bot-salary-backup";
export const BACKUP_VERSION = 1;
export const RECOVERY_KEY = "3bot-salary:pre-import:v1";
export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;

const currencies = new Set(["ر.س", "د.إ", "د.ك", "ر.ق", "د.ب", "ر.ع", "ج.م", "د.أ", "$"]);
const kinds = ["commitments", "debts", "expenses"];
const object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const validAmount = (value) => typeof value === "number" && Number.isFinite(value)
  && value >= 0 && value <= Number.MAX_SAFE_INTEGER / 100 && toAmount(value) === value;
const validDate = (value) => {
  if (value === "") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const validItemId = (value) => typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
const validName = (value) => typeof value === "string" && value.trim().length > 0 && value.length <= 120;

function invalid() {
  throw new Error("ملف النسخة الاحتياطية غير صالح أو يحتوي بيانات غير متوافقة.");
}

// لا نطبّع ملفًا فاسدًا ثم نستبدل به البيانات: تُفحص جميع الحقول أولًا.
export function validateBackupState(raw) {
  if (!object(raw) || !object(raw.settings)) invalid();
  const { salary, currency, salaryDate, nextSalaryDate } = raw.settings;
  if (!validAmount(salary) || !currencies.has(currency) || !validDate(salaryDate)
      || !validDate(nextSalaryDate) || (salaryDate && nextSalaryDate && nextSalaryDate < salaryDate)) invalid();
  for (const kind of kinds) {
    const list = raw[kind];
    if (!Array.isArray(list)) invalid();
    const ids = new Set();
    for (const item of list) {
      if (!object(item) || !validItemId(item.id) || ids.has(item.id) || !validName(item.name)) invalid();
      ids.add(item.id);
      if (kind === "commitments" && (!validAmount(item.amount) || typeof item.paid !== "boolean")) invalid();
      if (kind === "debts" && (!validAmount(item.monthly) || !validAmount(item.remaining) || typeof item.paid !== "boolean")) invalid();
      if (kind === "expenses" && (!validAmount(item.amount) || !validDate(item.date))) invalid();
    }
  }
  return normalizeState(raw);
}

export function createBackup(state, exportedAt = new Date()) {
  return JSON.stringify({
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: exportedAt.toISOString(),
    state: validateBackupState(state),
  });
}

export function parseBackup(text) {
  if (typeof text !== "string" || new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) {
    throw new Error("الملف أكبر من الحد المسموح (8 ميغابايت).");
  }
  let raw;
  try { raw = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { invalid(); }
  if (!object(raw) || raw.format !== BACKUP_FORMAT) invalid();
  if (raw.version !== BACKUP_VERSION) throw new Error("إصدار النسخة الاحتياطية غير مدعوم.");
  return validateBackupState(raw.state);
}

// حفظ لقطة قابلة للتنزيل قبل الاستبدال. لا نحذف مفتاح البيانات الأصلي أبدًا.
// setItem عملية ذرية لمفتاح واحد؛ إذا فشلت الكتابة، تبقى البيانات الأصلية.
export function restoreBackup(storage, importedState, currentState) {
  const next = validateBackupState(importedState);
  const current = validateBackupState(currentState);
  const persisted = storage.getItem(STORAGE_KEY);
  // لا نستبدل بيانات أحدث حفظها تبويب آخر أو حالة لم يكتمل حفظها.
  if (persisted !== null && JSON.stringify(validateBackupState(JSON.parse(persisted))) !== JSON.stringify(current)) {
    throw new Error("تغيّرت البيانات المحلية؛ أعد تحميل الصفحة قبل الاستيراد.");
  }
  const snapshot = createBackup(current);
  const previous = storage.getItem(RECOVERY_KEY);
  storage.setItem(RECOVERY_KEY, snapshot);
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch (error) {
    try {
      if (previous === null) storage.removeItem(RECOVERY_KEY);
      else storage.setItem(RECOVERY_KEY, previous);
    } catch { /* البيانات الأصلية ما زالت محفوظة؛ تبقى اللقطة الأحدث إن تعذّر التراجع. */ }
    throw error;
  }
  return next;
}
