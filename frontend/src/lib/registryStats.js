// Расчёты для дашборда. Всё считается от переданной даты «сегодня»,
// а не берётся из текста в файле, поэтому цифры всегда актуальны на день открытия.

const SOON_DAYS = 7; // «ближайшие» платежи: сегодня и ещё 7 дней

// Срок оплаты: берём «Ожидаемую дату» из реестра, а если её нет — считаем так же,
// как формула в самом реестре: дата принятия акта + срок в днях + 1.
function dueDayOf(p) {
  if (p.expectedDay != null) return p.expectedDay;
  if (p.acceptDay != null && p.termDays != null) return p.acceptDay + p.termDays + 1;
  return null;
}

function deriveAct(p, today) {
  const dueDay = dueDayOf(p);
  let status;
  let days = 0;
  if (p.paidDay != null) status = "paid";
  else if (dueDay == null) status = "nodate";
  else if (dueDay < today) {
    status = "overdue";
    days = today - dueDay;
  } else if (dueDay === today) status = "today";
  else {
    status = "upcoming";
    days = dueDay - today;
  }

  // Расчётная неустойка: сумма × ставка в день × дни просрочки, но не больше потолка.
  let penalty = 0;
  let capped = false;
  const hasTerms = p.rate != null && p.rate > 0;
  if (status === "overdue" && hasTerms) {
    const raw = p.amount * p.rate * days;
    const cap = p.max != null && p.max > 0 ? p.amount * p.max : Infinity;
    penalty = Math.min(raw, cap);
    capped = raw > cap;
  }
  return { ...p, dueDay, status, days, penalty, capped, hasTerms };
}

const isUnpaid = (a) => a.status !== "paid";
const isSoon = (a) => a.status === "today" || (a.status === "upcoming" && a.days <= SOON_DAYS);
const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);

function termLabel(acts) {
  const parts = [];
  for (const a of acts) {
    const label = a.termDays != null ? `${a.termDays} дн.` : a.termText || "";
    if (label && !parts.includes(label)) parts.push(label);
  }
  return parts.join(", ");
}

function penaltyLabel(acts) {
  const withTerms = acts.find((a) => a.hasTerms);
  if (withTerms) {
    const rate = +(withTerms.rate * 100).toFixed(3);
    const max = withTerms.max != null ? `, макс. ${+(withTerms.max * 100).toFixed(2)}%` : "";
    return `${String(rate).replace(".", ",")}% в день${max}`;
  }
  const text = acts.map((a) => a.penaltyText).find(Boolean);
  return text || "";
}

