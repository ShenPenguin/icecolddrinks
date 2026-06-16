import { useState, useEffect } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from "recharts";

const KEY = "hustle-rev-v1";
const THEME_KEY = "hustle-rev-theme-v1";

const storage = {
  async get(key) {
    if (window.storage?.get) return window.storage.get(key);
    const value = window.localStorage.getItem(key);
    return value ? { value } : null;
  },
  async set(key, value) {
    if (window.storage?.set) return window.storage.set(key, value);
    window.localStorage.setItem(key, value);
  },
};
const TEAL  = "#1D9E75";
const AMBER = "#BA7517";
const BLUE  = "#378ADD";

const srOnly = {
  position: "absolute", width: 1, height: 1, padding: 0,
  margin: -1, overflow: "hidden", clip: "rect(0,0,0,0)",
  whiteSpace: "nowrap", border: 0,
};

const fmtDate = (d) =>
  new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });

const fmtUSD = (n) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function StatCard({ label, value, sub, color }) {
  return (
    <div style={{
      background: "var(--color-background-secondary)",
      borderRadius: "var(--border-radius-md)",
      padding: "1rem",
      flex: "1 1 120px",
      minWidth: 0,
    }}>
      <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.08em" }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 500, color: color || "var(--color-text-primary)", lineHeight: 1.2, fontFamily: "var(--font-mono)" }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: "var(--color-background-primary)",
      border: "0.5px solid var(--color-border-secondary)",
      borderRadius: "var(--border-radius-md)",
      padding: "10px 14px",
      fontSize: 13,
    }}>
      <div style={{ color: "var(--color-text-secondary)", marginBottom: 6, fontSize: 12 }}>{label}</div>
      {payload.map(p => (
        <div key={p.name} style={{ color: p.color, marginBottom: 2, fontFamily: "var(--font-mono)" }}>
          {p.name}:{" "}
          {p.name === "Revenue" ? `$${p.value.toFixed(2)}`
           : p.name === "$/hr"  ? `$${p.value.toFixed(2)}/hr`
           : `${p.value}h`}
        </div>
      ))}
    </div>
  );
}

