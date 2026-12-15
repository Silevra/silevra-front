import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarDays, ChevronDown, MoveRight } from "lucide-react";
import { money } from "./api";
import { ReportChart } from "./report-chart";
import { count, financialPoints, monthName, range, variation, type PlotPoint, type ReportData, type Stage } from "./report-data";

type Finance = ReportData["financeiro"];

export const stages: { id: Stage; label: string; color: string }[] = [
  { id: "documentacao", label: "Documentação", color: "documentation" },
  { id: "conferencia", label: "Conferência", color: "review" },
  { id: "aprovacao", label: "Aprovação", color: "approval" },
  { id: "liberado", label: "Liberado para faturar", color: "green" },
];

export function ReportEmpty({ children }: { children: string }) {
  return <p className="rp-empty">{children}</p>;
}

function Trend({ points }: { points: Finance["tendencia"] }) {
  if (points.filter((point) => point.notas > 0).length < 2) return null;
  const max = points.reduce((value, point) => Math.max(value, Number(point.centavos)), 1);
  return (
    <div className="rp-trend">
      <div className="rp-trend-bars" aria-hidden="true">
        {points.map((point) => <span key={point.data} style={{ height: `${Math.max(3, Number(point.centavos) / max * 100)}%` }} />)}
      </div>
      <span aria-hidden="true">6 meses</span>
      <span className="rp-sr">
        Faturamento dos últimos seis meses.
        {points.map((point) => ` ${monthName(point.data)}: ${money(point.centavos)}.`)}
      </span>
    </div>
  );
}

export function BusinessReport({ finance }: { finance: Finance }) {
  const { atual, anterior, equivalente, variacao, projecao, fechado, tendencia } = finance;
  const TrendIcon = variacao === null || variacao === 0 ? MoveRight : variacao > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <section className="rp-business" aria-labelledby="rp-business-title">
      <header className="rp-section-line">
        <h2 id="rp-business-title">Visão do negócio</h2>
        <p><CalendarDays size={14} aria-hidden="true" /> {range(atual.de, atual.ate)}</p>
      </header>
      <div className="rp-kpis">
        <section className="rp-hero" aria-labelledby="rp-billed">
          <div>
            <h3 id="rp-billed">Faturado no mês</h3>
            <strong className="rp-hero-total">{money(atual.centavos)}</strong>
            <p>{atual.notas === 0 ? "Sem notas vigentes no período" : `${count.format(atual.notas)} ${atual.notas === 1 ? "nota vigente" : "notas vigentes"} por data de emissão`}</p>
          </div>
          <Trend points={tendencia} />
        </section>
        <div className="rp-kpi-aside">
          <section aria-labelledby="rp-comparison">
            <h3 id="rp-comparison">Comparação no mesmo intervalo</h3>
            {variacao === null ? <p className="rp-kpi-message">{anterior.notas ? "Base anterior de R$ 0,00" : "Sem notas no período anterior"}</p> : (
              <strong className="rp-change" data-trend={Math.sign(variacao)}><TrendIcon size={21} aria-hidden="true" /> {variation(variacao)}</strong>
            )}
            <dl className="rp-compare">
              <div><dt>{range(equivalente.de, equivalente.ate)}</dt><dd>{money(equivalente.centavos)}</dd></div>
              <div><dt>{range(anterior.de, anterior.ate)}</dt><dd>{anterior.notas ? money(anterior.centavos) : "—"}</dd></div>
            </dl>
          </section>
          <section aria-labelledby="rp-projection">
            <h3 id="rp-projection">Projeção de fechamento</h3>
            <strong className="rp-projected">{projecao === null ? "—" : money(projecao)}</strong>
            <p>{fechado ? "O mês selecionado já fechou."
              : projecao === null ? "Disponível a partir do 7º dia, com pelo menos 3 notas vigentes."
                : "Estimativa com base no ritmo diário de emissão."}</p>
          </section>
        </div>
      </div>
    </section>
  );
}

function Legend({ entries }: { entries: { label: string; color: string; dashed?: boolean }[] }) {
  return <ul className="rp-legend">{entries.map(({ label, color, dashed }) => (
    <li key={label}><span data-color={color} data-dashed={dashed || undefined} aria-hidden="true" />{label}</li>
  ))}</ul>;
}

