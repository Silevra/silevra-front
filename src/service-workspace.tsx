import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, BriefcaseBusiness, ChevronLeft, ChevronRight, Columns3, Download, ListFilter, Plus, Search, X } from "lucide-react";
import { api, day, money } from "./api";
import { followWorkspaceLink } from "./workspace-routes";
import { AttachmentButtons, AttachmentDialogs, useAttachmentActions, type AttachmentFile } from "./attachment-actions";
import "./styles/service-workspace.css";

const views = {
  todos: "Todos os serviços",
  pendencias: "Com pendências",
  PENDENTE: "Em conferência",
  aceite: "Aguardando aceite",
  LIBERADO: "Liberados para faturar",
  FATURADO: "Faturados",
  CANCELADO: "Cancelados",
} as const;
const stages: Record<string, string> = {
  PENDENTE: "Em conferência",
  LIBERADO: "Liberado",
  FATURADO: "Faturado",
  CANCELADO: "Cancelado",
};
const pendingTypes: Record<string, string> = { DOCUMENTO: "Documento", PEDIDO_COMPRA: "Pedido de compra", OUTRO: "Outra pendência" };
const columns = {
  cliente: "Cliente",
  pendencia: "Principal pendência",
  responsavel: "Responsável",
  valor: "Valor",
  espera: "Espera",
} as const;

type View = keyof typeof views;
type Column = keyof typeof columns;
type Option = { id: string; nome: string };
type FilterKey = "cliente_id" | "responsavel_id" | "etapa" | "pendencia" | "de" | "ate";
type Service = {
  id: string; codigo: string; titulo: string; cliente_nome: string; etapa: string;
  decisao: string | null; aguarda_aceite: boolean; principal_pendencia: string | null;
  responsavel_nome: string; valor_centavos: string; faturado_centavos: string | null;
  faturamento_id: string | null; espera_dias: number;
  pendencia_vencida_prazo: string | null;
};
type ServicePage = { cadastrados: number; total: number; contagens: Record<View, number>; itens: Service[] };
type Detail = {
  descricao: string; executado_em: string;
  pendencias: Array<{ id: string; descricao: string; prazo: string | null; situacao: string }>;
  anexos: AttachmentFile[];
  eventos_auditoria: Array<{ id: string; acao: string; ocorrido_em: string }>;
};

function statusKey(service: Service) {
  if (service.etapa === "PENDENTE" && service.decisao === "CORRECAO") return "CORRECAO";
  if (service.aguarda_aceite) return "AGUARDANDO_ACEITE";
  return service.etapa;
}
function status(service: Service) {
  const key = statusKey(service);
  if (key === "CORRECAO") return "Ajustes solicitados";
  if (key === "AGUARDANDO_ACEITE") return "Aguardando aceite";
  return stages[key] ?? key;
}
function nextAction(service: Service) {
  if (service.etapa === "CANCELADO" || service.etapa === "FATURADO") return "Consultar histórico";
  if (service.etapa === "LIBERADO") return "Acompanhar o registro da nota";
  if (service.pendencia_vencida_prazo || service.principal_pendencia) return "Conferir pendências abertas";
  if (service.decisao === "CORRECAO") return "Revisar os ajustes solicitados";
  if (service.aguarda_aceite) return "Acompanhar o aceite do cliente";
  return "Conferir para liberação";
}

