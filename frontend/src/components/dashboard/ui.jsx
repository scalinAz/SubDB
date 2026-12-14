import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { chipStyle, d } from "../../dashboardStyles.js";
import { formatDay } from "../../lib/registry.js";
import { plural } from "../../lib/registryStats.js";

// Валюту поменять здесь, если реестр ведётся не в тенге
export const CURRENCY = "₸";

const nf0 = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function money(n, { exact = false } = {}) {
  if (n == null) return "—";
  return exact && !Number.isInteger(n) ? nf2.format(n) : nf0.format(Math.round(n));
}

// «20.08.26 – 30.10.26», «с …», «до …» или «не указан» — без висящих тире
export function periodText(c) {
  const a = c.startDay;
  const b = c.endDay;
  if (a != null && b != null) return `${formatDay(a)} – ${formatDay(b)}`;
  if (a != null) return `с ${formatDay(a)}`;
  if (b != null) return `до ${formatDay(b)}`;
  return "не указан";
}

export const actsWord = (n) => plural(n, ["акт", "акта", "актов"]);

export function Chip({ tone = "gray", children, title, style }) {
  return (
    <span style={chipStyle(tone, style)} title={title}>
      {children}
    </span>
  );
}

export function ActStatus({ act }) {
  switch (act.status) {
    case "overdue":
      return <Chip tone="red">Просрочка {act.days} дн.</Chip>;
    case "today":
      return <Chip tone="amber">Оплатить сегодня</Chip>;
    case "upcoming":
      return <Chip tone={act.days <= 7 ? "amber" : "gray"}>через {act.days} дн.</Chip>;
    case "paid":
      return <Chip tone="green">Оплачено {formatDay(act.paidDay)}</Chip>;
    default:
      return <Chip tone="gray" style={{ outline: "1px dashed #B8C0CA" }}>Нет срока</Chip>;
  }
}

export function CopyButton({ value }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // буфер обмена недоступен — молча пропускаем
    }
  };
  return (
    <button style={d.copyBtn} onClick={copy} title="Скопировать" aria-label={`Скопировать ${value}`}>
      {copied ? <Check size={12} style={{ color: "var(--green)" }} /> : <Copy size={12} />}
    </button>
  );
}