export default function RevenueTracker() {
  const [entries, setEntries] = useState([]);
  const [form, setForm]       = useState({ date: new Date().toISOString().split("T")[0], revenue: "", hours: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");
  const [view, setView]       = useState("chart");
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  const [themeMode, setThemeMode] = useState(null); // null = follow system until user chooses

  const isDark = themeMode ? themeMode === "dark" : systemDark;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e) => setSystemDark(e.matches);
    mq.addEventListener("change", handler);
    (async () => {
      try {
        const [savedEntries, savedTheme] = await Promise.all([
          storage.get(KEY),
          storage.get(THEME_KEY),
        ]);
        if (savedEntries) setEntries(JSON.parse(savedEntries.value));
        if (["light", "dark"].includes(savedTheme?.value)) setThemeMode(savedTheme.value);
      } catch {}
      setLoading(false);
    })();
    return () => mq.removeEventListener("change", handler);
  }, []);

  const persist = async (data) => {
    await storage.set(KEY, JSON.stringify(data));
    setEntries(data);
  };

  const toggleTheme = async () => {
    const nextTheme = isDark ? "light" : "dark";
    setThemeMode(nextTheme);
    try {
      await storage.set(THEME_KEY, nextTheme);
    } catch {}
  };

  const handleAdd = async () => {
    const rev = parseFloat(form.revenue);
    const hrs = parseFloat(form.hours);
    if (!form.date || isNaN(rev) || rev < 0 || isNaN(hrs) || hrs <= 0) {
      setError("Enter a valid date, revenue (≥ $0), and hours (> 0).");
      return;
    }
    setError("");
    const idx = entries.findIndex(e => e.date === form.date);
    const entry = { date: form.date, revenue: rev, hours: hrs };
    const updated = idx >= 0
      ? entries.map((e, i) => (i === idx ? entry : e))
      : [...entries, entry].sort((a, b) => a.date.localeCompare(b.date));
    await persist(updated);
    setForm(f => ({ ...f, revenue: "", hours: "" }));
  };

  const handleDelete = async (date) => {
    await persist(entries.filter(e => e.date !== date));
  };

  const totalRev  = entries.reduce((s, e) => s + e.revenue, 0);
  const totalHrs  = entries.reduce((s, e) => s + e.hours, 0);
  const avgDaily  = entries.length ? totalRev / entries.length : 0;
  const avgPerHr  = totalHrs > 0 ? totalRev / totalHrs : 0;
  const bestDay   = entries.length
    ? entries.reduce((b, e) => (e.revenue > b.revenue ? e : b), entries[0])
    : null;

  const chartData = entries.map(e => ({
    label:   fmtDate(e.date),
    Revenue: +e.revenue.toFixed(2),
    "$/hr":  +(e.revenue / e.hours).toFixed(2),
    Hours:   +e.hours.toFixed(1),
  }));

  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)";
  const axisColor = isDark ? "#6B7280" : "#9CA3AF";

  if (loading) {
    return (
      <div style={{ padding: "2rem", textAlign: "center", color: "var(--color-text-secondary)", fontFamily: "var(--font-sans)" }}>
        Loading your data…
      </div>
    );
  }

  return (
    <div
      className="revenue-tracker-shell"
      data-theme={isDark ? "dark" : "light"}
      style={{
        padding: "1.5rem 1rem",
        fontFamily: "var(--font-sans)",
        background: "var(--color-background-primary)",
        color: "var(--color-text-primary)",
        minHeight: "100vh",
        transition: "background 160ms ease, color 160ms ease",
      }}
    >
      <h2 style={srOnly}>Side hustle revenue tracker</h2>

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem" }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 500, color: "var(--color-text-primary)" }}>Side hustle tracker</div>
          <div style={{ fontSize: 13, color: "var(--color-text-secondary)", marginTop: 2 }}>
            {entries.length} day{entries.length !== 1 ? "s" : ""} logged
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
          {avgPerHr > 0 && (
            <div style={{
              background: "var(--color-background-success)",
              color: "var(--color-text-success)",
              borderRadius: 99,
              padding: "5px 14px",
              fontFamily: "var(--font-mono)",
              fontSize: 13,
              fontWeight: 500,
            }}>
              ${avgPerHr.toFixed(2)}/hr avg
            </div>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
            title={`Switch to ${isDark ? "light" : "dark"} mode`}
            style={{
              background: "var(--color-background-secondary)",
              border: "0.5px solid var(--color-border-secondary)",
              borderRadius: 99,
              color: "var(--color-text-primary)",
              cursor: "pointer",
              fontFamily: "var(--font-sans)",
              fontSize: 13,
              padding: "6px 12px",
            }}
          >
            {isDark ? "☀️ Light" : "🌙 Dark"}
          </button>
        </div>
      </div>

      {/* Stat cards */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: "1.5rem" }}>
        <StatCard label="Total revenue" value={fmtUSD(totalRev)} color={TEAL} />
        <StatCard label="Total hours"   value={`${totalHrs.toFixed(1)}h`} color={BLUE} />
        <StatCard label="Avg / day"     value={fmtUSD(avgDaily)} />
        <StatCard label="Best day"      value={bestDay ? fmtUSD(bestDay.revenue) : "—"} sub={bestDay ? fmtDate(bestDay.date) : undefined} color={AMBER} />
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", borderBottom: "0.5px solid var(--color-border-tertiary)", marginBottom: "1.25rem" }}>
        {[["chart", "Chart"], ["log", "Log"]].map(([id, name]) => (
          <button key={id} onClick={() => setView(id)} style={{
            background: "none", border: "none",
            borderBottom: `2px solid ${view === id ? TEAL : "transparent"}`,
            marginBottom: -1, padding: "8px 18px", cursor: "pointer",
            color: view === id ? TEAL : "var(--color-text-secondary)",
            fontFamily: "var(--font-sans)", fontSize: 13,
            fontWeight: view === id ? 500 : 400,
          }}>{name}</button>
        ))}
      </div>

      {/* Chart view */}
      {view === "chart" && (
        <div style={{ marginBottom: "1.5rem" }}>
          {entries.length < 2 ? (
            <div style={{
              textAlign: "center", color: "var(--color-text-secondary)",
              padding: "3rem 0", fontSize: 14,
              border: "0.5px dashed var(--color-border-secondary)",
              borderRadius: "var(--border-radius-lg)",
            }}>
              Log at least 2 days to see your trend ↓
            </div>
          ) : (
            <>
              {/* Revenue + $/hr */}
              <div style={{ marginBottom: "1.5rem" }}>
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 10, display: "flex", gap: 16 }}>
                  <span style={{ color: TEAL }}>● Revenue</span>
                  <span style={{ color: AMBER }}>-- $/hr rate</span>
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={chartData} margin={{ top: 4, right: 14, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={{ stroke: gridColor }} tickLine={false} />
                    <YAxis yAxisId="rev"  orientation="left"  tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} width={54} />
                    <YAxis yAxisId="rate" orientation="right" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} width={46} />
                    <Tooltip content={<ChartTooltip />} />
                    <Line yAxisId="rev"  type="monotone" dataKey="Revenue" stroke={TEAL}  strokeWidth={2}   dot={{ fill: TEAL,  r: 4, strokeWidth: 0 }} activeDot={{ r: 6 }} />
                    <Line yAxisId="rate" type="monotone" dataKey="$/hr"    stroke={AMBER} strokeWidth={1.5} strokeDasharray="5 4" dot={{ fill: AMBER, r: 3, strokeWidth: 0 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Hours */}
              <div>
                <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 10 }}>
                  <span style={{ color: BLUE }}>● Hours worked</span>
                </div>
                <ResponsiveContainer width="100%" height={140}>
                  <LineChart data={chartData} margin={{ top: 4, right: 14, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={{ stroke: gridColor }} tickLine={false} />
                    <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `${v}h`} width={40} />
                    <Tooltip content={<ChartTooltip />} />
                    <Line type="monotone" dataKey="Hours" stroke={BLUE} strokeWidth={2} dot={{ fill: BLUE, r: 3, strokeWidth: 0 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      )}

      {/* Log view */}
      {view === "log" && (
        <div style={{
          background: "var(--color-background-secondary)",
          borderRadius: "var(--border-radius-lg)",
          border: "0.5px solid var(--color-border-tertiary)",
          marginBottom: "1.5rem",
          overflow: "hidden",
        }}>
          {entries.length === 0 ? (
            <div style={{ color: "var(--color-text-secondary)", textAlign: "center", padding: "3rem 0", fontSize: 14 }}>
              No entries yet — add your first day below ↓
            </div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "0.5px solid var(--color-border-tertiary)" }}>
                  {["Date", "Revenue", "Hours", "$/hr", ""].map((h, i) => (
                    <th key={i} style={{ padding: "10px 14px", textAlign: "left", fontSize: 11, color: "var(--color-text-secondary)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 500 }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...entries].reverse().map((e, i, arr) => (
                  <tr key={e.date} style={{ borderBottom: i < arr.length - 1 ? "0.5px solid var(--color-border-tertiary)" : "none" }}>
                    <td style={{ padding: "10px 14px", color: "var(--color-text-primary)", fontFamily: "var(--font-mono)" }}>{fmtDate(e.date)}</td>
                    <td style={{ padding: "10px 14px", fontFamily: "var(--font-mono)", color: TEAL }}>${e.revenue.toFixed(2)}</td>
                    <td style={{ padding: "10px 14px", fontFamily: "var(--font-mono)", color: BLUE }}>{e.hours.toFixed(1)}h</td>
                    <td style={{ padding: "10px 14px", fontFamily: "var(--font-mono)", color: AMBER }}>${(e.revenue / e.hours).toFixed(2)}</td>
                    <td style={{ padding: "10px 14px", textAlign: "right" }}>
                      <button onClick={() => handleDelete(e.date)} aria-label={`Delete ${fmtDate(e.date)}`} style={{
                        background: "none", border: "0.5px solid var(--color-border-secondary)",
                        borderRadius: "var(--border-radius-md)", color: "var(--color-text-secondary)",
                        cursor: "pointer", padding: "3px 8px", fontSize: 14,
                      }}>×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Add entry */}
      <div style={{
        background: "var(--color-background-secondary)",
        borderRadius: "var(--border-radius-lg)",
        padding: "1rem 1.25rem",
        border: "0.5px solid var(--color-border-tertiary)",
      }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: "var(--color-text-primary)", marginBottom: "1rem" }}>Log a day</div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div style={{ flex: "1 1 130px", minWidth: 0 }}>
            <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 6 }}>Date</label>
            <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} style={{ width: "100%", boxSizing: "border-box" }} />
          </div>
          <div style={{ flex: "1 1 100px", minWidth: 0 }}>
            <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 6 }}>Revenue ($)</label>
            <input type="number" placeholder="0.00" min="0" step="0.01" value={form.revenue}
              onChange={e => setForm(f => ({ ...f, revenue: e.target.value }))}
              onKeyDown={e => e.key === "Enter" && handleAdd()}
              style={{ width: "100%", boxSizing: "border-box" }} />
          </div>
          <div style={{ flex: "1 1 90px", minWidth: 0 }}>
            <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 6 }}>Hours</label>
            <input type="number" placeholder="0.0" min="0.1" step="0.5" value={form.hours}
              onChange={e => setForm(f => ({ ...f, hours: e.target.value }))}
              onKeyDown={e => e.key === "Enter" && handleAdd()}
              style={{ width: "100%", boxSizing: "border-box" }} />
          </div>
          <button onClick={handleAdd} style={{ flex: "0 0 auto", padding: "0 20px", height: 36 }}>
            Add entry
          </button>
        </div>
        {error && <div style={{ color: "var(--color-text-danger)", fontSize: 12, marginTop: 10 }}>{error}</div>}
        <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: "0.75rem" }}>
          Logging the same date replaces that entry.
        </div>
      </div>
    </div>
  );
}