export function computeStats(data, today) {
  const acts = data.payments.map((p) => deriveAct(p, today));

  const contractsByKey = new Map();
  for (const c of data.contracts) {
    if (!contractsByKey.has(c.supplierKey)) contractsByKey.set(c.supplierKey, []);
    contractsByKey.get(c.supplierKey).push(c);
  }

  const bySupplier = new Map();
  for (const a of acts) {
    if (!bySupplier.has(a.supplierKey)) bySupplier.set(a.supplierKey, []);
    bySupplier.get(a.supplierKey).push(a);
  }

  const suppliers = [...bySupplier.entries()].map(([key, list]) => {
    const unpaid = list.filter(isUnpaid);
    const overdue = list.filter((a) => a.status === "overdue");
    const upcoming = list.filter((a) => a.status === "today" || a.status === "upcoming");
    const contracts = contractsByKey.get(key) || [];
    const projects = [...new Set(contracts.map((c) => c.project).filter(Boolean))];
    const nextDue = upcoming.length ? Math.min(...upcoming.map((a) => a.dueDay)) : null;
    // Неоплаченные — по сроку (самые старые сверху), оплаченные — в конце
    const sorted = [...list].sort((x, y) => {
      if (isUnpaid(x) !== isUnpaid(y)) return isUnpaid(x) ? -1 : 1;
      return (x.dueDay ?? Infinity) - (y.dueDay ?? Infinity);
    });
    return {
      key,
      name: list[0].supplier,
      acts: sorted,
      contracts,
      projects,
      emails: data.contacts[key] || [],
      unpaidSum: sum(unpaid, (a) => a.amount),
      unpaidCount: unpaid.length,
      overdueSum: sum(overdue, (a) => a.amount),
      overdueCount: overdue.length,
      maxOverdue: overdue.length ? Math.max(...overdue.map((a) => a.days)) : 0,
      soonCount: list.filter(isSoon).length,
      nodateCount: list.filter((a) => a.status === "nodate").length,
      nextDue,
      nextDueDays: nextDue != null ? nextDue - today : null,
      paidSum: sum(list.filter((a) => a.status === "paid"), (a) => a.amount),
      paidCount: list.length - unpaid.length,
      penaltySum: sum(list, (a) => a.penalty),
      term: termLabel(list),
      penaltyInfo: penaltyLabel(list),
      notes: [...new Set(list.map((a) => a.note).filter(Boolean))],
    };
  });

  // Сначала самая старая просрочка, затем ближайший срок, затем те, кому всё оплачено
  suppliers.sort((a, b) => {
    const rank = (s) => (s.overdueCount ? 0 : s.unpaidCount ? 1 : 2);
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (a.maxOverdue !== b.maxOverdue) return b.maxOverdue - a.maxOverdue;
    return (a.nextDue ?? Infinity) - (b.nextDue ?? Infinity) || a.name.localeCompare(b.name, "ru");
  });

  const overdue = acts.filter((a) => a.status === "overdue");
  const soon = acts.filter(isSoon);
  const later = acts.filter((a) => a.status === "upcoming" && a.days > SOON_DAYS);
  const nodate = acts.filter((a) => a.status === "nodate");
  const paid = acts.filter((a) => a.status === "paid");
  const unpaid = acts.filter(isUnpaid);
  const noTermsOverdue = overdue.filter((a) => !a.hasTerms);

  const kpi = {
    overdue: { sum: sum(overdue, (a) => a.amount), count: overdue.length, suppliers: new Set(overdue.map((a) => a.supplierKey)).size },
    soon: { sum: sum(soon, (a) => a.amount), count: soon.length },
    later: { sum: sum(later, (a) => a.amount), count: later.length },
    nodate: { sum: sum(nodate, (a) => a.amount), count: nodate.length },
    unpaid: { sum: sum(unpaid, (a) => a.amount), count: unpaid.length, suppliers: new Set(unpaid.map((a) => a.supplierKey)).size },
    paid: { sum: sum(paid, (a) => a.amount), count: paid.length },
    penalty: { sum: sum(overdue, (a) => a.penalty), count: overdue.filter((a) => a.penalty > 0).length, noTermsCount: noTermsOverdue.length },
  };

  // «На что обратить внимание» — только то, что видно прямо из данных
  const alerts = [];
  const longOverdue = overdue.filter((a) => a.days > 30);
  if (longOverdue.length) {
    const names = [...new Set(longOverdue.map((a) => a.supplier))];
    alerts.push({
      level: "danger",
      title: `Просрочка более 30 дней: ${longOverdue.length} ${plural(longOverdue.length, ["акт", "акта", "актов"])}`,
      detail: names.join(", "),
      sum: sum(longOverdue, (a) => a.amount),
    });
  }
  const byNote = new Map();
  for (const a of acts.filter((x) => x.note)) {
    if (!byNote.has(a.note)) byNote.set(a.note, []);
    byNote.get(a.note).push(a);
  }
  for (const [note, list] of byNote) {
    alerts.push({
      level: "warn",
      title: `Пометка в реестре: «${note}»`,
      detail: `${[...new Set(list.map((a) => a.supplier))].join(", ")} · ${list.length} ${plural(list.length, ["акт", "акта", "актов"])}`,
      sum: sum(list, (a) => a.amount),
    });
  }
  for (const a of nodate) {
    alerts.push({
      level: "warn",
      title: "Нет срока оплаты",
      detail: `${a.supplier}, акт №${a.actNo}${a.termText ? ` (${a.termText}, ещё не оплачен)` : ""}`,
      sum: a.amount,
    });
  }

  // Договоры: сколько осталось до конца периода работ
  const contracts = data.contracts.map((c) => ({
    ...c,
    leftDays: c.endDay != null ? c.endDay - today : null,
    closed: /closed/i.test(c.status),
  }));

  const projects = [...new Set(data.contracts.map((c) => c.project).filter(Boolean))];

  return { acts, suppliers, kpi, alerts, contracts, projects, today };
}

export function plural(n, forms) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b > 1 && b < 5) return forms[1];
  if (b === 1) return forms[0];
  return forms[2];
}
