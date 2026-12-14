import { d } from "../../dashboardStyles.js";
import { money, actsWord, CURRENCY } from "./ui.jsx";
import { plural } from "../../lib/registryStats.js";

function Card({ tone, label, value, caption }) {
  return (
    <div style={d.kpiCard(tone === "neutral" ? "gray" : tone)}>
      <div style={d.kpiLabel}>{label}</div>
      <div style={d.kpiValue(tone)}>{value}</div>
      <div style={d.kpiCaption}>{caption}</div>
    </div>
  );
}

export default function KpiRow({ kpi }) {
  const cur = (n) => `${money(n)} ${CURRENCY}`;
  const supp = (n) => `${n} ${plural(n, ["поставщик", "поставщика", "поставщиков"])}`;
  const act = (n) => `${n} ${actsWord(n)}`;

  return (
    <div style={d.kpiGrid}>
      <Card
        tone={kpi.overdue.count ? "red" : "green"}
        label="Просрочено"
        value={cur(kpi.overdue.sum)}
        caption={kpi.overdue.count ? `${act(kpi.overdue.count)} · ${supp(kpi.overdue.suppliers)}` : "Просроченных платежей нет"}
      />
      <Card
        tone={kpi.soon.count ? "amber" : "neutral"}
        label="Оплатить в ближайшие 7 дней"
        value={cur(kpi.soon.sum)}
        caption={kpi.soon.count ? `${act(kpi.soon.count)}, включая сегодняшние` : "Ближайших платежей нет"}
      />
      <Card
        tone="neutral"
        label="Всего к оплате"
        value={cur(kpi.unpaid.sum)}
        caption={
          `${act(kpi.unpaid.count)} · ${supp(kpi.unpaid.suppliers)}` +
          (kpi.nodate.count ? ` · ${kpi.nodate.count} без срока оплаты` : "")
        }
      />
      <Card
        tone={kpi.penalty.sum > 0 ? "amber" : "neutral"}
        label="Расчётная неустойка"
        value={cur(kpi.penalty.sum)}
        caption={
          kpi.penalty.count
            ? `по ${act(kpi.penalty.count)}, ставки из реестра` +
              (kpi.penalty.noTermsCount ? ` · ещё ${kpi.penalty.noTermsCount} без неустойки` : "")
            : "Начисления нет"
        }
      />
      <Card
        tone="green"
        label="Оплачено"
        value={cur(kpi.paid.sum)}
        caption={kpi.paid.count ? act(kpi.paid.count) : "Оплат пока нет"}
      />
    </div>
  );
}
