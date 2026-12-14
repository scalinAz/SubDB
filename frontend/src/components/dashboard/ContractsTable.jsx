import { d } from "../../dashboardStyles.js";
import { formatDay } from "../../lib/registry.js";
import { Chip, periodText } from "./ui.jsx";

function Left({ c }) {
  if (c.closed) return <Chip tone="gray">закрыт</Chip>;
  if (c.leftDays == null) return <span style={{ color: "var(--ink-soft)" }}>—</span>;
  if (c.leftDays < 0) return <Chip tone="gray">закончился {-c.leftDays} дн. назад</Chip>;
  if (c.leftDays === 0) return <Chip tone="amber">заканчивается сегодня</Chip>;
  return <Chip tone={c.leftDays <= 30 ? "amber" : "gray"}>ещё {c.leftDays} дн.</Chip>;
}

function conditions(c) {
  const parts = [];
  if (c.payTerm) parts.push(`оплата ${c.payTerm} дн.`);
  if (c.penaltyText) parts.push(`неустойка ${c.penaltyText}`);
  if (c.penaltyMaxText) parts.push(`макс. ${c.penaltyMaxText}`);
  if (c.noticeDays) parts.push(`уведомление о расторжении ${c.noticeDays} дн.`);
  return parts.join(" · ");
}

export default function ContractsTable({ contracts }) {
  if (contracts.length === 0) {
    return <div style={{ ...d.tableWrap, ...d.empty }}>Ничего не найдено по выбранным условиям</div>;
  }
  return (
    <div style={d.tableWrap}>
      <table style={d.table}>
        <colgroup>
          <col style={{ width: 210 }} />
          <col style={{ width: 215 }} />
          <col />
          <col style={{ width: 150 }} />
          <col style={{ width: 160 }} />
          <col style={{ width: 200 }} />
        </colgroup>
        <thead>
          <tr>
            <th style={d.th}>Поставщик</th>
            <th style={d.th}>Договор / SO</th>
            <th style={d.th}>Описание</th>
            <th style={d.th}>Период работ</th>
            <th style={d.th}>Срок договора</th>
            <th style={d.th}>Осталось</th>
          </tr>
        </thead>
        <tbody>
          {contracts.map((c, i) => (
            <tr key={i}>
              <td style={d.td}>
                <div style={d.name}>{c.supplier}</div>
                {c.project && (
                  <div style={d.chipsRow}>
                    <Chip tone="blue">{c.project}</Chip>
                  </div>
                )}
              </td>
              <td style={d.td}>
                <div style={d.contractNo}>{c.contractNo || "—"}</div>
                <div style={d.caption}>{c.soNo}</div>
              </td>
              <td style={d.td} title={c.description}>
                <div style={{ lineHeight: 1.4 }}>
                  {c.description.length > 110 ? `${c.description.slice(0, 110)}…` : c.description || "—"}
                </div>
                {conditions(c) && <div style={d.caption}>{conditions(c)}</div>}
              </td>
              <td style={{ ...d.td, fontVariantNumeric: "tabular-nums" }}>
                <div>{periodText(c)}</div>
                {[c.endNote, c.status].filter(Boolean).length > 0 && (
                  <div style={d.caption}>{[c.endNote, c.status].filter(Boolean).join(" · ")}</div>
                )}
              </td>
              <td style={d.td} title={c.contractEndText}>
                {c.contractEndDay != null ? formatDay(c.contractEndDay) : c.contractEndText ? (c.contractEndText.length > 42 ? `${c.contractEndText.slice(0, 42)}…` : c.contractEndText) : "—"}
              </td>
              <td style={d.td}>
                <Left c={c} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