export function ServiceWorkspace({ active, initialSearch, initialStage, onOpen, serviceHref, operation, onExport, renderCreate }: {
  active: boolean;
  initialSearch: string;
  initialStage: string;
  onOpen: (id: string) => void;
  serviceHref: (id: string) => string;
  operation: boolean;
  onExport?: () => Promise<void>;
  renderCreate?: (clients: Option[], team: Option[], close: () => void, open: (id: string) => void) => ReactNode;
}) {
  const [view, setView] = useState<View>(() => initialStage in stages ? initialStage as View : "todos");
  const [search, setSearch] = useState(initialSearch);
  const [filters, setFilters] = useState<Partial<Record<FilterKey, string>>>({});
  const [sort, setSort] = useState("recente");
  const [hidden, setHidden] = useState<Column[]>([]);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [data, setData] = useState<ServicePage>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [clients, setClients] = useState<Option[]>([]);
  const [team, setTeam] = useState<Option[]>([]);
  const [auxError, setAuxError] = useState("");
  const [create, setCreate] = useState(false);
  const [preview, setPreview] = useState<Service>();
  const searchField = useRef<HTMLInputElement>(null);
  const controls = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) return;
    function dismiss(event: MouseEvent) {
      for (const menu of controls.current?.querySelectorAll<HTMLDetailsElement>("details[open]") ?? []) {
        if (!menu.contains(event.target as Node)) menu.open = false;
      }
    }
    document.addEventListener("click", dismiss);
    return () => document.removeEventListener("click", dismiss);
  }, [active]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([api<Option[]>("/clientes", { signal: controller.signal }), api<Option[]>("/equipe", { signal: controller.signal })])
      .then(([clients, team]) => {
        if (!controller.signal.aborted) { setClients(clients); setTeam(team); }
      })
      .catch((reason: Error) => { if (!controller.signal.aborted) setAuxError(reason.message); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ vista: view, ordem: sort, pagina: String(page), limite: String(size) });
    if (search.trim()) params.set("busca", search.trim());
    for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
    setError("");
    setLoading(true);
    const timer = window.setTimeout(() => {
      void api<ServicePage>("/servicos/pagina?" + params, { signal: controller.signal }).then((result) => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(result.total / size));
        if (page > lastPage) { setPage(lastPage); return; }
        setData(result);
        setLoading(false);
      }).catch((reason: Error) => {
        if (!controller.signal.aborted) { setError(reason.message); setLoading(false); }
      });
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [active, filters, page, reload, search, size, sort, view]);

  useEffect(() => {
    if (!active || create || preview) return;
    const keyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.ctrlKey || event.altKey || event.metaKey || target.closest("input,textarea,select,[contenteditable=true],[role=dialog]")) return;
      if (event.key === "/") { event.preventDefault(); searchField.current?.focus(); }
      if (event.key.toLowerCase() === "n" && renderCreate) { event.preventDefault(); setCreate(true); }
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [active, create, preview, renderCreate]);

  function filter(key: FilterKey, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(1);
  }
  const filterLabels: Record<FilterKey, string> = {
    cliente_id: "Cliente", responsavel_id: "Responsável", etapa: "Etapa", pendencia: "Pendência", de: "De", ate: "Até",
  };
  const activeFilters = (Object.entries(filters) as Array<[FilterKey, string]>).filter((entry) => entry[1]);
  function filterValue(key: FilterKey, value: string) {
    if (key === "cliente_id") return clients.find((item) => item.id === value)?.nome ?? value;
    if (key === "responsavel_id") return team.find((item) => item.id === value)?.nome ?? value;
    if (key === "etapa") return stages[value] ?? value;
    if (key === "pendencia") return pendingTypes[value] ?? value;
    return day(value);
  }
  const visible = (column: Column) => !hidden.includes(column);
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / size));

  return <section className="service-registry">
    <header className="registry-heading">
      <div>
        <div className="registry-title"><BriefcaseBusiness size={25} aria-hidden="true" /><h1>Serviços.</h1>{data && <span aria-label={data.cadastrados + " serviços cadastrados"}>{data.cadastrados}</span>}</div>
        <p>Gerencie e acompanhe todo o ciclo dos seus serviços.</p>
      </div>
      <div className="registry-actions">
        {onExport && <button className="secondary" onClick={() => void onExport().catch(() => {})}><Download size={16} aria-hidden="true" /> Exportar</button>}
        {renderCreate && <button className="primary" onClick={() => setCreate(true)}><Plus size={17} aria-hidden="true" /> Novo serviço</button>}
      </div>
    </header>
    <nav className="registry-tabs" aria-label="Visualizações de serviços">
      {Object.entries(views).map(([key, title]) => <button type="button" key={key} aria-current={view === key ? "true" : undefined}
        onClick={() => { setView(key as View); setPage(1); }}>
        {title}{data && <span>{data.contagens[key as View]}</span>}
      </button>)}
    </nav>
    <div className="registry-tools" ref={controls} onKeyDown={(event) => {
      const menu = (event.target as HTMLElement).closest<HTMLDetailsElement>("details[open]");
      if (event.key === "Escape" && menu) {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    }}>
      <label className="registry-search"><Search size={17} aria-hidden="true" /><input aria-label="Buscar serviços" placeholder="Buscar cliente, serviço ou código…" maxLength={200} ref={searchField}
        value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
      <details className="registry-menu">
        <summary><ListFilter size={16} aria-hidden="true" /> Filtros{activeFilters.length > 0 && <span>{activeFilters.length}</span>}</summary>
        <div className="registry-filter-fields">
          <label>Cliente<select aria-label="Filtrar cliente" value={filters.cliente_id ?? ""} onChange={(e) => filter("cliente_id", e.target.value)}><option value="">Todos</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
          <label>Etapa<select aria-label="Filtrar etapa" value={filters.etapa ?? ""} onChange={(e) => filter("etapa", e.target.value)}><option value="">Todas</option>{Object.entries(stages).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <label>Responsável<select aria-label="Filtrar responsável" value={filters.responsavel_id ?? ""} onChange={(e) => filter("responsavel_id", e.target.value)}><option value="">Todos</option>{team.map((person) => <option key={person.id} value={person.id}>{person.nome}</option>)}</select></label>
          <label>Pendência<select aria-label="Filtrar pendência" value={filters.pendencia ?? ""} onChange={(e) => filter("pendencia", e.target.value)}><option value="">Todas</option>{Object.entries(pendingTypes).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <label>Execução a partir de<input aria-label="Data inicial" type="date" value={filters.de ?? ""} onChange={(e) => filter("de", e.target.value)} /></label>
          <label>Execução até<input aria-label="Data final" type="date" value={filters.ate ?? ""} onChange={(e) => filter("ate", e.target.value)} /></label>
          {auxError && <p role="alert">{auxError}</p>}
        </div>
      </details>
      <select aria-label="Ordenar serviços" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
        <option value="recente">Mais recentes</option><option value="espera">Maior espera</option><option value="valor">Maior valor</option>
      </select>
      <details className="registry-menu registry-columns">
        <summary><Columns3 size={16} aria-hidden="true" /> Colunas</summary>
        <div>{Object.entries(columns).map(([key, label]) => <label key={key}><input type="checkbox" checked={visible(key as Column)} onChange={(e) => {
          setHidden((previous) => e.target.checked ? previous.filter((column) => column !== key) : [...previous, key as Column]);
        }} /> {label}</label>)}</div>
      </details>
    </div>
    {(activeFilters.length > 0 || search) && <div className="registry-chips" aria-label="Filtros aplicados">
      {search && <button type="button" aria-label="Remover busca" onClick={() => { setSearch(""); setPage(1); }}>Busca: {search} <X size={13} aria-hidden="true" /></button>}
      {activeFilters.map(([key, value]) => <button type="button" key={key} aria-label={"Remover filtro " + filterLabels[key]} onClick={() => filter(key, "")}>{filterLabels[key]}: {filterValue(key, value)} <X size={13} aria-hidden="true" /></button>)}
      <button type="button" className="text-button" onClick={() => { setSearch(""); setFilters({}); setPage(1); }}>Limpar filtros</button>
    </div>}
    <section className="registry-table-panel" aria-label="Registros de serviços" aria-busy={loading}>
      {loading ? <div className="registry-skeleton" role="status"><span>Carregando serviços…</span>{Array.from({length: 5}, (_, index) => <i key={index} aria-hidden="true" />)}</div>
        : error ? <div className="registry-empty" role="alert"><p>{error}</p><button className="secondary" onClick={() => setReload((n) => n + 1)}>Tentar novamente</button></div>
        : !data?.itens.length ? <div className="registry-empty" role="status"><strong>{data?.cadastrados ? "Nenhum serviço encontrado" : "Nenhum serviço cadastrado"}</strong>
          <p>{data?.cadastrados ? "Ajuste a busca ou os filtros desta visualização." : "Os serviços cadastrados aparecem nesta tabela."}</p>
          {!data?.cadastrados && renderCreate && <button className="primary" onClick={() => setCreate(true)}>Novo serviço</button>}
        </div> : <>
          <div className="registry-scroll" role="region" aria-label="Tabela de serviços" tabIndex={0}>
            <table>
              <thead><tr><th scope="col">Serviço</th>{visible("cliente") && <th scope="col">Cliente</th>}<th scope="col">Situação</th>
                {visible("pendencia") && <th scope="col">Principal pendência</th>}{visible("responsavel") && <th scope="col">Responsável</th>}
                {visible("valor") && <th scope="col" className="registry-number">Valor</th>}{visible("espera") && <th scope="col" className="registry-number" title="Dias desde a execução do serviço">Espera</th>}<th scope="col">Ações</th></tr></thead>
              <tbody>{data.itens.map((service) => <tr key={service.id} data-selected={preview?.id === service.id || undefined}>
                <th scope="row"><button className="registry-name" onClick={() => setPreview(service)}><strong>{service.titulo}</strong><small>{service.codigo}</small><span className="registry-mobile-state" aria-hidden="true">{status(service)}</span></button></th>
                {visible("cliente") && <td>{service.cliente_nome}</td>}
                <td><span className="registry-state" data-stage={statusKey(service)}>{status(service)}</span>{service.etapa === "CANCELADO" && service.faturamento_id && <small>Nota registrada</small>}</td>
                {visible("pendencia") && <td>{service.principal_pendencia ?? (service.etapa === "PENDENTE" && service.decisao === "CORRECAO" ? "Correção solicitada" : "Sem pendência aberta")}</td>}
                {visible("responsavel") && <td><span className="registry-owner"><small aria-hidden="true">{service.responsavel_nome.split(/\s+/).slice(0, 2).map((name) => name[0]).join("")}</small>{service.responsavel_nome}</span></td>}
                {visible("valor") && <td className="registry-number">{money(service.faturado_centavos ?? service.valor_centavos)}</td>}
                {visible("espera") && <td className="registry-number"><span>{service.espera_dias} d</span>{service.pendencia_vencida_prazo && <small className="registry-overdue">Prazo vencido</small>}</td>}
                <td><a
                  className="icon registry-open"
                  aria-label={"Abrir " + service.codigo}
                  href={serviceHref(service.id)}
                  onClick={(event) => followWorkspaceLink(event, () => onOpen(service.id))}
                ><ArrowUpRight size={17} aria-hidden="true" /></a></td>
              </tr>)}</tbody>
            </table>
          </div>
        </>}
      {data && !loading && !error && <footer className="registry-footer">
        <span role="status">{data.total ? ((page - 1) * size + 1) + "–" + Math.min(page * size, data.total) + " de " + data.total + " serviços" : "0 serviços encontrados"}</span>
        <label>Por página <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(1); }}><option>20</option><option>50</option><option>100</option></select></label>
        <div className="registry-actions"><button className="icon" aria-label="Página anterior" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={17} /></button>
          <span>Página {page} de {pageCount}</span><button className="icon" aria-label="Próxima página" disabled={page >= pageCount} onClick={() => setPage(page + 1)}><ChevronRight size={17} /></button></div>
      </footer>}
    </section>
    {preview && <ServicePreview service={preview} operation={operation} onClose={() => setPreview(undefined)} onOpen={() => { setPreview(undefined); onOpen(preview.id); }} />}
    {create && renderCreate?.(clients, team, () => setCreate(false), onOpen)}
  </section>;
}

