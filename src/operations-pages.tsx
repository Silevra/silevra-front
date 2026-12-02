import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ListTodo,
  MessageSquareText,
  ReceiptText,
  RefreshCw,
} from "lucide-react";
import { api, day, today } from "./api";
import { nextAction, type PendingFeed } from "./pending-notices";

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
  const currentActions = section === "ajustes" ? corrections : finances;
  const overdue = feed?.total_vencidas ?? 0;
  const pendingTotal = overdueOnly ? overdue : (feed?.total ?? 0);
  const limitedActions = (feed?.total_acoes ?? 0) > actions.length;

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>
            Minha fila<span className="title-dot">.</span>
          </h1>
          <p>Veja o que está vencido e escolha a próxima ação.</p>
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
              {pending.map((item) => (
                <button
                  className="queue-row"
                  key={item.id}
                  onClick={() => onOpen(item.servico_id)}
                >
                  <span>
                    <strong>{item.descricao}</strong>
                    <small>
                      {item.codigo}
                      {item.cliente_nome ? " · " + item.cliente_nome : ""}
                    </small>
                  </span>
                  <span
                    className={
                      "queue-status " +
                      (item.vencida ? "queue-status-overdue" : "")
                    }
                  >
                    {item.prazo
                      ? (item.vencida ? "Vencida · " : "Prazo · ") +
                        day(item.prazo)
                      : "Sem prazo"}
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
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
                  className="queue-row"
                  key={item.servico_id}
                  onClick={() => onOpen(item.servico_id)}
                >
                  <span>
                    <strong>{item.titulo}</strong>
                    <small>
                      {item.codigo} · {item.cliente_nome}
                    </small>
                  </span>
                  <span className="queue-status">{nextAction[item.acao]}</span>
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
      if (service.exige_aceite && !service.decisao) blocked.aceite++;
      if (service.exige_aceite && service.decisao === "CORRECAO")
        blocked.ajustes++;
      if (service.bloqueio_pendencia) blocked.pendencias++;
    }
    periods.set(month, period);
  }
  const monthlyPeriods = [...periods].sort(([a], [b]) => a.localeCompare(b));
  const peakVolume = Math.max(1, ...monthlyPeriods.map(([, period]) => period.volume));
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>
            Relatórios<span className="title-dot">.</span>
          </h1>
          <p>
            Acompanhe o tempo até a liberação e os bloqueios da operação por
            período.
          </p>
        </div>
      </div>
      <form
        className="panel report-filters"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery({ ...range });
        }}
      >
        <div className="report-filter-heading">
          <h2>Período de execução</h2>
          <p className="muted">Período aplicado: <strong>{day(query.de)} a {day(query.ate)}</strong></p>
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
          <section className="panel report-summary" aria-labelledby="report-summary-title">
            <h2 id="report-summary-title">Resumo do período</h2>
            <div className="report-summary-grid">
              <dl className="report-lead">
                <dt>Tempo médio até liberar</dt>
                <dd>
                  {released ? Math.round(totalDays / released) : "—"}
                  {released > 0 && <small> {Math.round(totalDays / released) === 1 ? "dia" : "dias"}</small>}
                </dd>
                <dd className="muted">
                  {released ? "Da execução à liberação vigente" : "Sem liberações no período"}
                </dd>
              </dl>
              <div className="report-blockers">
                <h3>Bloqueios atuais</h3>
                <dl>
                  <div>
                    <dt>Aguardando aceite</dt>
                    <dd>{blocked.aceite}</dd>
                  </div>
                  <div>
                    <dt>Ajustes do cliente</dt>
                    <dd>{blocked.ajustes}</dd>
                  </div>
                  <div>
                    <dt>Pendências obrigatórias</dt>
                    <dd>{blocked.pendencias}</dd>
                  </div>
                </dl>
                <small className="muted">Um serviço pode aparecer em mais de um motivo.</small>
              </div>
            </div>
          </section>
          <section className="panel report-periods">
            <h2>Evolução por mês de execução</h2>
            <p className="muted report-periods-caption">As barras usam a mesma escala para comparar serviços e liberações entre os meses.</p>
            <div
              className="table-wrap"
              role="region"
              aria-label="Evolução mensal"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">Mês</th>
                    <th scope="col">Serviços</th>
                    <th scope="col">Liberações vigentes</th>
                    <th scope="col">Dias até liberar <span>(média)</span></th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyPeriods.map(([month, period]) => (
                      <tr key={month}>
                        <th scope="row">
                          {monthLabel.format(new Date(`${month}-01T00:00:00Z`))}
                        </th>
                        <td>
                          <div className="report-volume">
                            <strong>{period.volume}</strong>
                            <meter aria-hidden="true" min={0} max={peakVolume} value={period.volume} />
                          </div>
                        </td>
                        <td>
                          <div className="report-volume report-volume-released">
                            <strong>{period.released}</strong>
                            <meter aria-hidden="true" min={0} max={peakVolume} value={period.released} />
                          </div>
                        </td>
                        <td>
                          {period.released
                            ? Math.round(period.totalDays / period.released)
                            : "—"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
