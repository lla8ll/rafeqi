// منطق حساب حاسبة الراتب والالتزامات — وحدة نقية قابلة للاختبار في Node والمتصفح.

export const STORAGE_KEY = "3bot-salary:v1";

export function emptyState() {
  return {
    settings: { salary: 0, salaryDate: "", nextSalaryDate: "", currency: "ر.س" },
    commitments: [],
    debts: [],
    expenses: [],
  };
}

export function toAmount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

function cleanItem(item, fields) {
  const out = { id: String(item?.id || "") };
  for (const field of fields) {
    if (field === "amount" || field === "monthly" || field === "remaining") {
      out[field] = toAmount(item?.[field]);
    } else if (field === "paid") {
      out[field] = item?.paid === true;
    } else {
      out[field] = typeof item?.[field] === "string" ? item[field].slice(0, 120) : "";
    }
  }
  return out;
}

export function normalizeState(raw) {
  const base = emptyState();
  if (!raw || typeof raw !== "object") return base;
  const settings = raw.settings && typeof raw.settings === "object" ? raw.settings : {};
  base.settings = {
    salary: toAmount(settings.salary),
    salaryDate: typeof settings.salaryDate === "string" ? settings.salaryDate : "",
    nextSalaryDate: typeof settings.nextSalaryDate === "string" ? settings.nextSalaryDate : "",
    currency: typeof settings.currency === "string" && settings.currency ? settings.currency.slice(0, 8) : "ر.س",
  };
  base.commitments = Array.isArray(raw.commitments)
    ? raw.commitments.map((i) => cleanItem(i, ["name", "amount", "paid"])).filter((i) => i.name)
    : [];
  base.debts = Array.isArray(raw.debts)
    ? raw.debts.map((i) => cleanItem(i, ["name", "monthly", "remaining", "paid"])).filter((i) => i.name)
    : [];
  base.expenses = Array.isArray(raw.expenses)
    ? raw.expenses.map((i) => cleanItem(i, ["name", "amount", "date"])).filter((i) => i.name)
    : [];
  return base;
}

export function loadState(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return emptyState();
  }
}

export function saveState(storage, state) {
  storage.setItem(STORAGE_KEY, JSON.stringify(normalizeState(state)));
}

export function sumBy(items, field) {
  return Math.round(items.reduce((total, item) => total + toAmount(item[field]), 0) * 100) / 100;
}

// الأيام المتبقية حتى تاريخ الراتب القادم، شاملة يوم الراتب نفسه بحد أدنى يوم واحد.
// تعيد null عند غياب تاريخ صالح.
export function daysUntil(nextSalaryDate, today = new Date()) {
  if (!nextSalaryDate) return null;
  const target = new Date(`${nextSalaryDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diff = Math.round((target - start) / 86400000);
  return Math.max(1, diff);
}

export function computeTotals(state, today = new Date()) {
  const normalized = normalizeState(state);
  const salary = normalized.settings.salary;
  const commitmentsTotal = sumBy(normalized.commitments, "amount");
  const debtsTotal = sumBy(normalized.debts, "monthly");
  const expensesTotal = sumBy(normalized.expenses, "amount");
  const remaining =
    Math.round((salary - commitmentsTotal - debtsTotal - expensesTotal) * 100) / 100;
  const days = daysUntil(normalized.settings.nextSalaryDate, today);
  const dailyShare = days ? Math.round((remaining / days) * 100) / 100 : null;
  return { salary, commitmentsTotal, debtsTotal, expensesTotal, remaining, days, dailyShare };
}

// بدء شهر جديد: مسح المصاريف، إعادة المدفوع لغير مدفوع،
// وإنقاص أقساط الديون المدفوعة من إجمالي المتبقي (لا ينزل عن الصفر).
export function startNewMonth(state) {
  const next = normalizeState(state);
  next.expenses = [];
  next.commitments = next.commitments.map((item) => ({ ...item, paid: false }));
  next.debts = next.debts.map((debt) => ({
    ...debt,
    remaining: debt.paid ? Math.max(0, Math.round((debt.remaining - debt.monthly) * 100) / 100) : debt.remaining,
    paid: false,
  }));
  return next;
}

export function formatMoney(amount, currency) {
  const formatted = new Intl.NumberFormat("ar-SA-u-nu-latn", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
  return currency ? `${formatted} ${currency}` : formatted;
}
