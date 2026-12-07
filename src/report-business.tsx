import { useEffect, useState } from "react";
import { Banknote, CalendarDays, Layers3, TrendingUp } from "lucide-react";
import { api, day, money } from "./api";

type BusinessService = {
  titulo: string;
  etapa: string;
  executado_em: string;
  emitido_em: string | null;
  faturado_centavos: string | null;
};

const percent = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

function monthPeriod(date: string, monthsBefore = 0) {
  const [year, month, elapsed] = date.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1 - monthsBefore, 1));
  const lastDay = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  const prefix = start.toISOString().slice(0, 7);
  return {
    start: `${prefix}-01`,
    end: `${prefix}-${String(Math.min(elapsed, lastDay)).padStart(2, "0")}`,
    elapsed: Math.min(elapsed, lastDay),
    days: lastDay,
  };
}

function inPeriod(date: string | null, period: ReturnType<typeof monthPeriod>) {
  if (!date) return false;
  const calendarDay = date.slice(0, 10);
  return calendarDay >= period.start && calendarDay <= period.end;
}

export function BusinessReport({ currentDate }: { currentDate: string }) {
  const [comparison, setComparison] = useState<"year" | "month">("year");
  const [services, setServices] = useState<BusinessService[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void api<BusinessService[]>("/servicos", { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setServices(data); })
      .catch((failure: Error) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, []);

  const current = monthPeriod(currentDate);
  const previous = monthPeriod(currentDate, comparison === "year" ? 12 : 1);
  const comparableCurrent = monthPeriod(`${currentDate.slice(0, 8)}${String(previous.elapsed).padStart(2, "0")}`);
  let billed = 0n;
  let comparableBilled = 0n;
  let previousBilled = 0n;
  let invoices = 0;
  let previousInvoices = 0;
  const ranks = new Map<string, { title: string; executions: number; billed: bigint; invoices: number }>();
  for (const service of services ?? []) {
    const hasInvoice = service.faturado_centavos != null;
    const billedInCurrent = hasInvoice && inPeriod(service.emitido_em, current);
    const executedInCurrent = service.etapa !== "CANCELADO" && inPeriod(service.executado_em, current);
    const amount = BigInt(service.faturado_centavos ?? "0");
    if (hasInvoice && inPeriod(service.emitido_em, previous)) {
      previousBilled += amount;
      previousInvoices++;
    }
    if (billedInCurrent) {
      billed += amount;
      invoices++;
      if (inPeriod(service.emitido_em, comparableCurrent)) comparableBilled += amount;
    }
    if (!billedInCurrent && !executedInCurrent) continue;

    const title = service.titulo.trim().replace(/\s+/g, " ") || "Serviço sem título";
    const key = title.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
    const rank = ranks.get(key) ?? { title, executions: 0, billed: 0n, invoices: 0 };
    if (executedInCurrent) rank.executions++;
    if (billedInCurrent) {
      rank.billed += amount;
      rank.invoices++;
    }
    ranks.set(key, rank);
  }

  const activity = [...ranks.values()].filter((rank) => rank.executions > 0)
    .sort((a, b) => b.executions - a.executions || a.title.localeCompare(b.title, "pt-BR")).slice(0, 3);
  const revenue = [...ranks.values()].filter((rank) => rank.invoices > 0)
    .sort((a, b) => a.billed === b.billed ? a.title.localeCompare(b.title, "pt-BR") : a.billed > b.billed ? -1 : 1).slice(0, 3);
  const change = previousBilled > 0n ? Number(comparableBilled - previousBilled) / Number(previousBilled) : null;
  const projection = current.elapsed >= 7 && invoices >= 3
    ? (billed * BigInt(current.days) + BigInt(Math.floor(current.elapsed / 2))) / BigInt(current.elapsed)
    : null;

  return (
    <section className="business-report" aria-labelledby="business-report-title">
      <header className="business-report-heading">
        <div>
          <h2 id="business-report-title">Visão do negócio</h2>
          <p className="muted"><CalendarDays size={15} aria-hidden="true" /> {day(current.start)} a {day(current.end)}</p>
        </div>
        <label>
          Comparar com
          <select value={comparison} onChange={(event) => setComparison(event.target.value === "month" ? "month" : "year")}>
            <option value="year">Mesmo mês do ano passado</option>
            <option value="month">Mês anterior</option>
          </select>
        </label>
      </header>
      {error && <p className="alert error" role="alert">Não foi possível carregar a visão do negócio. {error}</p>}
      {!services && !error && <p className="loading" role="status">Carregando faturamento…</p>}
      {services && (
        <>
          <div className="business-report-summary">
            <section className="business-billed" aria-labelledby="business-billed-title">
              <h3 id="business-billed-title"><Banknote size={19} aria-hidden="true" /> Faturado no mês</h3>
              <strong>{money(billed.toString())}</strong>
              <p>{invoices} {invoices === 1 ? "nota vigente" : "notas vigentes"} pela data de emissão</p>
            </section>
            <section className="panel business-comparison" aria-labelledby="business-comparison-title">
              <h3 id="business-comparison-title">Comparação no mesmo intervalo</h3>
              <dl>
                <div><dt>{day(comparableCurrent.start)} a {day(comparableCurrent.end)}</dt><dd>{money(comparableBilled.toString())}</dd></div>
                <div><dt>{day(previous.start)} a {day(previous.end)}</dt><dd>{money(previousBilled.toString())}</dd></div>
              </dl>
              <p className="business-variation" data-trend={change === null ? undefined : change > 0 ? "up" : change < 0 ? "down" : "flat"}>
                {change === null
                  ? previousInvoices ? "Base anterior de R$ 0,00. Variação percentual indisponível." : "Sem notas no período de comparação."
                  : change === 0 ? "Mesmo faturamento no intervalo comparado."
                    : `${percent.format(change)} no faturamento`}
              </p>
            </section>
            <section className="panel business-projection" aria-labelledby="business-projection-title">
              <h3 id="business-projection-title"><TrendingUp size={18} aria-hidden="true" /> Projeção de fechamento</h3>
              {projection === null ? (
                <p>Disponível a partir do 7º dia do mês, com pelo menos 3 notas emitidas.</p>
              ) : (
                <>
                  <strong>{money(projection.toString())}</strong>
                  <p>Estimativa se o ritmo diário de emissão se mantiver até o fim do mês.</p>
                </>
              )}
            </section>
          </div>
          <div className="business-rankings">
            <section className="panel business-ranking" aria-labelledby="business-activity-title">
              <h3 id="business-activity-title"><Layers3 size={18} aria-hidden="true" /> Serviços mais executados</h3>
              {activity.length > 0 ? (
                <ol>{activity.map((rank) => <li key={rank.title}><span>{rank.title}</span><strong>{rank.executions} {rank.executions === 1 ? "execução" : "execuções"}</strong></li>)}</ol>
              ) : <p className="muted">Nenhum serviço executado neste mês.</p>}
            </section>
            <section className="panel business-ranking" aria-labelledby="business-revenue-title">
              <h3 id="business-revenue-title"><Banknote size={18} aria-hidden="true" /> Serviços que mais faturam</h3>
              {revenue.length > 0 ? (
                <ol>{revenue.map((rank) => <li key={rank.title}><span>{rank.title}</span><strong>{money(rank.billed.toString())}</strong></li>)}</ol>
              ) : <p className="muted">Nenhuma nota emitida neste mês.</p>}
            </section>
          </div>
          <p className="business-report-note muted">Os rankings agrupam serviços pelo título. Para calcular lucro ou prejuízo, é preciso registrar os custos de cada serviço.</p>
        </>
      )}
    </section>
  );
}
