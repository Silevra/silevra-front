import { useEffect, useMemo, useState } from "react";
import { CalendarDays, RefreshCw } from "lucide-react";
import { api, today } from "./api";
import { ActivityReport, BusinessReport, Distribution, FinancialReport } from "./report-business";
import { OperationalDetails, ReportRankings } from "./report-details";
import { operationPoints, range, type ReportData } from "./report-data";
import "./styles/reports.css";

type LoadState = { url: string; data?: ReportData; error?: string };

function ReportSkeleton({ loading }: { loading: boolean }) {
  return (
    <div className="rp-placeholder" data-loading={loading}>
      {loading && <p className="rp-loading-line" role="status">Carregando relatório…</p>}
      <div className="rp-skeleton-kpis" aria-hidden="true"><span /><span /><span /></div>
      <div className="rp-evolution" aria-hidden="true"><span /><span /></div>
    </div>
  );
}

export function OperationsReport() {
  const [currentDate] = useState(today);
  const currentMonth = currentDate.slice(0, 7);
  const monthToDate = { de: `${currentMonth}-01`, ate: currentDate };
  const [draft, setDraft] = useState(monthToDate);
  const [applied, setApplied] = useState(monthToDate);
  const [financialMonth, setFinancialMonth] = useState(currentMonth);
  const [comparison, setComparison] = useState("ano");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadState>();
  const parameters = new URLSearchParams({ ...applied, mes: financialMonth, comparar: comparison });
  const url = `/relatorios/desempenho?${parameters}`;
  const current = result?.url === url ? result : undefined;
  const data = current?.data;
  const error = current?.error;
  const chart = useMemo(() => data && operationPoints(data.operacao, applied.de, applied.ate), [data, applied.de, applied.ate]);
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(async () => {
      if (controller.signal.aborted) return;
      try {
        const data = await api<ReportData>(url, { signal: controller.signal });
        if (!controller.signal.aborted) setResult({ url, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ url, error: error instanceof Error ? error.message : "Tente novamente." });
      }
    });
    return () => controller.abort();
  }, [url, attempt]);

  return (
    <div className="analytics-report">
      <header className="page-heading rp-page-head">
        <div>
          <h1>Relatórios<span className="title-dot">.</span></h1>
          <p>Acompanhe o faturamento e o desempenho dos serviços.</p>
        </div>
        <div className="rp-finance-filters">
          <label>Mês de referência
            <input type="month" lang="pt-BR" min="1900-01" max={currentMonth} value={financialMonth}
              onChange={(event) => { if (event.target.validity.valid && event.target.value) setFinancialMonth(event.target.value); }} />
          </label>
          <label>Comparar com
            <select value={comparison} onChange={(event) => setComparison(event.target.value)}>
              <option value="ano">Mesmo mês há 1 ano</option>
              <option value="mes">Mês anterior</option>
            </select>
          </label>
        </div>
      </header>
      {error && <div className="rp-error" role="alert">
        <div><strong>Não foi possível carregar os relatórios.</strong><p>{error}</p></div>
        <button type="button" className="secondary" onClick={() => { setResult(undefined); setAttempt(attempt + 1); }}>
          <RefreshCw size={15} aria-hidden="true" /> Tentar novamente
        </button>
      </div>}
      {data ? (
        <>
          <BusinessReport finance={data.financeiro} />
          <div className="rp-evolution">
            <FinancialReport finance={data.financeiro} />
            <Distribution values={data.operacao.etapas} start={applied.de} end={applied.ate} />
          </div>
        </>
      ) : <ReportSkeleton loading={!error} />}
      <form className="rp-operational-filters" aria-labelledby="rp-execution-period"
        onSubmit={(event) => { event.preventDefault(); setApplied(draft); }}>
        <div>
          <h2 id="rp-execution-period"><CalendarDays size={17} aria-hidden="true" /> Período de execução</h2>
          <p>{range(applied.de, applied.ate)}</p>
        </div>
        <div className="rp-operational-controls">
          <label>Execução a partir de
            <input type="date" lang="pt-BR" required max={draft.ate || undefined} value={draft.de}
              onChange={(event) => setDraft({ ...draft, de: event.target.value })} />
          </label>
          <label>Execução até
            <input type="date" lang="pt-BR" required min={draft.de || undefined} value={draft.ate}
              onChange={(event) => setDraft({ ...draft, ate: event.target.value })} />
          </label>
          <button type="submit" className="primary">Aplicar período</button>
          <button type="button" className="secondary" onClick={() => { setDraft(monthToDate); setApplied(monthToDate); }}>Mês atual</button>
        </div>
      </form>
      {data && chart ? (
        <>
          <ActivityReport points={chart.points} unit={chart.unit} />
          <ReportRankings data={data.rankings} />
          <OperationalDetails data={data.operacao} />
        </>
      ) : <div className="rp-placeholder rp-placeholder-bottom" data-loading={!error} aria-hidden="true">
        <span /><div className="rp-rankings"><span /><span /></div><span />
      </div>}
    </div>
  );
}
