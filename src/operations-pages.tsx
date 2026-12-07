import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  Clock3,
  ListTodo,
  MessageSquareText,
  ReceiptText,
  RefreshCw,
} from "lucide-react";
import { api, day, today } from "./api";
import { nextAction, type PendingFeed } from "./pending-notices";
import { BusinessReport } from "./report-business";

export function WorkQueue({
  financial,
  operation,
  onOpen,
}: {
  financial: boolean;
  operation: boolean;
  onOpen: (id: string) => void;
}) {
  const [feed, setFeed] = useState<PendingFeed>();
  const [error, setError] = useState("");
  const [order, setOrder] = useState("prazo");
  const [section, setSection] = useState("pendencias");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const effectiveOrder = overdueOnly ? "prazo" : order;
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    setLoading(true);
    void api<PendingFeed>("/pendencias/minhas?ordem=" + effectiveOrder, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) setFeed(data);
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [effectiveOrder, refresh]);

  const actions = feed?.acoes ?? [];
  const corrections = actions.filter((item) => item.acao === "CORRIGIR");
  const finances = actions.filter((item) => item.acao !== "CORRIGIR");
  const sections = [
    {
      id: "pendencias",
      label: "Minhas pendências",
      total: feed?.total,
      icon: ListTodo,
    },
    ...(operation
      ? [
          {
            id: "ajustes",
            label: "Ajustes do cliente",
            total: feed ? corrections.length : undefined,
            icon: MessageSquareText,
          },
        ]
      : []),
    ...(financial
      ? [
          {
            id: "financeiro",
            label: "Ações financeiras",
            total: feed ? finances.length : undefined,
            icon: ReceiptText,
          },
        ]
      : []),
  ];
  const active = sections.find((item) => item.id === section) ?? sections[0];
  const pending =
    feed?.itens.filter((item) => !overdueOnly || item.vencida) ?? [];
  const pendingGroups = effectiveOrder === "prazo" && !overdueOnly
    ? [
        { id: "overdue", label: "Vencidas", items: pending.filter((item) => item.vencida) },
        { id: "scheduled", label: "Com prazo", items: pending.filter((item) => !item.vencida && item.prazo) },
        { id: "undated", label: "Sem prazo", items: pending.filter((item) => !item.vencida && !item.prazo) },
      ].filter(({ items }) => items.length > 0)
    : [{ id: "results", label: "", items: pending }];
  const currentActions = active.id === "ajustes" ? corrections : finances;
  const overdue = feed?.total_vencidas ?? 0;
  const pendingTotal = overdueOnly ? overdue : (feed?.total ?? 0);
  const limitedActions = (feed?.total_acoes ?? 0) > actions.length;

  return (
    <>
      <div className="page-heading queue-heading">
        <div>
          <h1>
            Minha fila<span className="title-dot">.</span>
          </h1>
          <p>Priorize pendências, ajustes solicitados e ações financeiras.</p>
        </div>
        <button
          className="secondary"
          disabled={loading}
          onClick={() => setRefresh((value) => value + 1)}
        >
          <RefreshCw size={16} aria-hidden="true" /> Atualizar fila
        </button>
      </div>
      <nav
        className="queue-switcher"
        aria-label="Categorias da fila"
      >
        {sections.map(({ id, label, total, icon: Icon }) => (
          <button
            key={id}
            className="queue-category"
            data-kind={id}
            aria-current={active.id === id ? "true" : undefined}
            aria-controls="queue-items"
            onClick={() => setSection(id)}
          >
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
            <strong>{total ?? "—"}</strong>
            {id === "pendencias" && overdue > 0 && (
              <small className="pending-overdue">
                {overdue} {overdue === 1 ? "vencida" : "vencidas"}
              </small>
            )}
          </button>
        ))}
      </nav>
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      {loading && (
        <p
          role="status"
          className={feed ? "queue-refresh-status muted" : "loading"}
        >
          {feed ? "Atualizando fila…" : "Carregando sua fila…"}
        </p>
      )}
      {feed && (
        <section
          className="panel work-queue queue-list"
          id="queue-items"
          aria-labelledby="queue-heading"
          aria-busy={loading}
        >
          <div className="section-heading">
            <h2 id="queue-heading">{active.label}</h2>
            {active.id === "pendencias" && (
              <div className="queue-controls">
                <button
                  className="secondary"
                  aria-pressed={overdueOnly}
                  onClick={() => setOverdueOnly(!overdueOnly)}
                >
                  Só vencidas
                </button>
                {!overdueOnly && (
                  <select
                    aria-label="Ordenar pendências"
                    value={order}
                    onChange={(event) => setOrder(event.target.value)}
                  >
                    <option value="prazo">Prazo mais próximo</option>
                    <option value="recencia">Mais recentes</option>
                  </select>
                )}
              </div>
            )}
          </div>
          {active.id === "pendencias" ? (
            <>
              {pending.length === 0 && !loading && (
                <p className="queue-empty muted">
                  {overdueOnly
                    ? "Você não tem pendências vencidas."
                    : "Você não tem pendências em aberto."}
                </p>
              )}
              {pendingGroups.map(({ id, label, items }) => items.length > 0 && (
                <div className="queue-group" data-kind={id} key={id}>
                  {label && (
                    <h3><span>{label}</span><span>{items.length}</span></h3>
                  )}
                  <ul>
                    {items.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="queue-row"
                          data-overdue={item.vencida || undefined}
                          onClick={() => onOpen(item.servico_id)}
                        >
                          <span>
                            <strong>{item.descricao}</strong>
                            <small>{item.codigo}{item.cliente_nome ? " · " + item.cliente_nome : ""}</small>
                          </span>
                          <span className={item.vencida ? "queue-status queue-status-overdue" : "queue-status"}>
                            {item.prazo ? (item.vencida ? "Vencida · " : "Prazo · ") + day(item.prazo) : "Sem prazo"}
                          </span>
                          <ArrowUpRight size={16} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {pendingTotal > pending.length && (
                <p className="queue-limit muted">
                  Mostrando {pending.length} de {pendingTotal} pendências.
                </p>
              )}
            </>
          ) : (
            <>
              {currentActions.length === 0 && !loading && (
                <p className="queue-empty muted">Nenhum serviço nesta fila.</p>
              )}
              {currentActions.map((item) => (
                <button
                  className="queue-row queue-action-row"
                  data-kind={active.id}
                  key={item.servico_id}
                  onClick={() => onOpen(item.servico_id)}
                >
                  <span>
                    <strong>{item.titulo}</strong>
                    <small>
                      {item.codigo} · {item.cliente_nome}
                    </small>
                  </span>
                  <span className="queue-status">
                    {active.id === "ajustes" ? <MessageSquareText size={14} aria-hidden="true" /> : <ReceiptText size={14} aria-hidden="true" />}
                    {nextAction[item.acao]}
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              ))}
              {limitedActions && (
                <p className="queue-limit muted">
                  A lista usa as 50 ações mais antigas por data de execução.
                </p>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}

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
