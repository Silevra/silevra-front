import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, FileText, RefreshCw, Search, Upload } from "lucide-react";
import { api, day, money, post, today } from "./api";
import { AttachmentButtons, AttachmentDialogs, useAttachmentActions, type AttachmentFile } from "./attachment-actions";
import { nextAction, type PendingFeed } from "./pending-notices";
import "./styles/work-queue.css";

const categories = {
  pendencias: "Pendências",
  ajustes: "Ajustes do cliente",
  financeiro: "Ações financeiras",
} as const;
const deadlines = {
  overdue: "Vencidas",
  today: "Hoje",
  upcoming: "Próximas",
  undated: "Sem prazo",
} as const;
const pendingTypes: Record<string, string> = {
  DOCUMENTO: "Documentação",
  PEDIDO_COMPRA: "Pedido de compra",
  OUTRO: "Pendência",
};

type Category = keyof typeof categories;
type Deadline = keyof typeof deadlines;
type QueuePage = Pick<PendingFeed, "total" | "itens" | "acoes"> & {
  contagens: Record<Category, number>;
};
const queuePageSize = 50;

type QueueItem = {
  id: string;
  serviceId: string;
  code: string;
  client?: string;
  title: string;
  due?: string | null;
  overdue?: boolean | null;
  action?: keyof typeof nextAction;
};

type QueueService = {
  titulo: string;
  cliente_nome: string;
  responsavel_nome: string;
  descricao: string;
  etapa: string;
  valor_centavos: string;
  decisao: string | null;
  versao_vigente_id: string;
  pendencias: Array<{ id: string; tipo: string; situacao: string; obrigatoria: boolean }>;
  anexos: AttachmentFile[];
  evidencias_pendencia: Array<{ pendencia_id: string; anexo_id: string }>;
  respostas_aceite: Array<{ versao_id: string; motivo_correcao?: string; nome_informado: string; respondido_em: string }>;
  eventos_auditoria: Array<{ id: string; acao: string; ocorrido_em: string; registro_id: string; justificativa?: string }>;
  bloqueios_liberacao: { aceite: boolean; pendencias: Array<{ descricao: string }> };
};

function deadline(item: QueueItem): Deadline {
  if (!item.due) return "undated";
  if (item.overdue) return "overdue";
  return item.due.slice(0, 10) === today() ? "today" : "upcoming";
}

function deadlineLabel(item: QueueItem) {
  if (!item.due) return "Sem prazo";
  if (item.overdue) {
    const days = Math.max(1, Math.round((Date.parse(today()) - Date.parse(item.due.slice(0, 10))) / 86400000));
    return days === 1 ? "1 dia de atraso" : days + " dias de atraso";
  }
  return deadline(item) === "today" ? "Hoje" : day(item.due.slice(0, 10));
}

