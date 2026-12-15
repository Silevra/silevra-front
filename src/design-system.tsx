import { useEffect, useState, type ReactNode } from "react";
import {
  CheckCircle2,
  Clock,
  Sun,
  Moon,
  CircleSlash,
  AlertCircle,
} from "lucide-react";

const statuses: Record<
  string,
  { label: string; tone: string; icon: typeof Clock }
> = {
  PENDENTE: { label: "Em conferência", tone: "review", icon: Clock },
  LIBERADO: { label: "Pronto p/ faturar", tone: "ready", icon: CheckCircle2 },
  FATURADO: { label: "Faturado", tone: "billed", icon: CheckCircle2 },
  CANCELADO: { label: "Cancelado", tone: "neutral", icon: CircleSlash },
  AGUARDANDO_ACEITE: { label: "Aguardando aceite", tone: "approval", icon: Clock },
  APROVADO: { label: "Aprovado", tone: "approval", icon: CheckCircle2 },
  CORRECAO: {
    label: "Correção solicitada",
    tone: "approval",
    icon: AlertCircle,
  },
};
export function StatusBadge({ value }: { value: string }) {
  const status = statuses[value] ?? {
    label: value,
    tone: "neutral",
    icon: Clock,
  };
  const Icon = status.icon;
  return (
    <span className={`sv-badge sv-badge-${status.tone}`}>
      <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
      {status.label}
    </span>
  );
}
export function KpiCard({
  label,
  value,
  note,
  action,
  icon,
  accent = false,
  tone = "brand",
  count,
  selected,
  onClick,
}: {
  label: string;
  value: string;
  note: string;
  action?: string;
  icon: ReactNode;
  accent?: boolean;
  tone?: "brand" | "info" | "success" | "warning" | "review" | "approval" | "ready" | "billed";
  count?: number;
  selected?: boolean;
  onClick?: () => void;
}) {
  const color = accent ? "brand" : tone;
  const Element = onClick ? "button" : "div";
  return (
    <Element
      type={onClick ? "button" : undefined}
      className="sv-kpi"
      data-tone={color}
      aria-pressed={onClick ? !!selected : undefined}
      onClick={onClick}
    >
      <span className="sv-kpi-top">
        <span className="sv-kpi-label">
          <span className={`sv-kpi-dot tone-${color}`} />
          {label}
        </span>
        {icon}
      </span>
      <span className="sv-kpi-value">
        {value.startsWith("R$") ? (
          <>
            <small>R$</small>
            {value.slice(2).trim()}
          </>
        ) : (
          value
        )}
      </span>
      <span className="sv-kpi-foot">
        {count !== undefined
          ? `${count} ${count === 1 ? "serviço" : "serviços"} · `
          : ""}
        {note}
      </span>
      {action && <span className="sv-kpi-action">{action} <span aria-hidden="true">→</span></span>}
    </Element>
  );
}
export function readTheme() {
  try {
    return localStorage.getItem("silevra-theme") === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}
export function ThemeToggle() {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("silevra-theme", theme);
    } catch {
      /* Theme also works in memory. */
    }
  }, [theme]);
  return (
    <button
      type="button"
      className="sv-iconbtn"
      aria-label={theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro"}
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
    >
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
