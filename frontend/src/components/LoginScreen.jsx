import { useState } from "react";
import { Loader2, Lock } from "lucide-react";
import { styles } from "../styles.js";
import { login } from "../lib/auth.js";

export default function LoginScreen({ onSuccess }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    try {
      await login(password);
      onSuccess();
    } catch (err) {
      setError(err.message || "Не удалось войти");
      setBusy(false);
    }
  };

  return (
    <div style={styles.loginPage}>
      <form style={styles.loginCard} onSubmit={submit}>
        <div style={styles.loginIcon}>
          <Lock size={18} />
        </div>
        <div style={styles.loginTitle}>Subcontractor Platform</div>
        <div style={styles.loginSub}>Внутренний сервис компании. Введите пароль для входа.</div>

        <input
          style={styles.loginInput}
          type="password"
          placeholder="Пароль"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
          autoComplete="current-password"
        />

        {error && <div style={styles.loginError}>{error}</div>}

        <button
          type="submit"
          style={{
            ...styles.primaryBtn,
            width: "100%",
            justifyContent: "center",
            opacity: password && !busy ? 1 : 0.6,
          }}
          disabled={!password || busy}
        >
          {busy && <Loader2 size={14} className="spin" />}
          {busy ? "Входим…" : "Войти"}
        </button>

        {busy && (
          <div style={styles.loginHint}>
            Если сервис давно не использовали, первый вход может занять до минуты:
            сервер просыпается.
          </div>
        )}
      </form>
    </div>
  );
}
