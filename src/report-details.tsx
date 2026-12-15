import { useState } from "react";
import { ChevronDown, CircleCheck, Clock3, ListTodo, MessageSquareText } from "lucide-react";
import { money } from "./api";
import { ReportEmpty } from "./report-business";
import { count, monthName, type ReportData } from "./report-data";

function Ranking({ title, note, empty, items, color }: {
  title: string;
  note: string;
  empty: string;
  items: { id: string; name: string; value: number; exact: string }[];
  color: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const maximum = items[0]?.value || 1;
  return (
    <section className="rp-card rp-ranking" aria-label={title}>
      <h2>{title}</h2>
      <p>{note}</p>
      {items.length ? (
        <ol>
          {(expanded ? items : items.slice(0, 5)).map(({ id, name, value, exact }) => (
            <li key={id}>
              <span className="rp-ranking-name">{name}</span>
              <strong>{exact}</strong>
              <span className="rp-track" aria-hidden="true">
                <span data-color={color} style={{ width: `${value * 100 / maximum}%` }} />
              </span>
            </li>
          ))}
        </ol>
      ) : <ReportEmpty>{empty}</ReportEmpty>}
      {items.length > 5 && <button type="button" className="rp-expand" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? "Mostrar os 5 primeiros" : `Ver mais ${count.format(items.length - 5)} ${items.length === 6 ? "serviço" : "serviços"}`}
        <ChevronDown size={16} aria-hidden="true" />
      </button>}
    </section>
  );
}

export function ReportRankings({ data }: { data: ReportData["rankings"] }) {
  return <div className="rp-rankings">
    <Ranking title="Serviços mais executados" note="Volume por título do serviço no mês selecionado"
      empty="Nenhum serviço executado neste mês." color="bar-gold"
      items={data.execucoes.map(({ id, titulo, executados }) => ({
        id, name: titulo, value: executados, exact: count.format(executados),
      }))} />
    <Ranking title="Serviços que mais faturam" note="Receita faturada por título no mês selecionado"
      empty="Nenhuma nota emitida neste mês." color="billed"
      items={data.receitas.map(({ id, titulo, centavos }) => ({
        id, name: titulo, value: Number(centavos), exact: money(centavos),
      }))} />
  </div>;
}

function duration(days: number, released: number) {
  if (!released) return "—";
  const average = Math.round(days / released);
  return `${count.format(average)} ${average === 1 ? "dia" : "dias"}`;
}

export function OperationalDetails({ data }: { data: ReportData["operacao"] }) {
  const { historico, bloqueios } = data;
  const totals = historico.reduce((sum, row) => ({
    executions: sum.executions + row.executados, releases: sum.releases + row.liberados, days: sum.days + row.dias,
  }), { executions: 0, releases: 0, days: 0 });
  const blockers = [
    { label: "Aguardando aceite", value: bloqueios.aceite, color: "approval", Icon: Clock3 },
    { label: "Ajustes do cliente", value: bloqueios.ajustes, color: "approval", Icon: MessageSquareText },
    { label: "Pendências obrigatórias", value: bloqueios.pendencias, color: "neutral", Icon: ListTodo },
  ].sort((a, b) => b.value - a.value);
  return (
    <section className="rp-details" aria-labelledby="rp-details-title">
      <header className="rp-section-line">
        <h2 id="rp-details-title">Gargalos operacionais</h2>
        <p>Situação atual dos serviços no recorte de execução</p>
      </header>
      {historico.length === 0 && <p className="rp-inline-empty">Nenhum serviço ativo no período selecionado.</p>}
      <div className="rp-workflow">
        <section className="rp-release" aria-labelledby="rp-release-title">
          <h3 id="rp-release-title"><CircleCheck size={18} aria-hidden="true" /> Liberação para faturar</h3>
          <p className="rp-release-count"><strong>{count.format(totals.releases)}</strong> de {count.format(totals.executions)}</p>
          <p>Serviços executados com liberação vigente</p>
          <dl>
            <div><dt>Sem liberação vigente</dt><dd>{count.format(totals.executions - totals.releases)}</dd></div>
            <div><dt>Tempo médio até liberar</dt><dd>{totals.releases ? duration(totals.days, totals.releases) : "Sem liberações"}</dd></div>
          </dl>
        </section>
        <section className="rp-card rp-blockers" aria-labelledby="rp-blockers-title">
          <h3 id="rp-blockers-title">Bloqueios atuais</h3>
          <p>{bloqueios.servicos ? `${count.format(bloqueios.servicos)} ${bloqueios.servicos === 1 ? "serviço bloqueado" : "serviços bloqueados"} no período`
            : "Nenhum bloqueio identificado no período."}</p>
          <dl>
            {blockers.map(({ label, value, color, Icon }) => <div key={label}>
              <dt><Icon size={16} data-color={color} aria-hidden="true" />{label}</dt>
              <dd>{count.format(value)}</dd>
            </div>)}
          </dl>
          {bloqueios.servicos < blockers.reduce((total, blocker) => total + blocker.value, 0) && (
            <p className="rp-footnote">Um serviço pode ter mais de um bloqueio.</p>
          )}
        </section>
      </div>
      <section className="rp-card rp-history" aria-labelledby="rp-history-title">
        <h3 id="rp-history-title">Histórico por mês de execução</h3>
        {historico.length ? <ol>{historico.map((period) => (
          <li key={period.data}>
            <h4>{monthName(period.data)}</h4>
            <dl>
              <div><dt>Executados</dt><dd>{count.format(period.executados)}</dd></div>
              <div><dt>Com liberação</dt><dd>{count.format(period.liberados)}</dd></div>
              <div><dt>Média até liberar</dt><dd>{duration(period.dias, period.liberados)}</dd></div>
            </dl>
          </li>
        ))}</ol> : <ReportEmpty>Sem histórico de execução neste período.</ReportEmpty>}
      </section>
    </section>
  );
}
