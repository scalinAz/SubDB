import { Fragment, useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import { d } from "../../dashboardStyles.js";
import { formatDay } from "../../lib/registry.js";
import { Chip, ActStatus, CopyButton, money, actsWord, periodText, CURRENCY } from "./ui.jsx";

function penaltyCaption(s) {
  if (!s.penaltyInfo) return "";
  if (s.penaltyInfo.includes("%")) return `неустойка ${s.penaltyInfo}`;
  return `неустойка ${s.penaltyInfo.replace("не предусмотрено", "не предусмотрена")}`;
}

function ActsTable({ acts }) {
  return (
    <table style={d.subTable}>
      <thead>
        <tr>
          <th style={d.subTh}>№ акта</th>
          <th style={d.subTh}>Принят</th>
          <th style={{ ...d.subTh, textAlign: "right" }}>Сумма с НДС</th>
          <th style={d.subTh}>Срок</th>
          <th style={d.subTh}>Оплатить до</th>
          <th style={d.subTh}>Статус</th>
          <th style={{ ...d.subTh, textAlign: "right" }}>Неустойка (расч.)</th>
        </tr>
      </thead>
      <tbody>
        {acts.map((a, i) => (
          <tr key={i}>
            <td style={d.subTd}>{a.actNo || "—"}</td>
            <td style={d.subTd}>{formatDay(a.acceptDay)}</td>
            <td style={{ ...d.subTd, textAlign: "right" }}>{money(a.amount, { exact: true })}</td>
            <td style={d.subTd}>{a.termDays != null ? `${a.termDays} дн.` : a.termText || "—"}</td>
            <td style={d.subTd}>{formatDay(a.dueDay)}</td>
            <td style={d.subTd}>
              <ActStatus act={a} />
            </td>
            <td style={{ ...d.subTd, textAlign: "right" }}>
              {a.status !== "overdue"
                ? "—"
                : a.hasTerms
                ? `${money(a.penalty)} ${CURRENCY}${a.capped ? " (потолок)" : ""}`
                : <span style={{ color: "var(--ink-soft)" }}>не предусмотрена</span>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Details({ s }) {
  return (
    <div style={d.detail}>
      <ActsTable acts={s.acts} />
      <div style={d.detailGrid}>
        <div>
          <div style={d.detailLabel}>Договоры</div>
          {s.contracts.length === 0 && <div style={d.caption}>Нет данных на листе PA status</div>}
          {s.contracts.map((c, i) => (
            <div key={i} style={d.contractItem}>
              <span style={d.contractNo}>{c.contractNo || "без номера"}</span>
              {c.soNo && <span style={{ color: "var(--ink-soft)" }}> · {c.soNo}</span>}
              <div style={{ color: "var(--ink-soft)" }}>
                Период работ: {periodText(c)}
                {[c.endNote, c.status].filter(Boolean).map((x) => ` · ${x}`).join("")}
              </div>
              {c.description && <div title={c.description}>{c.description.length > 150 ? `${c.description.slice(0, 150)}…` : c.description}</div>}
            </div>
          ))}
        </div>
        <div>
          <div style={d.detailLabel}>Контакты для связи</div>
          {s.emails.length === 0 && <div style={d.caption}>Нет контактов на листе «контакты»</div>}
          {s.emails.map((e) => (
            <div key={e} style={d.emailRow}>
              <CopyButton value={e} />
              <span style={{ wordBreak: "break-all" }}>{e}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function PaymentsTable({ suppliers }) {
  const [open, setOpen] = useState(() => new Set());
  const toggle = (key) =>
    setOpen((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  if (suppliers.length === 0) {
    return <div style={{ ...d.tableWrap, ...d.empty }}>Ничего не найдено по выбранным условиям</div>;
  }

  return (
    <div style={d.tableWrap}>
      <table style={d.table}>
        <colgroup>
          <col />
          <col style={{ width: 150 }} />
          <col style={{ width: 150 }} />
          <col style={{ width: 135 }} />
          <col style={{ width: 250 }} />
          <col style={{ width: 130 }} />
          <col style={{ width: 36 }} />
        </colgroup>
        <thead>
          <tr>
            <th style={d.th}>Поставщик</th>
            <th style={{ ...d.th, ...d.thRight }}>К оплате</th>
            <th style={d.th}>Просрочка</th>
            <th style={d.th}>Следующий платёж</th>
            <th style={d.th}>Условия оплаты</th>
            <th style={{ ...d.th, ...d.thRight }}>Неустойка (расч.)</th>
            <th style={d.th} />
          </tr>
        </thead>
        <tbody>
          {suppliers.map((s) => {
            const isOpen = open.has(s.key);
            return (
              <Fragment key={s.key}>
                <tr
                  className="d-row"
                  tabIndex={0}
                  onClick={() => toggle(s.key)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), toggle(s.key))}
                  aria-expanded={isOpen}
                >
                  <td style={d.td}>
                    <div style={d.name}>{s.name}</div>
                    {(s.projects.length > 0 || s.notes.length > 0) && (
                      <div style={d.chipsRow}>
                        {s.projects.map((p) => (
                          <Chip key={p} tone="blue">{p}</Chip>
                        ))}
                        {s.notes.map((n) => (
                          <Chip key={n} tone="amber" title="Пометка из реестра">{n}</Chip>
                        ))}
                      </div>
                    )}
                  </td>
                  <td style={{ ...d.td, ...d.tdRight }}>
                    {s.unpaidCount > 0 ? (
                      <>
                        <div style={d.main}>{money(s.unpaidSum)} {CURRENCY}</div>
                        <div style={d.caption}>{s.unpaidCount} {actsWord(s.unpaidCount)}</div>
                      </>
                    ) : (
                      <div style={{ ...d.caption, color: "var(--green)", marginTop: 0 }}>всё оплачено</div>
                    )}
                  </td>
                  <td style={d.td}>
                    {s.overdueCount > 0 ? (
                      <>
                        <Chip tone="red">{s.maxOverdue} дн.</Chip>
                        <div style={d.caption}>{s.overdueCount} из {s.unpaidCount} {actsWord(s.unpaidCount)}</div>
                      </>
                    ) : (
                      <span style={{ color: "var(--ink-soft)" }}>—</span>
                    )}
                  </td>
                  <td style={d.td}>
                    {s.nextDue != null ? (
                      <>
                        <div style={d.main}>{formatDay(s.nextDue)}</div>
                        <div style={d.caption}>{s.nextDueDays === 0 ? "сегодня" : `через ${s.nextDueDays} дн.`}</div>
                      </>
                    ) : s.nodateCount > 0 ? (
                      <Chip tone="gray" style={{ outline: "1px dashed #B8C0CA" }}>нет срока</Chip>
                    ) : (
                      <span style={{ color: "var(--ink-soft)" }}>—</span>
                    )}
                  </td>
                  <td style={d.td}>
                    <div style={{ fontWeight: 500 }}>{s.term || "—"}</div>
                    {penaltyCaption(s) && <div style={d.caption}>{penaltyCaption(s)}</div>}
                  </td>
                  <td style={{ ...d.td, ...d.tdRight }}>
                    {s.penaltySum > 0 ? (
                      <span style={{ fontWeight: 600, color: "#854F0B" }}>{money(s.penaltySum)} {CURRENCY}</span>
                    ) : (
                      <span style={{ color: "var(--ink-soft)" }}>—</span>
                    )}
                  </td>
                  <td style={{ ...d.td, paddingLeft: 4, paddingRight: 8, color: "var(--ink-soft)" }}>
                    {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </td>
                </tr>
                {isOpen && (
                  <tr>
                    <td colSpan={7} style={{ padding: 0 }}>
                      <Details s={s} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