export function WorkQueue({ financial, operation, active, userName, onOpen, onDownload }: {
  financial: boolean;
  operation: boolean;
  active: boolean;
  userName: string;
  onOpen: (id: string, revise?: boolean) => void;
  onDownload: (path: string, name: string) => Promise<void>;
}) {
  const [result, setResult] = useState<{ query: string; data: QueuePage }>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [section, setSection] = useState<Category>("pendencias");
  const [search, setSearch] = useState("");
  const [dueFilter, setDueFilter] = useState<Deadline | "">("");
  const [order, setOrder] = useState("prazo");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selection, setSelection] = useState<string>();
  const [showDetail, setShowDetail] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const listPosition = useRef(0);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const allowed: Category[] = ["pendencias"];
  if (operation) allowed.push("ajustes");
  if (financial) allowed.push("financeiro");
  const category = allowed.includes(section) ? section : "pendencias";
  const searchTerm = search.trim();
  const queryParams = new URLSearchParams({
    categoria: category, ordem: order, busca: searchTerm,
    pagina: String(page), limite: String(queuePageSize),
  });
  if (category === "pendencias" && dueFilter) queryParams.set("prazo", dueFilter);
  const query = queryParams.toString();
  const currentPage = result?.query === query ? result.data : undefined;

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setError("");
    setLoading(true);
    const timer = window.setTimeout(() => {
      void api<QueuePage>("/pendencias/minhas/pagina?" + query, { signal: controller.signal })
        .then((data) => {
          if (controller.signal.aborted) return;
          const lastPage = Math.max(1, Math.ceil(data.total / queuePageSize));
          if (page > lastPage) setPage(lastPage);
          else setResult({ query, data });
        })
        .catch((e: Error) => {
          if (!controller.signal.aborted) {
            setResult(undefined);
            setError(e.message);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, searchTerm ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [active, page, query, refresh, searchTerm]);

  const items: QueueItem[] = category === "pendencias"
    ? (currentPage?.itens ?? []).map((p) => ({
      id: p.id, serviceId: p.servico_id, code: p.codigo, client: p.cliente_nome,
      title: p.descricao, due: p.prazo, overdue: p.vencida,
    }))
    : (currentPage?.acoes ?? []).map((a) => ({
      id: a.servico_id, serviceId: a.servico_id, code: a.codigo, client: a.cliente_nome,
      title: nextAction[a.acao], action: a.acao,
    }));
  const pageCount = Math.max(1, Math.ceil((result?.data.total ?? 0) / queuePageSize));
  const groups = (Object.keys(deadlines) as Deadline[])
    .map((key) => ({ key, items: items.filter((item) => deadline(item) === key) }))
    .filter((group) => group.items.length);
  const selected = items.find((item) => item.id === selection) ?? groups[0]?.items[0];
  const selectedId = selected?.id;

  useEffect(() => {
    if (loading || !currentPage || !selection || selectedId === selection) return;
    setSelection(selectedId);
    if (!showDetail) return;
    if (!selectedId) setShowDetail(false);
    requestAnimationFrame(() => {
      if (selectedId) detailHeading.current?.focus();
      else if (list.current) {
        list.current.scrollTop = listPosition.current;
        list.current.focus({ preventScroll: true });
      }
    });
  }, [currentPage, loading, selectedId, selection, showDetail]);

  function canLeave() {
    return !busy && (!dirty || window.confirm("Descartar as alterações ainda não enviadas?"));
  }

  function changePage(next: number) {
    setPage(next);
    setSelection(undefined);
    setShowDetail(false);
    if (list.current) list.current.scrollTop = 0;
  }

  function select(item: QueueItem, button: HTMLButtonElement) {
    if (item.id !== selected?.id && !canLeave()) return;
    if (item.id !== selected?.id) setDirty(false);
    listPosition.current = list.current?.scrollTop ?? 0;
    trigger.current = button;
    setSelection(item.id);
    setShowDetail(true);
    requestAnimationFrame(() => detailHeading.current?.focus());
  }

  function backToList() {
    setShowDetail(false);
    requestAnimationFrame(() => {
      if (list.current) list.current.scrollTop = listPosition.current;
      if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true });
      else list.current?.focus({ preventScroll: true });
    });
  }

  function openService(id: string, revise?: boolean) {
    if (!canLeave()) return;
    setDirty(false);
    onOpen(id, revise);
  }

  return (
    <section className="my-queue" data-detail-open={showDetail && Boolean(selected)}>
      <header className="my-queue-heading">
        <div><h1>Minha fila</h1><p>O que depende de você agora.</p></div>
        <button className="secondary" disabled={loading || busy || dirty} onClick={() => setRefresh((n) => n + 1)}>
          <RefreshCw size={16} aria-hidden="true" /> Atualizar
        </button>
      </header>
      <nav className="my-queue-tabs" aria-label="Categorias da fila">
        {allowed.map((key) => (
          <button
            type="button" key={key} aria-current={category === key ? "true" : undefined}
            onClick={() => {
              if (category === key || !canLeave()) return;
              setDirty(false);
              setSection(key);
              changePage(1);
            }}
          >
            {categories[key]} <span>{result?.data.contagens[key] ?? "—"}</span>
          </button>
        ))}
      </nav>
      {notice && <p className="my-queue-feedback" role="status">{notice}</p>}
      {error && <p className="alert error" role="alert">{error}</p>}
      {loading && <p className="my-queue-feedback" role="status">{result ? "Atualizando fila…" : "Carregando sua fila…"}</p>}
      {result && (
        <div className="my-queue-workbench">
          <section className="my-queue-list" aria-label={categories[category]}>
            <div className="my-queue-controls">
              <label className="my-queue-search"><Search size={17} aria-hidden="true" />
                <input aria-label="Buscar na fila" placeholder="Buscar na fila" maxLength={200}
                  value={search} disabled={busy || dirty} onChange={(e) => {
                    setSearch(e.target.value);
                    changePage(1);
                  }} />
              </label>
              <div>
                {category === "pendencias" && (
                <select aria-label="Filtrar por prazo" value={dueFilter} disabled={busy || dirty} onChange={(e) => {
                  setDueFilter(e.target.value as Deadline | "");
                  changePage(1);
                }}>
                  <option value="">Todos os prazos</option>
                  {Object.entries(deadlines).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
                </select>
                )}
                <select aria-label="Ordenar fila" value={order} disabled={busy || dirty} onChange={(e) => {
                  setOrder(e.target.value);
                  changePage(1);
                }}>
                  <option value="prazo">{category === "pendencias" ? "Prazo mais próximo" : "Execução mais antiga"}</option>
                  <option value="recencia">Mais recentes</option>
                </select>
              </div>
            </div>
            <div className="my-queue-scroll" ref={list} tabIndex={-1}>
              {!loading && currentPage && !items.length && <p className="my-queue-empty" role="status">{search || (category === "pendencias" && dueFilter) ? "Nenhum item corresponde aos filtros." : "Nenhum item nesta fila."}</p>}
              {groups.map((group) => (
                <section key={group.key} className="my-queue-group">
                  <h2>{deadlines[group.key]} <small>{group.items.length}</small></h2>
                  <ul>
                    {group.items.map((item) => (
                      <li key={item.id}>
                        <button type="button" aria-pressed={selected?.id === item.id} onClick={(event) => select(item, event.currentTarget)}>
                          <span><strong>{item.title}</strong><small>{item.code} · {item.client}</small></span>
                          <small data-late={item.overdue || undefined}>{deadlineLabel(item)}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            {pageCount > 1 && (
              <nav className="my-queue-pagination" aria-label="Páginas da fila">
                <button type="button" className="icon" aria-label="Página anterior"
                  disabled={!currentPage || page <= 1 || loading || busy || dirty} onClick={() => changePage(page - 1)}>
                  <ChevronLeft size={17} aria-hidden="true" />
                </button>
                <span role="status">Página {page} de {pageCount}</span>
                <button type="button" className="icon" aria-label="Próxima página"
                  disabled={!currentPage || page >= pageCount || loading || busy || dirty} onClick={() => changePage(page + 1)}>
                  <ChevronRight size={17} aria-hidden="true" />
                </button>
              </nav>
            )}
          </section>
          <section className="my-queue-detail" aria-label="Detalhes do item">
            <button className="secondary my-queue-back" onClick={backToList}><ArrowLeft size={16} aria-hidden="true" /> Voltar à fila</button>
            {selected ? (
              <QueueDetail key={selected.id} item={selected} active={active} refresh={refresh} financial={financial} operation={operation}
                userName={userName} heading={detailHeading} setBusy={setBusy}
                setDirty={(value) => {
                  if (value) setSelection(selected.id);
                  setDirty(value);
                }}
                onOpen={openService} onDownload={onDownload}
                onSuccess={(message) => { setNotice(message); setRefresh((n) => n + 1); }}
              />
            ) : <p className="my-queue-empty">Os detalhes aparecem aqui quando houver um item na fila.</p>}
          </section>
        </div>
      )}
    </section>
  );
}

function QueueDetail({ item, active, refresh, financial, operation, userName, heading, setBusy, setDirty, onOpen, onDownload, onSuccess }: {
  item: QueueItem;
  active: boolean;
  refresh: number;
  financial: boolean;
  operation: boolean;
  userName: string;
  heading: React.RefObject<HTMLHeadingElement | null>;
  setBusy: (value: boolean) => void;
  setDirty: (value: boolean) => void;
  onOpen: (id: string, revise?: boolean) => void;
  onDownload: (path: string, name: string) => Promise<void>;
  onSuccess: (message: string) => void;
}) {
  const [detail, setDetail] = useState<QueueService>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [task, setTask] = useState("");
  const [file, setFile] = useState<File>();
  const [form, setForm] = useState<"resolve" | "invoice">();
  const fileInput = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const url = "/servicos/" + item.serviceId;
  const attachmentActions = useAttachmentActions(url + "/anexos");

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setError("");
    setLoading(true);
    void api<QueueService>(url, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setDetail(data);
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) {
          setDetail(undefined);
          setError(e.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [active, refresh, url]);

  async function perform(label: string, action: () => Promise<unknown>, success?: string) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setTask(label);
    try {
      await action();
      if (success) {
        setDirty(false);
        setForm(undefined);
        setFile(undefined);
        if (fileInput.current) fileInput.current.value = "";
        onSuccess(success);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      submitting.current = false;
      setBusy(false);
      setTask("");
    }
  }

  const pending = detail?.pendencias.find((p) => !item.action && p.id === item.id);
  const pendingOpen = pending?.situacao === "ABERTA";
  const activeService = detail && detail.etapa !== "CANCELADO";
  const canResolve = !!(activeService && pendingOpen &&
    (detail.etapa !== "FATURADO" || !pending.obrigatoria) &&
    (pending.tipo === "PEDIDO_COMPRA" ? financial : financial || operation));
  const canUpload = !!(operation && activeService && pendingOpen && pending.tipo === "DOCUMENTO");
  const blockers = detail?.bloqueios_liberacao;
  const release = financial && item.action === "LIBERAR" && detail?.etapa === "PENDENTE" && blockers && !blockers.aceite && !blockers.pendencias.length;
  const invoice = financial && item.action === "FATURAR" && detail?.etapa === "LIBERADO";
  const revise = operation && item.action === "CORRIGIR" && detail?.etapa === "PENDENTE" && detail.decisao === "CORRECAO";
  const response = detail?.respostas_aceite.find((r) => r.versao_id === detail.versao_vigente_id);
  const attachments = detail?.anexos.filter((a) => a.situacao === "DISPONIVEL" && !attachmentActions.removed.includes(a.id)) ?? [];
  const evidence = new Set(detail?.evidencias_pendencia.filter((a) => a.pendencia_id === pending?.id).map((a) => a.anexo_id));
  const events = detail?.eventos_auditoria.filter((e) => !pending || e.registro_id === pending.id)
    .sort((a, b) => b.ocorrido_em.localeCompare(a.ocorrido_em)) ?? [];

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    if (form === "resolve" && canResolve && pending) {
      void perform("Registrando resolução…", () => post(url + "/pendencias/" + pending.id, { ...values, acao: "RESOLVER" }), "Resolução registrada. Fila atualizada.");
    }
    if (form === "invoice" && invoice && detail) {
      void perform("Registrando faturamento…", () => post(url + "/faturar", { ...values, valor_centavos: detail.valor_centavos }), "Faturamento registrado.");
    }
  }

  return (
    <>
      <header className="my-queue-item-heading">
        <p>{item.code} / {pending ? pendingTypes[pending.tipo] : item.action === "CORRIGIR" ? "Ajuste do cliente" : item.action ? "Financeiro" : "Pendência"}</p>
        <h2 ref={heading} tabIndex={-1}>{item.title}</h2>
        <p>{[detail?.titulo, item.client].filter(Boolean).join(" · ")}</p>
      </header>
      {error && <p className="alert error" role="alert">{error}</p>}
      {loading && <p role="status" className="my-queue-feedback">Carregando detalhes…</p>}
      {task && <p role="status" className="my-queue-feedback">{task}</p>}
      {detail && (
        <>
          <dl className="my-queue-facts">
            <div><dt>Situação</dt><dd data-late={item.overdue || undefined}>{pending ? item.overdue ? "Vencida" : pendingOpen ? "Em aberto" : "Resolvida" : item.action ? nextAction[item.action] : "—"}</dd></div>
            <div><dt>Prazo</dt><dd>{item.due ? day(item.due.slice(0, 10)) : "Sem prazo"}</dd></div>
            <div><dt>{pending ? "Responsável pela pendência" : "Responsável pelo serviço"}</dt><dd>{pending ? userName : detail.responsavel_nome}</dd></div>
            {financial && (release || invoice) && <div><dt>Valor do serviço</dt><dd>{money(detail.valor_centavos)}</dd></div>}
          </dl>
          {pending?.obrigatoria && pendingOpen && <p className="my-queue-impact">Esta pendência bloqueia a liberação para faturamento.</p>}
          {!pending && blockers && (blockers.aceite || blockers.pendencias.length > 0) && (
            <div className="my-queue-impact">
              <strong>O que bloqueia a liberação</strong>
              <ul>{blockers.aceite && <li>{response?.motivo_correcao ? "O cliente solicitou ajustes." : "Aguardando aceite do cliente."}</li>}
                {blockers.pendencias.map((p, i) => <li key={i}>{p.descricao}</li>)}</ul>
            </div>
          )}
          {detail.descricao && <p className="my-queue-context">{detail.descricao}</p>}
          {item.action === "CORRIGIR" && <section className="my-queue-section">
            <h3>Solicitação do cliente</h3>
            <p>{response?.motivo_correcao || "Nenhuma descrição disponível para este ajuste."}</p>
            {response && <small>{response.nome_informado} · {day(response.respondido_em)}</small>}
          </section>}
          <section className="my-queue-section">
            <h3>Documentos do serviço</h3>
            {attachments.length ? <ul className="my-queue-documents">
              {attachments.map((a) => <li key={a.id} data-attachment-removing={attachmentActions.removing === a.id || undefined}>
                <FileText size={17} aria-hidden="true" />
                <span>{a.nome}{evidence.has(a.id) && <small>Evidência desta pendência</small>}</span>
                <AttachmentButtons file={a} actions={attachmentActions} canRemove={operation && Boolean(activeService)} disabled={!!task || loading}
                  download={() => void perform("Preparando arquivo…", () => onDownload("/api" + url + "/anexos/" + a.id, a.nome))} />
              </li>)}
            </ul> : <p>Nenhum documento disponível.</p>}
            <AttachmentDialogs actions={attachmentActions} />
            {canUpload && <div className="my-queue-upload">
              <label><Upload size={19} aria-hidden="true" /> <strong>Selecionar documento</strong>
                <input ref={fileInput} type="file" className="sr-only" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={!!task || !!form}
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    if (selected && selected.size > 20 * 1024 * 1024) {
                      setError("Escolha um arquivo de até 20 MB.");
                      e.target.value = "";
                      setFile(undefined);
                      setDirty(Boolean(form));
                      return;
                    }
                    setError("");
                    setFile(selected);
                    setDirty(Boolean(selected || form));
                  }} />
              </label>
              <small>{file ? file.name : "PDF, JPEG, PNG ou WebP, até 20 MB."}</small>
              {file && <button type="button" className="text-button my-queue-clear-file" disabled={!!task} onClick={() => {
                if (fileInput.current) fileInput.current.value = "";
                setFile(undefined);
                setDirty(false);
              }}>Remover arquivo</button>}
              <button className="primary" disabled={!file || !!task || loading} onClick={() => {
                if (!file) return;
                const body = new FormData();
                body.append("file", file);
                void perform("Enviando documento…", () => api(url + "/anexos", { method: "POST", body }), "Documento enviado. A pendência continua em aberto.");
              }}>Enviar documento</button>
            </div>}
          </section>
          <section className="my-queue-section">
            <h3>{pending ? "Histórico da pendência" : "Histórico do serviço"}</h3>
            {events.length ? <ol className="my-queue-history">
              {events.slice(0, 5).map((event) => <li key={event.id}>
                <strong>{event.acao.toLocaleLowerCase("pt-BR").replaceAll("_", " ")}</strong>
                <small>{day(event.ocorrido_em)}</small>
                {event.justificativa && <p>{event.justificativa}</p>}
              </li>)}
            </ol> : <p>Nenhum evento disponível.</p>}
          </section>
          {form && (
            <form className="my-queue-form" onSubmit={submit} onChange={() => setDirty(true)}>
              <h3>{form === "resolve" ? "Registrar resolução" : "Registrar faturamento"}</h3>
              {form === "resolve" ? <>
                <label>Justificativa da resolução<textarea name="justificativa" required /></label>
                {pending?.tipo === "PEDIDO_COMPRA" && <label>Referência do pedido conferido<input name="referencia_pedido_compra" required /></label>}
              </> : <>
                <label>Referência da nota<input name="referencia_nota" required /></label>
                <label>Data de emissão<input name="emitido_em" type="date" defaultValue={today()} required /></label>
                <label>Observação (opcional)<textarea name="observacao" /></label>
              </>}
              <div className="my-queue-actions">
                <button type="button" className="secondary" disabled={!!task} onClick={() => {
                  if (!window.confirm("Fechar o formulário e descartar os dados preenchidos?")) return;
                  setForm(undefined);
                  setDirty(Boolean(file));
                }}>Cancelar</button>
                <button type="submit" className="primary" disabled={!!task || loading}>{form === "resolve" ? "Confirmar resolução" : "Registrar nota"}</button>
              </div>
            </form>
          )}
        </>
      )}
      <footer className="my-queue-actions">
        <button className="secondary" disabled={!!task} onClick={() => onOpen(item.serviceId)}>Ver serviço completo <ArrowUpRight size={16} aria-hidden="true" /></button>
        {revise && <button className="primary" disabled={!!task || loading} onClick={() => onOpen(item.serviceId, true)}>Revisar ajuste</button>}
        {canResolve && !form && <button className={canUpload ? "secondary" : "primary"} disabled={!!task || loading || !!file} onClick={() => setForm("resolve")}>Registrar resolução</button>}
        {invoice && !form && <button className="primary" disabled={!!task || loading} onClick={() => setForm("invoice")}>Registrar faturamento</button>}
        {release && <button className="primary" disabled={!!task || loading} onClick={() => {
          if (window.confirm("Confirmar a liberação deste serviço para faturamento?")) {
            void perform("Liberando serviço…", () => post(url + "/liberar"), "Serviço liberado para faturamento.");
          }
        }}>Conferir e liberar</button>}
      </footer>
    </>
  );
}
