import { useEffect, useState } from "react";
import {
  CalendarDays,
  CircleCheck,
  Clock3,
  ListTodo,
  MessageSquareText,
} from "lucide-react";
import { api, day, today } from "./api";
import { BusinessReport } from "./report-business";

type ReportService = {
  etapa: "PENDENTE" | "LIBERADO" | "FATURADO" | "CANCELADO";
  executado_em: string;
  liberada_em: string | null;
  exige_aceite: boolean;
  decisao: "APROVADO" | "CORRECAO" | null;
  bloqueio_pendencia: boolean;
};
const reportingDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const monthLabel = new Intl.DateTimeFormat("pt-BR", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function OperationsReport() {
  const [currentDate] = useState(today);
  const monthToDate = {
    de: `${currentDate.slice(0, 7)}-01`,
    ate: currentDate,
  };
  const [range, setRange] = useState(monthToDate);
  const [query, setQuery] = useState(range);
  const [rows, setRows] = useState<ReportService[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setRows(undefined);
    void api<ReportService[]>(`/servicos?${new URLSearchParams(query)}`, {
      signal: controller.signal,
    })
      .then((data) => { if (!controller.signal.aborted) setRows(data); })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [query]);

  const periods = new Map<
    string,
    { volume: number; released: number; totalDays: number }
  >();
  const blocked = { aceite: 0, ajustes: 0, pendencias: 0 };
  let blockedServices = 0;
  let totalDays = 0;
  let released = 0;
  for (const service of rows ?? []) {
    if (service.etapa === "CANCELADO") continue;
    const month = service.executado_em.slice(0, 7);
    const period = periods.get(month) ?? {
      volume: 0,
      released: 0,
      totalDays: 0,
    };
    period.volume++;
    if (service.liberada_em) {
      const days =
        (Date.parse(reportingDate.format(new Date(service.liberada_em))) -
          Date.parse(service.executado_em)) /
        86_400_000;
      if (Number.isFinite(days)) {
        period.released++;
        period.totalDays += days;
        released++;
        totalDays += days;
      }
    }
    if (service.etapa === "PENDENTE") {
      const waiting = service.exige_aceite && !service.decisao;
      const changes = service.exige_aceite && service.decisao === "CORRECAO";
      if (waiting) blocked.aceite++;
      if (changes) blocked.ajustes++;
      if (service.bloqueio_pendencia) blocked.pendencias++;
      if (waiting || changes || service.bloqueio_pendencia) blockedServices++;
    }
    periods.set(month, period);
  }
  const monthlyPeriods = [...periods].sort(([a], [b]) => a.localeCompare(b));
  const totalServices = monthlyPeriods.reduce((total, [, period]) => total + period.volume, 0);
  const averageDays = released ? Math.round(totalDays / released) : null;
  const blockers = [
    { label: "Aguardando aceite", count: blocked.aceite, Icon: Clock3 },
    { label: "Ajustes do cliente", count: blocked.ajustes, Icon: MessageSquareText },
    { label: "Pendências obrigatórias", count: blocked.pendencias, Icon: ListTodo },
  ].sort((a, b) => b.count - a.count);
  return (
    <>
      <div className="page-heading report-heading">
        <div>
          <h1>
            Relatórios<span className="title-dot">.</span>
          </h1>
          <p>
            Acompanhe o faturamento e o andamento da operação.
          </p>
        </div>
      </div>
      <BusinessReport currentDate={currentDate} />
      <form
        className="panel report-filters"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery({ ...range });
        }}
      >
        <div className="report-filter-heading">
          <h2><CalendarDays size={18} aria-hidden="true" /> Período de execução</h2>
          <p className="muted"><strong>{day(query.de)} a {day(query.ate)}</strong></p>
        </div>
        <label>
          Execução a partir de{" "}
          <input
            type="date"
            required
            max={range.ate || undefined}
            value={range.de}
            onChange={(event) => setRange({ ...range, de: event.target.value })}
          />
        </label>
        <label>
          Execução até{" "}
          <input
            type="date"
            required
            min={range.de || undefined}
            value={range.ate}
            onChange={(event) =>
              setRange({ ...range, ate: event.target.value })
            }
          />
        </label>
        <button type="submit" className="primary">Aplicar período</button>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setRange(monthToDate);
            setQuery(monthToDate);
          }}
        >
          Mês atual
        </button>
      </form>
      {error && (
        <p role="alert" className="alert error">
          {error}
        </p>
      )}
      {!rows && !error && (
        <p role="status" className="loading">
          Carregando relatório…
        </p>
      )}
      {rows && !periods.size && (
        <section className="panel">
          <h2>Nenhum serviço ativo no período selecionado.</h2>
          <p className="muted">Ajuste as datas ou selecione Mês atual.</p>
        </section>
      )}
      {rows && periods.size > 0 && (
        <>
          <div className="report-overview">
            <section className="report-release" aria-labelledby="report-release-title">
              <h2 id="report-release-title"><CircleCheck size={19} aria-hidden="true" /> Liberação para faturar</h2>
              <p className="report-release-count"><strong>{released}</strong> de {totalServices}</p>
              <p className="report-caption">Serviços executados com liberação vigente</p>
              <dl className="report-release-details">
                <div><dt>Sem liberação vigente</dt><dd>{totalServices - released}</dd></div>
                <div>
                  <dt>Tempo médio até liberar</dt>
                  <dd>{averageDays === null ? "Sem liberações" : `${averageDays} ${averageDays === 1 ? "dia" : "dias"}`}</dd>
                </div>
              </dl>
            </section>
            <section className="panel report-blockers" aria-labelledby="report-blockers-title">
              <h2 id="report-blockers-title">Bloqueios atuais</h2>
              <p className="muted">{blockedServices === 0 ? "Nenhum bloqueio identificado no período." : `${blockedServices} ${blockedServices === 1 ? "serviço bloqueado" : "serviços bloqueados"} no período.`}</p>
              <dl>
                {blockers.map(({ label, count, Icon }) => (
                  <div key={label}>
                    <dt><Icon size={17} aria-hidden="true" /> {label}</dt>
                    <dd>{count}</dd>
                  </div>
                ))}
              </dl>
              {blockedServices < blocked.aceite + blocked.ajustes + blocked.pendencias && (
                <small className="muted">Um serviço pode ter mais de um bloqueio.</small>
              )}
            </section>
          </div>
          <section className="panel report-periods" aria-labelledby="report-periods-title">
            <h2 id="report-periods-title">Histórico por mês de execução</h2>
            <ol className="report-months">
              {monthlyPeriods.map(([month, period]) => {
                const average = period.released ? Math.round(period.totalDays / period.released) : null;
                return (
                  <li key={month}>
                    <h3>{monthLabel.format(new Date(`${month}-01T00:00:00Z`))}</h3>
                    <dl>
                      <div><dt>Executados</dt><dd>{period.volume}</dd></div>
                      <div><dt>Com liberação</dt><dd>{period.released}</dd></div>
                      <div><dt>Média até liberar</dt><dd>{average === null ? "—" : `${average} ${average === 1 ? "dia" : "dias"}`}</dd></div>
                    </dl>
                  </li>
                );
              })}
            </ol>
          </section>
        </>
      )}
    </>
  );
}
