// Разбор реестра Post-Award (Excel) в обычные данные для дашборда.
//
// Листы ищутся по названию, колонки — по тексту заголовков, а не по номерам,
// поэтому небольшие изменения в файле (новая колонка, сдвиг) ничего не ломают.
// Даты внутри хранятся целыми «днями Excel» (число дней от 1900 года), так что
// ни часовые пояса, ни время суток на расчёты не влияют.

import * as XLSX from "xlsx";

const DAY_MS = 86400000;
const EXCEL_EPOCH_OFFSET = 25569; // дней между 1899-12-30 и 1970-01-01

export function ymdToDay(y, m, d) {
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS) + EXCEL_EPOCH_OFFSET;
}

export function dayToYmd(day) {
  const dt = new Date((day - EXCEL_EPOCH_OFFSET) * DAY_MS);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

export function todayDay(now = new Date()) {
  return ymdToDay(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

const pad = (n) => String(n).padStart(2, "0");

export function formatDay(day) {
  if (day == null) return "—";
  const { y, m, d } = dayToYmd(day);
  return `${pad(d)}.${pad(m)}.${String(y).slice(2)}`;
}

export function cleanText(v) {
  return String(v ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

// Ключ для сопоставления названий поставщиков между листами
export function normName(s) {
  return cleanText(s)
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[«»"'“”]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Число (дата Excel), Date или текст вида "02.09.2026" / "02.09.26" -> день
export function toDay(v) {
  if (v == null || v === "") return null;
  if (v instanceof Date) return ymdToDay(v.getFullYear(), v.getMonth() + 1, v.getDate());
  if (typeof v === "number") return v > 20000 && v < 80000 ? Math.floor(v) : null;
  const m = cleanText(v).match(/(\d{1,2})[./](\d{1,2})[./](\d{2,4})/);
  if (!m) return null;
  let y = Number(m[3]);
  if (y < 100) y += 2000;
  const mo = Number(m[2]);
  const d = Number(m[1]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return ymdToDay(y, mo, d);
}

export function toNumber(v) {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (v == null) return null;
  const s = cleanText(v).replace(/\s/g, "").replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}

function findSheet(wb, needles) {
  const name = wb.SheetNames.find((n) =>
    needles.some((k) => n.toLowerCase().includes(k))
  );
  return name ? wb.Sheets[name] : null;
}

function sheetRows(ws) {
  return XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true });
}

function headerFinder(headerRow) {
  const header = headerRow.map((c) => cleanText(c).toLowerCase());
  return {
    header,
    has: (...needles) => header.findIndex((h) => needles.some((n) => h.includes(n))),
    starts: (...needles) => header.findIndex((h) => needles.some((n) => h.startsWith(n))),
  };
}

function parsePayments(rows) {
  const headerIdx = rows.findIndex((r) =>
    r.some((c) => cleanText(c).toLowerCase().startsWith("контрагент"))
  );
  if (headerIdx < 0) {
    throw new Error("На листе платежей не найдена колонка «Контрагент».");
  }
  const { header, has } = headerFinder(rows[headerIdx]);
  const c = {
    supplier: has("контрагент"),
    actNo: has("номер ав"),
    actDate: has("выставлен"),
    acceptDate: has("принят"),
    amount: has("сумма"),
    term: has("срок оплаты"),
    expected: has("ожидаем"),
    paid: has("фактическ"),
    rate: has("неустойка за 1"),
    max: has("максимальн"),
  };
  if (c.supplier < 0 || c.amount < 0) {
    throw new Error("На листе платежей не найдены колонки «Контрагент» и «Сумма АВР».");
  }
  // Заметки лежат в колонке сразу после «максимальный размер неустойки» и без заголовка
  const noteCol = c.max >= 0 && header[c.max + 1] === "" ? c.max + 1 : -1;

  const out = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    const supplier = cleanText(r[c.supplier]);
    const amount = toNumber(r[c.amount]);
    // Пропускаем строку нумерации колонок («1, 2, 3…»), итоги и пустые строки
    if (!supplier || /^\d+$/.test(supplier) || amount == null) continue;

    const rawTerm = c.term >= 0 ? r[c.term] : null;
    const termDays = toNumber(rawTerm);
    const termText = termDays == null ? cleanText(rawTerm).toLowerCase() : "";
    const rate = c.rate >= 0 ? toNumber(r[c.rate]) : null;
    const max = c.max >= 0 ? toNumber(r[c.max]) : null;

    out.push({
      supplier,
      supplierKey: normName(supplier),
      actNo: c.actNo >= 0 ? cleanText(r[c.actNo]) : "",
      actDay: c.actDate >= 0 ? toDay(r[c.actDate]) : null,
      acceptDay: c.acceptDate >= 0 ? toDay(r[c.acceptDate]) : null,
      amount,
      termDays,
      termText,
      expectedDay: c.expected >= 0 ? toDay(r[c.expected]) : null,
      paidDay: c.paid >= 0 ? toDay(r[c.paid]) : null,
      rate,
      max,
      penaltyText: rate == null && c.rate >= 0 ? cleanText(r[c.rate]).toLowerCase() : "",
      note: noteCol >= 0 ? cleanText(r[noteCol]) : "",
    });
  }
  return out;
}

function parseContracts(rows) {
  const headerIdx = rows.findIndex((r) =>
    r.some((c) => cleanText(c).toLowerCase() === "поставщик")
  );
  if (headerIdx < 0) return [];
  const { has, starts } = headerFinder(rows[headerIdx]);
  const c = {
    project: has("project"),
    supplier: has("поставщик"),
    contractNo: has("contract no"),
    end: has("contract end"),
    soNo: has("so no"),
    description: has("description"),
    activity: has("activity"),
    status: has("current status"),
    term: has("срок оплаты"),
    penalty: starts("размер договорной"),
    penaltyMax: has("максимальный размер"),
    notice: has("termination"),
  };
  if (c.supplier < 0) return [];

  const out = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    const supplier = cleanText(r[c.supplier]);
    if (!supplier) continue;
    const endRaw = c.end >= 0 ? r[c.end] : null;
    const endIsDate = typeof endRaw === "number" || endRaw instanceof Date;
    out.push({
      project: c.project >= 0 ? cleanText(r[c.project]) : "",
      supplier,
      supplierKey: normName(supplier),
      contractNo: c.contractNo >= 0 ? cleanText(r[c.contractNo]) : "",
      contractEndDay: endIsDate ? toDay(endRaw) : null,
      contractEndText: !endIsDate && c.end >= 0 ? cleanText(endRaw) : "",
      soNo: c.soNo >= 0 ? cleanText(r[c.soNo]) : "",
      description: c.description >= 0 ? cleanText(r[c.description]) : "",
      startDay: c.activity >= 0 ? toDay(r[c.activity]) : null,
      endDay: c.activity >= 0 ? toDay(r[c.activity + 1]) : null,
      endNote: c.activity >= 0 && toDay(r[c.activity + 1]) == null ? cleanText(r[c.activity + 1]) : "",
      status: c.status >= 0 ? cleanText(r[c.status]) : "",
      payTerm: c.term >= 0 ? cleanText(r[c.term]) : "",
      penaltyText: c.penalty >= 0 ? cleanText(r[c.penalty]) : "",
      penaltyMaxText: c.penaltyMax >= 0 ? cleanText(r[c.penaltyMax]) : "",
      noticeDays: c.notice >= 0 ? cleanText(r[c.notice]) : "",
    });
  }
  return out;
}

function parseContacts(rows) {
  const headerIdx = rows.findIndex((r) =>
    r.some((c) => cleanText(c).toLowerCase() === "поставщик")
  );
  if (headerIdx < 0) return {};
  const out = {};
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const name = cleanText(rows[i][0]);
    if (!name) continue;
    const emails = cleanText(rows[i][1])
      .split(/[,;\s]+/)
      .filter((e) => e.includes("@"));
    if (emails.length) out[normName(name)] = emails;
  }
  return out;
}

export function parseRegistry(arrayBuffer) {
  const wb = XLSX.read(arrayBuffer, { type: "array" });
  const paymentsSheet = findSheet(wb, ["payment", "платеж", "платёж"]);
  if (!paymentsSheet) {
    throw new Error(
      `В файле не найден лист «Payment register». Есть листы: ${wb.SheetNames.join(", ")}.`
    );
  }
  const payments = parsePayments(sheetRows(paymentsSheet));
  if (payments.length === 0) {
    throw new Error("На листе платежей не нашлось ни одной строки с актом.");
  }
  const contractsSheet = findSheet(wb, ["pa status", "договор"]);
  const contactsSheet = findSheet(wb, ["контакт", "contact"]);
  return {
    payments,
    contracts: contractsSheet ? parseContracts(sheetRows(contractsSheet)) : [],
    contacts: contactsSheet ? parseContacts(sheetRows(contactsSheet)) : {},
  };
}