export function FinancialReport({ finance }: { finance: Finance }) {
  const [precision, setPrecision] = useState<"dia" | "semana">("dia");
  const points = useMemo(() => financialPoints(finance, precision), [finance, precision]);
  const comparison = finance.anterior.notas > 0 ? "Período anterior" : undefined;
  const hasData = finance.atual.notas > 0 || finance.anterior.notas > 0;
  const cropped = Boolean(comparison && finance.equivalente.ate !== finance.atual.ate);
  return (
    <section className="rp-card rp-financial" aria-labelledby="rp-financial-title">
      <header className="rp-card-head">
        <div>
          <h2 id="rp-financial-title">Evolução do faturamento</h2>
          <p>{cropped ? `Intervalos equivalentes até o dia ${Number(finance.equivalente.ate.slice(8))} de cada mês`
            : "Receita faturada por data de emissão"}</p>
        </div>
        <div className="rp-segment" role="group" aria-label="Granularidade do faturamento">
          <button type="button" aria-pressed={precision === "dia"} onClick={() => setPrecision("dia")}>Dia</button>
          <button type="button" aria-pressed={precision === "semana"} onClick={() => setPrecision("semana")}>Semana</button>
        </div>
      </header>
      <Legend entries={[
        { label: "Mês selecionado", color: "gold" },
        ...(comparison ? [{ label: comparison, color: "blue", dashed: true }] : []),
      ]} />
      {hasData ? <ReportChart key={precision} points={points} kind="line" title="Evolução do faturamento" primary="Mês selecionado" comparison={comparison} />
        : <ReportEmpty>Nenhuma nota emitida nos intervalos exibidos.</ReportEmpty>}
    </section>
  );
}

export function Distribution({ values, start, end }: { values: ReportData["operacao"]["etapas"]; start: string; end: string }) {
  const total = Object.values(values).reduce((sum, value) => sum + value, 0);
  const proportion = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });
  return (
    <section className="rp-card rp-distribution" aria-labelledby="rp-distribution-title">
      <h2 id="rp-distribution-title">Distribuição operacional</h2>
      <p>Em aberto · Execução de {range(start, end)}</p>
      <strong className="rp-distribution-total">{count.format(total)} <span>{total === 1 ? "serviço" : "serviços"}</span></strong>
      {total ? (
        <div className="rp-distribution-bar" aria-hidden="true">
          {stages.filter(({ id }) => values[id] > 0).map(({ id, color }) => (
            <span key={id} data-color={color} style={{ flex: values[id] }} />
          ))}
        </div>
      ) : <p className="rp-no-distribution">Nenhum serviço em aberto.</p>}
      <dl className="rp-stage-list">
        {stages.map(({ id, label, color }) => (
          <div key={id}>
            <dt><span data-color={color} aria-hidden="true" />{label}</dt>
            <dd>{count.format(values[id])}{total > 0 && <small>{proportion.format(values[id] / total)}</small>}</dd>
          </div>
        ))}
      </dl>
      <details className="rp-method">
        <summary><ChevronDown size={14} aria-hidden="true" /> Critério das etapas</summary>
        <p>A liberação vigente tem prioridade. Em seguida, entram pendências obrigatórias de documento e aceite pendente ou devolvido. Os demais serviços em aberto ficam em Conferência.</p>
      </details>
    </section>
  );
}

export function ActivityReport({ points, unit }: { points: PlotPoint[]; unit: string }) {
  return (
    <section className="rp-card rp-activity" aria-labelledby="rp-activity-title">
      <header className="rp-card-head">
        <div><h2 id="rp-activity-title">Serviços executados × faturados</h2>
          <p>Volume por {unit}. Cada série segue sua data de origem.</p></div>
        <Legend entries={[{ label: "Executados", color: "bar-gold" }, { label: "Faturados", color: "billed" }]} />
      </header>
      {points.length ? (
        <ReportChart points={points} kind="bars" title="Serviços executados e faturados" primary="Executados" comparison="Faturados" />
      ) : <ReportEmpty>Nenhuma execução ou emissão no período selecionado.</ReportEmpty>}
      <p className="rp-footnote">Execuções pela data do serviço. Faturamentos pela emissão da nota, inclusive de serviços executados antes do recorte.</p>
    </section>
  );
}
