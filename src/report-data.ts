import { day, money } from "./api";

type InvoicePoint = { data: string; centavos: string; notas: number };
type InvoicePeriod = { de: string; ate: string; centavos: string; notas: number };
export type ExecutionMonth = { data: string; executados: number; liberados: number; dias: number };
export type Stage = "documentacao" | "conferencia" | "aprovacao" | "liberado";

export type ReportData = {
  financeiro: {
    atual: InvoicePeriod;
    equivalente: InvoicePeriod;
    anterior: InvoicePeriod;
    variacao: number | null;
    projecao: string | null;
    fechado: boolean;
    dias: InvoicePoint[];
    tendencia: InvoicePoint[];
  };
  operacao: {
    volume: { data: string; executados: number; faturados: number }[];
    volumeMensal: boolean;
    historico: ExecutionMonth[];
    etapas: Record<Stage, number>;
    bloqueios: { aceite: number; ajustes: number; pendencias: number; servicos: number };
  };
  rankings: {
    execucoes: { id: string; titulo: string; executados: number }[];
    receitas: { id: string; titulo: string; centavos: string }[];
  };
};

export const count = new Intl.NumberFormat("pt-BR");
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });
export const variation = (value: number) => percent.format(value);
const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const shortMonth = new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" });
const longMonth = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const utc = (value: string) => new Date(`${value}T00:00:00Z`);
export const monthName = (value: string) => longMonth.format(utc(value));
const shortDay = (value: string) => shortDate.format(utc(value));
export const range = (start: string, end: string) => start === end ? day(start) : `${day(start)} a ${day(end)}`;

export type PlotPoint = {
  axis: string;
  label: string;
  comparisonLabel?: string;
  value: number;
  second: number | null;
  exact: string;
  secondExact: string | null;
};

const dateAt = (start: string, offset: number) => {
  const date = utc(start);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};

export function financialPoints(data: ReportData["financeiro"], precision: "dia" | "semana"): PlotPoint[] {
  const { atual, equivalente, anterior, dias } = data;
  const hasComparison = anterior.notas > 0;
  const end = hasComparison ? equivalente.ate : atual.ate;
  const elapsed = Number(end.slice(8));
  const interval = precision === "dia" ? 1 : 7;
  const byDate = new Map(dias.map((row) => [row.data, BigInt(row.centavos)]));
  return Array.from({ length: Math.ceil(elapsed / interval) }, (_, index) => {
    const start = index * interval;
    const last = Math.min(start + interval, elapsed) - 1;
    const sum = (period: string) => {
      let total = 0n;
      for (let offset = start; offset <= last; offset++) {
        total += byDate.get(dateAt(period, offset)) ?? 0n;
      }
      return total;
    };
    const value = sum(atual.de);
    const previous = hasComparison ? sum(anterior.de) : null;
    return {
      axis: shortDay(dateAt(atual.de, start)),
      label: range(dateAt(atual.de, start), dateAt(atual.de, last)),
      comparisonLabel: hasComparison ? range(dateAt(anterior.de, start), dateAt(anterior.de, last)) : undefined,
      value: Number(value),
      second: previous === null ? null : Number(previous),
      exact: money(value.toString()),
      secondExact: previous === null ? null : money(previous.toString()),
    };
  });
}

export function operationPoints(data: ReportData["operacao"], start: string, end: string) {
  if (!data.volume.length) return { points: [], unit: "dia" };
  const endTime = Date.parse(end);
  const days = Math.round((endTime - Date.parse(start)) / 86_400_000) + 1;
  const unit = data.volumeMensal ? (days > 730 ? "ano" : "mês") : days > 31 ? "semana" : "dia";
  const buckets = new Map<string, PlotPoint>();
  for (let date = start; date <= end;) {
    let key = date;
    let axis = shortDay(date);
    const next = utc(date);
    if (unit === "mês" || unit === "ano") {
      key = unit === "ano" ? `${date.slice(0, 4)}-01-01` : `${date.slice(0, 7)}-01`;
      next.setUTCDate(1);
      if (unit === "ano") next.setUTCMonth(12);
      else next.setUTCMonth(next.getUTCMonth() + 1);
      axis = unit === "ano" ? key.slice(0, 4) : shortMonth.format(utc(key));
    } else {
      next.setUTCDate(next.getUTCDate() + (unit === "semana" ? 7 : 1));
    }
    const last = new Date(Math.min(endTime, next.getTime() - 86_400_000)).toISOString().slice(0, 10);
    buckets.set(key, { axis, label: range(date, last), value: 0, second: 0, exact: "0", secondExact: "0" });
    if (next.getTime() > endTime) break;
    date = next.toISOString().slice(0, 10);
  }
  for (const row of data.volume) {
    const key = unit === "ano" ? `${row.data.slice(0, 4)}-01-01`
      : unit === "semana" ? dateAt(start, Math.floor((Date.parse(row.data) - Date.parse(start)) / 604_800_000) * 7)
        : row.data;
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.value += row.executados;
    bucket.second = (bucket.second ?? 0) + row.faturados;
  }
  const points = [...buckets.values()].map((point) => ({
    ...point, exact: count.format(point.value), secondExact: count.format(point.second ?? 0),
  }));
  return { points, unit };
}
