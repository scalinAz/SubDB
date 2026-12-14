import { useEffect, useMemo, useRef, useState } from "react";
import { Upload, RefreshCw, Loader2, Search, AlertCircle } from "lucide-react";
import { styles } from "../styles.js";
import { d } from "../dashboardStyles.js";
import { parseRegistry, todayDay, formatDay } from "../lib/registry.js";
import { computeStats } from "../lib/registryStats.js";
import { loadRegistry, saveRegistry } from "../lib/storage.js";
import KpiRow from "./dashboard/KpiRow.jsx";
import AlertsPanel from "./dashboard/AlertsPanel.jsx";
import PaymentsTable from "./dashboard/PaymentsTable.jsx";
import ContractsTable from "./dashboard/ContractsTable.jsx";

const FILTERS = [
  ["unpaid", "К оплате"],
  ["overdue", "Просрочено"],
  ["soon", "Ближайшие 7 дней"],
  ["paid", "Оплачено"],
  ["all", "Все"],
];

const MATCHERS = {
  unpaid: (s) => s.unpaidCount > 0,
  overdue: (s) => s.overdueCount > 0,
  soon: (s) => s.soonCount > 0,
  paid: (s) => s.paidCount > 0,
  all: () => true,
};

export default function DashboardScreen() {
  const [data, setData] = useState(null); // { fileName, payments, contracts, contacts }
  const [loading, setLoading] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState("");
  const [today, setToday] = useState(() => todayDay());
  const [tab, setTab] = useState("payments");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("unpaid");
  const [project, setProject] = useState("all");
  const [showClosed, setShowClosed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    loadRegistry().then((saved) => {
      if (saved) setData(saved);
      setLoading(false);
    });
  }, []);

  // Если вкладка пролежала открытой до следующего дня, пересчитываем на новую дату
  useEffect(() => {
    const refresh = () => setToday(todayDay());
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  const handleFile = async (file) => {
    if (!file) return;
    setParsing(true);
    setError("");
    try {
      const parsed = parseRegistry(await file.arrayBuffer());
      const next = { fileName: file.name, ...parsed };
      setData(next);
      setToday(todayDay());
      await saveRegistry(next);
    } catch (e) {
      setError(e.message || "Не удалось прочитать файл");
    } finally {
      setParsing(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const stats = useMemo(() => (data ? computeStats(data, today) : null), [data, today]);
  const q = query.trim().toLowerCase();

  const { suppliers, counts, contracts } = useMemo(() => {
    if (!stats) return { suppliers: [], counts: {}, contracts: [] };
    const base = stats.suppliers.filter(
      (s) =>
        (project === "all" || s.projects.includes(project)) &&
        (!q ||
          s.name.toLowerCase().includes(q) ||
          s.acts.some((a) => a.actNo.toLowerCase().includes(q)) ||
          s.contracts.some((c) => `${c.contractNo} ${c.soNo}`.toLowerCase().includes(q)))
    );
    const counts = Object.fromEntries(FILTERS.map(([k]) => [k, base.filter(MATCHERS[k]).length]));
    const list = stats.contracts
      .filter(
        (c) =>
          (showClosed || !c.closed) &&
          (project === "all" || c.project === project) &&
          (!q || `${c.supplier} ${c.contractNo} ${c.soNo} ${c.description}`.toLowerCase().includes(q))
      )
      .sort((a, b) => {
        if (a.closed !== b.closed) return a.closed ? 1 : -1;
        return (a.endDay ?? Infinity) - (b.endDay ?? Infinity);
      });
    return { suppliers: base.filter(MATCHERS[filter]), counts, contracts: list };
  }, [stats, q, project, filter, showClosed]);

  if (loading) {
    return (
      <div style={styles.centerPage}>
        <Loader2 size={22} className="spin" style={{ color: "var(--blue)" }} />
      </div>
    );
  }

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".xlsx,.xls"
      style={{ display: "none" }}
      onChange={(e) => {
        handleFile(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  return (
    <>
      <header style={styles.header}>
        <div style={styles.brand}>
          <div>
            <div style={styles.brandTitle}>Обзор платежей и договоров</div>
            <div style={d.headerSub}>
              {data ? `${data.fileName} · данные на ${formatDay(today)}` : "Реестр Post-Award"}
            </div>
          </div>
        </div>
        {data && (
          <button style={styles.ghostBtn} onClick={() => fileInputRef.current?.click()} disabled={parsing}>
            {parsing ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
            Обновить реестр
          </button>
        )}
        {fileInput}
      </header>

      {error && (
        <div style={d.errorBox}>
          <AlertCircle size={15} />
          {error}
        </div>
      )}

      {!stats ? (
        <div
          style={{ ...styles.uploadZone, ...(isDragging ? styles.uploadZoneActive : {}) }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          {parsing ? (
            <>
              <Loader2 size={24} className="spin" style={{ color: "var(--blue)" }} />
              <div style={styles.uploadTitle}>Разбираю реестр…</div>
            </>
          ) : (
            <>
              <Upload size={26} strokeWidth={1.4} style={{ color: "var(--ink-soft)" }} />
              <div style={styles.uploadTitle}>Загрузите реестр Post-Award (.xlsx)</div>
              <div style={styles.uploadSub}>
                Нужны листы Payment register, PA status и «контакты». Файл разбирается прямо в браузере и никуда не
                отправляется. Перетащите его сюда или нажмите, чтобы выбрать.
              </div>
            </>
          )}
        </div>
      ) : (
        <>
          <KpiRow kpi={stats.kpi} />
          <AlertsPanel alerts={stats.alerts} />

          <div style={d.tabsRow}>
            <div style={d.tabs}>
              <button style={d.tab(tab === "payments")} onClick={() => setTab("payments")}>
                Платежи по поставщикам<span style={d.tabCount}>{counts[filter] ?? 0}</span>
              </button>
              <button style={d.tab(tab === "contracts")} onClick={() => setTab("contracts")}>
                Договоры<span style={d.tabCount}>{contracts.length}</span>
              </button>
            </div>
            <div style={d.toolbar}>
              {stats.projects.length > 1 && (
                <select style={d.select} value={project} onChange={(e) => setProject(e.target.value)}>
                  <option value="all">Все проекты</option>
                  {stats.projects.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              )}
              <div style={styles.searchBox}>
                <Search size={13} style={{ color: "var(--ink-soft)" }} />
                <input
                  style={{ ...styles.searchInput, width: 220 }}
                  placeholder="Поставщик, № акта, № договора…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>
          </div>

          {tab === "payments" ? (
            <>
              <div style={d.filterRow}>
                {FILTERS.map(([key, label]) => (
                  <button
                    key={key}
                    style={{ ...styles.filterChip, ...(filter === key ? styles.filterChipActive : {}) }}
                    onClick={() => setFilter(key)}
                  >
                    {label} · {counts[key] ?? 0}
                  </button>
                ))}
              </div>
              <PaymentsTable suppliers={suppliers} />
            </>
          ) : (
            <>
              <div style={d.filterRow}>
                <label style={d.checkLabel}>
                  <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
                  Показывать закрытые договоры
                </label>
              </div>
              <ContractsTable contracts={contracts} />
            </>
          )}
        </>
      )}
    </>
  );
}