function ServicePreview({ service, operation, onClose, onOpen }: { service: Service; operation: boolean; onClose: () => void; onOpen: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [detail, setDetail] = useState<Detail>();
  const [error, setError] = useState("");
  const attachmentActions = useAttachmentActions(`/servicos/${service.id}/anexos`);
  useEffect(() => {
    dialog.current?.showModal();
    const controller = new AbortController();
    void api<Detail>("/servicos/" + service.id, { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setDetail(result); })
      .catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [service.id]);
  const tasks = detail?.pendencias.filter((item) => item.situacao === "ABERTA") ?? [];
  const files = detail?.anexos.filter((item) =>
    item.situacao === "DISPONIVEL" && !attachmentActions.removed.includes(item.id)) ?? [];
  return <dialog ref={dialog} className="registry-preview" aria-label="Prévia do serviço" onClose={onClose}>
    <header><div><small>{service.codigo} · {service.cliente_nome}</small><h2>{service.titulo}</h2></div><button className="icon" aria-label="Fechar prévia" onClick={() => dialog.current?.close()}><X size={19} /></button></header>
    <dl><div><dt>Situação</dt><dd>{status(service)}</dd></div><div><dt>Responsável</dt><dd>{service.responsavel_nome}</dd></div><div><dt>Valor</dt><dd>{money(service.faturado_centavos ?? service.valor_centavos)}</dd></div>{detail && <div><dt>Executado em</dt><dd>{day(detail.executado_em)}</dd></div>}</dl>
    <section><h3>Próxima ação</h3><p>{nextAction(service)}</p></section>
    {error && <p role="alert">{error}</p>}
    {!detail && !error && <p role="status">Carregando detalhes…</p>}
    {detail && <>
      {detail.descricao && <p className="registry-description">{detail.descricao}</p>}
      <section><h3>Pendências abertas</h3>{tasks.length ? <ul>{tasks.map((task) => <li key={task.id}>{task.descricao}{task.prazo && <small>Prazo {day(task.prazo.slice(0, 10))}</small>}</li>)}</ul> : <p>Nenhuma pendência aberta.</p>}</section>
      <section><h3>Documentos ({files.length})</h3>
        {files.length ? <ul>{files.map((file) => <li key={file.id} data-attachment-removing={attachmentActions.removing === file.id || undefined}>
          <div className="registry-attachment">{file.nome}
            <AttachmentButtons file={file} actions={attachmentActions} canRemove={operation && service.etapa !== "CANCELADO"} />
          </div>
        </li>)}</ul> : <p>Nenhum arquivo disponível.</p>}
        <AttachmentDialogs actions={attachmentActions} />
      </section>
      <section><h3>Histórico recente</h3>{detail.eventos_auditoria.length ? <ul>{[...detail.eventos_auditoria].sort((a, b) => b.ocorrido_em.localeCompare(a.ocorrido_em)).slice(0, 4).map((event) => <li key={event.id}>{event.acao.toLocaleLowerCase("pt-BR").replaceAll("_", " ")}<small>{day(event.ocorrido_em)}</small></li>)}</ul> : <p>Nenhum evento disponível.</p>}</section>
    </>}
    <footer className="registry-actions"><button className="primary" onClick={onOpen}>Abrir detalhes completos <ArrowUpRight size={16} aria-hidden="true" /></button></footer>
  </dialog>;
}
