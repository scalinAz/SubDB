import { d } from "../../dashboardStyles.js";
import { money, CURRENCY } from "./ui.jsx";

const TONE = { danger: "red", warn: "amber", info: "blue" };

export default function AlertsPanel({ alerts }) {
  if (!alerts.length) return null;
  return (
    <div style={d.alertsBox}>
      <div style={d.alertsTitle}>На что обратить внимание</div>
      {alerts.map((a, i) => (
        <div key={i} style={d.alertRow(TONE[a.level] || "gray")}>
          <div style={{ minWidth: 0 }}>
            <div style={d.alertTitle}>{a.title}</div>
            <div style={d.alertDetail}>{a.detail}</div>
          </div>
          <div style={d.alertSum}>
            {money(a.sum)} {CURRENCY}
          </div>
        </div>
      ))}
    </div>
  );
}
