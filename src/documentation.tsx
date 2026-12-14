import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check, Download, FileText, Paperclip, Search, Upload, X } from "lucide-react";
import { api, companyHeaders, day, post, today } from "./api";
import "./styles/documentation.css";

type Requirement = {
  id: string;
  descricao: string;
  situacao: "ABERTA" | "RESOLVIDA";
  responsavel: string;
  prazo: string | null;
  obrigatoria: boolean;
  criada_em: string | null;
};
type Service = {
  id: string;
  codigo: string;
  titulo: string;
  cliente_nome: string;
  responsavel_nome: string;
  executado_em: string;
  etapa: string;
  requisitos: Requirement[];
  arquivos: number;
  formatos: string[];
};
type Attachment = { id: string; nome: string; tipo_validado: string; situacao: string; criado_em: string; tamanho_bytes: number };
type Detail = {
  descricao: string;
  anexos: Attachment[];
  evidencias_pendencia: Array<{ anexo_id: string; pendencia_id: string }>;
  anexos_versao: Array<{ anexo_id: string; versao_id: string }>;
  versoes_servico: Array<{ id: string; numero: number }>;
  respostas_aceite: Array<{ versao_id: string; motivo_correcao?: string }>;
};
type Tab = "pending" | "files" | "resolved";
const tabs: Record<Tab, string> = { pending: "Pendências", files: "Todos os documentos", resolved: "Regularizados" };
const formats: Record<string, string> = { "application/pdf": "PDF", "image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WebP" };
const stages: Record<string, string> = { PENDENTE: "Em conferência", LIBERADO: "Liberado para faturar", FATURADO: "Faturado", CANCELADO: "Cancelado" };

function uploadFile(path: string, file: File, progress: (value: number) => void) {
  return new Promise<{ id: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api" + path);
    for (const [name, value] of Object.entries(companyHeaders())) {
      xhr.setRequestHeader(name, value);
    }
    xhr.responseType = "json";
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) progress(Math.round(event.loaded / event.total * 100));
    };
    xhr.onerror = () => reject(new Error("Conexão interrompida durante o envio."));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response?.id) resolve(xhr.response);
      else reject(new Error(xhr.response?.message ?? "Não foi possível enviar o documento."));
    };
    const body = new FormData();
    body.append("file", file);
    xhr.send(body);
  });
}

export function Documentation({ active, operation, financial, onExport, onOpen }: {
  active: boolean;
  operation: boolean;
  financial: boolean;
  onExport?: () => Promise<void>;
  onOpen: (id: string) => void;
}) {
  const [services, setServices] = useState<Service[]>();
  const [tab, setTab] = useState<Tab>("pending");
  const [selection, setSelection] = useState("");
  const [mobileDetail, setMobileDetail] = useState(false);
  const [search, setSearch] = useState("");
  const [client, setClient] = useState("");
  const [owner, setOwner] = useState("");
  const [format, setFormat] = useState("");
  const [stage, setStage] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [order, setOrder] = useState("priority");
  const [revision, refresh] = useState(0);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [editor, setEditor] = useState(0);
  const [attach, setAttach] = useState(false);
  const [uploadService, setUploadService] = useState("");
  const chooser = useRef<HTMLDialogElement>(null);
  const listTrigger = useRef<HTMLButtonElement | null>(null);
  const details = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    setError("");
    void api<Service[]>("/documentacao", { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setServices(data);
    }).catch((reason: Error) => {
      if (!controller.signal.aborted) setError(reason.message);
    });
    return () => controller.abort();
  }, [active, revision]);

  const records = services ?? [];
  const open = (service: Service) => service.etapa === "CANCELADO" ? [] : service.requisitos.filter((item) => item.situacao === "ABERTA");
  const counts = {
    pending: records.reduce((total, service) => total + open(service).length, 0),
    files: records.reduce((total, service) => total + service.arquivos, 0),
    resolved: records.reduce((total, service) => total + service.requisitos.filter((item) => item.situacao === "RESOLVIDA").length, 0),
  };
  const query = search.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{M}/gu, "");
  const rows = records.filter((service) => {
    const match = [service.codigo, service.titulo, service.cliente_nome].join(" ").toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{M}/gu, "");
    return match.includes(query) && (!client || service.cliente_nome === client)
      && (!owner || service.responsavel_nome === owner || service.requisitos.some((item) => item.responsavel === owner))
      && (!format || service.formatos.includes(format)) && (!stage || service.etapa === stage)
      && (!from || service.executado_em >= from) && (!to || service.executado_em <= to)
      && (tab === "pending" ? open(service).length : tab === "files" ? service.arquivos : service.requisitos.some((item) => item.situacao === "RESOLVIDA"));
  });
  rows.sort((a, b) => {
    if (order === "priority" && tab === "pending") {
      const first = open(a)[0];
      const second = open(b)[0];
      return Number(second.obrigatoria) - Number(first.obrigatoria)
        || (first.prazo ?? "9999").localeCompare(second.prazo ?? "9999")
        || (first.criada_em ?? a.executado_em).localeCompare(second.criada_em ?? b.executado_em);
    }
    return (open(a)[0]?.criada_em ?? a.executado_em).localeCompare(open(b)[0]?.criada_em ?? b.executado_em);
  });
  const selected = rows.find((service) => service.id === selection) ?? (attach || dirty ? records.find((service) => service.id === selection) : undefined) ?? rows[0];
  const canSwitch = () => !working && (!dirty || window.confirm("Descartar as alterações não enviadas?"));

  function chooseTab(value: Tab) {
    if (tab === value || !canSwitch()) return;
    setTab(value);
    setSelection("");
    setAttach(false);
    setEditor((value) => value + 1);
    setDirty(false);
    setMobileDetail(false);
  }

  function chooseService(id: string, upload: boolean) {
    if (!canSwitch()) return;
    setSelection(id);
    setAttach(upload);
    setEditor((value) => value + 1);
    setDirty(false);
    setMobileDetail(true);
    requestAnimationFrame(() => details.current?.focus());
  }

  const uploadable = records.filter((service) => service.etapa !== "CANCELADO");
  return (
    <section className="documentation" data-mobile-detail={mobileDetail && Boolean(selected)}>
      <header className="doc-heading">
        <div><h1>Documentação<span>.</span></h1><p>Gerencie evidências, acompanhe documentos e regularize pendências dos serviços.</p></div>
        <div className="doc-actions">
          {onExport && <button className="secondary" onClick={() => void onExport().catch(() => {})}><Download size={16} aria-hidden="true" /> Exportar</button>}
          {operation && <button className="primary" disabled={working || !uploadable.length} onClick={() => {
            setUploadService(selected && selected.etapa !== "CANCELADO" ? selected.id : "");
            chooser.current?.showModal();
          }}><Paperclip size={16} aria-hidden="true" /> Anexar documento</button>}
        </div>
      </header>
      <div className="doc-summary" aria-label="Resumo documental">
        {(["pending", "files", "resolved"] as const).map((key) => (
          <button key={key} type="button" onClick={() => chooseTab(key)} aria-pressed={tab === key}>
            <span>{key === "pending" ? "Requisitos pendentes" : key === "files" ? "Arquivos disponíveis" : "Requisitos regularizados"}</span>
            <strong>{services ? counts[key] : "—"}</strong>
          </button>
        ))}
      </div>
      <nav className="doc-tabs" aria-label="Categorias documentais">
        {Object.entries(tabs).map(([key, label]) => <button key={key} type="button" aria-current={tab === key ? "true" : undefined} onClick={() => chooseTab(key as Tab)}>
          {label} <small>{services ? counts[key as Tab] : "—"}</small>
        </button>)}
      </nav>
      {error && <p role="alert" className="alert error">{error} <button className="secondary" onClick={() => refresh((value) => value + 1)}>Tentar novamente</button></p>}
      {notice && <p className="doc-feedback" role="status">{notice}</p>}
      {!services && !error && <p className="doc-feedback" role="status">Carregando documentação…</p>}
      {services && <div className="doc-split">
        <section className="doc-list" aria-label="Serviços">
          <div className="doc-controls">
            <label className="doc-search"><Search size={16} aria-hidden="true" /><input aria-label="Buscar serviço ou cliente" placeholder="Buscar serviço ou cliente…" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
            <details><summary>Filtros e ordenação</summary>
              <div className="doc-filters">
                <label>Cliente<select value={client} onChange={(e) => setClient(e.target.value)}><option value="">Todos</option>{[...new Set(records.map((s) => s.cliente_nome))].sort().map((name) => <option key={name}>{name}</option>)}</select></label>
                <label>Responsável<select value={owner} onChange={(e) => setOwner(e.target.value)}><option value="">Todos</option>{[...new Set(records.flatMap((s) => [s.responsavel_nome, ...s.requisitos.map((r) => r.responsavel)]))].sort().map((name) => <option key={name}>{name}</option>)}</select></label>
                <label>Situação do serviço<select value={stage} onChange={(e) => setStage(e.target.value)}><option value="">Todas</option>{Object.entries(stages).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
                <label>Formato do arquivo<select value={format} onChange={(e) => setFormat(e.target.value)}><option value="">Todos</option>{Object.entries(formats).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
                <label>Executado a partir de<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
                <label>Executado até<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
                <label>Ordenar por<select value={order} onChange={(e) => setOrder(e.target.value)}><option value="priority">Prioridade</option><option value="age">Mais tempo em espera</option></select></label>
                <button className="secondary" onClick={() => { setClient(""); setOwner(""); setFormat(""); setStage(""); setFrom(""); setTo(""); setOrder("priority"); }}>Limpar filtros</button>
              </div>
            </details>
          </div>
          <h2>{rows.length} {rows.length === 1 ? "serviço" : "serviços"}</h2>
          {!rows.length && <p className="doc-feedback" role="status">Nenhum serviço nesta seleção.</p>}
          <ul>
            {rows.map((service) => {
              const pending = open(service)[0];
              const days = pending?.criada_em ? Math.max(0, Math.floor((Date.now() - Date.parse(pending.criada_em)) / 86400000)) : null;
              const overdue = pending?.prazo && pending.prazo < today()
                ? Math.round((Date.parse(today()) - Date.parse(pending.prazo)) / 86400000) : null;
              return <li key={service.id}>
                <button type="button" aria-pressed={selected?.id === service.id} onClick={(e) => { listTrigger.current = e.currentTarget; chooseService(service.id, false); }}>
                  <FileText size={19} aria-hidden="true" />
                  <span><strong>{service.cliente_nome}</strong><small>{service.codigo} · {service.titulo}</small>
                    {pending && <span className="doc-pending">{pending.descricao}</span>}
                    <small>{pending?.responsavel ?? service.responsavel_nome} · {stages[service.etapa]}</small></span>
                  {overdue !== null ? <small className="doc-late">{overdue} {overdue === 1 ? "dia" : "dias"} de atraso</small>
                    : days !== null && <small className="doc-wait">{days} {days === 1 ? "dia" : "dias"} em espera</small>}
                </button>
              </li>;
            })}
          </ul>
        </section>
        <section className="doc-detail" aria-label="Central documental do serviço">
          <button className="secondary doc-back" onClick={() => {
            setMobileDetail(false);
            requestAnimationFrame(() => listTrigger.current?.focus({ preventScroll: true }));
          }}><ArrowLeft size={16} aria-hidden="true" /> Voltar à lista</button>
          {selected ? <DocumentDetail key={selected.id + ":" + editor} service={selected} revision={revision} visible={active} heading={details}
            attach={attach} operation={operation} financial={financial} setWorking={setWorking}
            setDirty={(value) => { if (value) setSelection(selected.id); setDirty(value); }}
            onOpen={() => { if (canSwitch()) onOpen(selected.id); }}
            onSuccess={(message) => { setNotice(message); refresh((value) => value + 1); }}
          /> : <p className="doc-feedback">Selecione um serviço para consultar a documentação.</p>}
        </section>
      </div>}
      <dialog ref={chooser} className="doc-dialog" aria-label="Escolher serviço">
        <form onSubmit={(event) => {
          event.preventDefault();
          if (!uploadService) return;
          chooseService(uploadService, true);
          chooser.current?.close();
        }}>
          <header><h2>Anexar documento</h2><button type="button" className="icon" aria-label="Fechar" onClick={() => chooser.current?.close()}><X size={18} /></button></header>
          <label>Serviço<select required value={uploadService} onChange={(e) => setUploadService(e.target.value)}><option value="">Selecione um serviço</option>{uploadable.map((s) => <option key={s.id} value={s.id}>{s.codigo} · {s.cliente_nome} · {s.titulo}</option>)}</select></label>
          <div className="doc-actions"><button className="primary" disabled={!uploadService}>Continuar</button></div>
        </form>
      </dialog>
    </section>
  );
}

function DocumentDetail({ service, heading, revision, visible, attach, operation, financial, onOpen, onSuccess, setWorking, setDirty }: {
  service: Service;
  heading: React.RefObject<HTMLHeadingElement | null>;
  revision: number;
  visible: boolean;
  attach: boolean;
  operation: boolean;
  financial: boolean;
  onOpen: () => void;
  onSuccess: (message: string) => void;
  setWorking: (busy: boolean) => void;
  setDirty: (dirty: boolean) => void;
}) {
  const [detail, setDetail] = useState<Detail>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState<File>();
  const [requirementId, setRequirementId] = useState("");
  const [evidence, setEvidence] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number>();
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<{ file: Attachment; url: string }>();
  const modal = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const uploadAnchor = useRef<HTMLDivElement>(null);
  const locked = useRef(false);
  const viewController = useRef<AbortController | null>(null);
  const path = "/servicos/" + service.id;
  const available = detail?.anexos.filter((a) => a.situacao === "DISPONIVEL") ?? [];
  const active = service.etapa !== "CANCELADO";
  const canUpload = operation && active;
  const canResolve = (item: Requirement) =>
    (operation || financial) && active && (service.etapa !== "FATURADO" || !item.obrigatoria);
  const selectedRequirement = service.requisitos.find((r) => r.id === requirementId && r.situacao === "ABERTA");

  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    setLoading(true);
    void api<Detail>(path, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setDetail(data);
    }).catch((e: Error) => {
      if (!controller.signal.aborted) { setError(e.message); setDetail(undefined); }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [path, revision, visible]);

  useEffect(() => {
    if (attach && canUpload) uploadAnchor.current?.scrollIntoView({ block: "nearest" });
  }, [attach, canUpload]);
  useEffect(() => () => viewController.current?.abort(), []);
  useEffect(() => {
    if (!preview) return;
    modal.current?.showModal();
    return () => URL.revokeObjectURL(preview.url);
  }, [preview]);

  function chooseFile(value?: File) {
    if (busy || !canUpload || !value) return;
    if (value.size > 20 * 1024 * 1024 || (value.type && !formats[value.type])) {
      setError("Escolha PDF, JPEG, PNG ou WebP de até 20 MB.");
      return;
    }
    setError("");
    setFile(value);
    setDirty(true);
  }

  async function run(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setWorking(true);
    setError("");
    try { await action(); }
    catch (e) { setError((e as Error).message); }
    finally { locked.current = false; setBusy(false); setWorking(false); }
  }

  function send() {
    if (!file || !canUpload) return;
    void run(async () => {
      setProgress(0);
      try {
        const result = await uploadFile(path + "/anexos", file, setProgress);
        setFile(undefined);
        if (input.current) input.current.value = "";
        if (selectedRequirement) setEvidence(result.id);
        setDirty(Boolean(selectedRequirement));
        onSuccess(selectedRequirement ? "Arquivo enviado. Confirme a resolução para vinculá-lo como evidência da pendência." : "Documento anexado ao serviço.");
      } finally { setProgress(undefined); }
    });
  }

  function resolve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedRequirement || !canResolve(selectedRequirement) || file) return;
    void run(async () => {
      await post(path + "/pendencias/" + selectedRequirement.id, {
        acao: "RESOLVER", justificativa: reason, anexo_ids: evidence ? [evidence] : [],
      });
      setRequirementId("");
      setReason("");
      setEvidence("");
      setDirty(false);
      onSuccess("Pendência documental regularizada.");
    });
  }

  async function view(attachment: Attachment) {
    viewController.current?.abort();
    const controller = new AbortController();
    viewController.current = controller;
    setError("");
    try {
      const response = await fetch("/api" + path + "/anexos/" + attachment.id, {
        signal: controller.signal, headers: companyHeaders(),
      });
      if (!response.ok) throw new Error("Não foi possível abrir o arquivo privado.");
      const blob = await response.blob();
      if (!controller.signal.aborted) setPreview({ file: attachment, url: URL.createObjectURL(blob) });
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message);
    }
  }

  return <>
    <header className="doc-item"><small>{service.codigo} / DOCUMENTAÇÃO</small><h2 ref={heading} tabIndex={-1}>{service.cliente_nome}</h2><p>{service.titulo}</p>
      <span>{stages[service.etapa]} · {service.responsavel_nome}</span>
    </header>
    {error && <p className="alert error" role="alert">{error}</p>}
    {loading && <p className="doc-feedback" role="status">Carregando detalhes…</p>}
    {detail && <>
      <p>{detail.descricao}</p>
      <section className="doc-section">
        <h3>Checklist documental</h3>
        {service.requisitos.length ? <>
          <p>{service.requisitos.filter((r) => r.situacao === "RESOLVIDA").length} de {service.requisitos.length} requisitos regularizados</p>
          <ul>{service.requisitos.map((item) => <li key={item.id} className="doc-requirement" data-state={item.situacao}>
            {item.situacao === "RESOLVIDA" ? <Check size={18} aria-hidden="true" /> : <FileText size={18} aria-hidden="true" />}
            <div><strong>{item.descricao}</strong><small>{item.situacao === "RESOLVIDA" ? "Regularizado" : item.prazo && item.prazo < today() ? "Pendente · prazo vencido" : "Pendente"}{item.obrigatoria ? " · Obrigatório" : ""}</small><small>{item.responsavel}{item.prazo ? " · Prazo " + day(item.prazo) : ""}</small></div>
            {canResolve(item) && item.situacao === "ABERTA" && <button type="button" className="text-button" disabled={busy || loading} onClick={() => {
              if ((file || reason || evidence) && !window.confirm("Descartar os dados em edição deste requisito?")) return;
              setRequirementId(item.id); setEvidence(""); setReason(""); setFile(undefined);
              if (input.current) input.current.value = "";
              setDirty(false);
            }}>{requirementId === item.id ? "Em edição" : "Tratar pendência"}</button>}
          </li>)}</ul>
        </> : <p>Nenhum requisito documental registrado.</p>}
      </section>
      <section className="doc-section">
        <h3>Arquivos do serviço <small>{available.length}</small></h3>
        {available.length ? <ul>{available.map((a) => {
          const related = detail.evidencias_pendencia.filter((item) => item.anexo_id === a.id).map((item) => service.requisitos.find((r) => r.id === item.pendencia_id)?.descricao).filter(Boolean);
          return <li className="doc-attachment" key={a.id}>
            <FileText size={17} aria-hidden="true" /><span><strong>{a.nome}</strong><small>{formats[a.tipo_validado]} · {day(a.criado_em)}</small>
              {related.length > 0 && <small>Evidência de {related.join(", ")}</small>}</span>
            <button className="text-button" onClick={() => void view(a)}>Visualizar<span className="doc-visually-hidden"> {a.nome}</span></button>
          </li>;
        })}</ul> : <p>Nenhum arquivo disponível.</p>}
        {canUpload && <div className="doc-upload" ref={uploadAnchor} data-dragging={dragging}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0]); }}>
          <label><Upload size={18} aria-hidden="true" /> Selecionar arquivo
            <input ref={input} type="file" className="doc-visually-hidden" accept={Object.keys(formats).join(",")} disabled={busy} onChange={(event) => chooseFile(event.target.files?.[0])} />
          </label>
          <small>{file ? file.name : "Arraste um PDF, JPEG, PNG ou WebP de até 20 MB."}</small>
          {file && <button type="button" className="text-button" disabled={busy} onClick={() => { setFile(undefined); if (input.current) input.current.value = ""; setDirty(Boolean(reason || evidence)); }}>Remover</button>}
          <button className="primary" disabled={!file || busy || loading} onClick={send}>Enviar documento</button>
          {progress !== undefined && <div className="doc-progress" role="status"><progress value={progress} max={100} aria-label="Progresso do envio" />{progress === 100 ? "Validando o arquivo…" : "Enviando " + progress + "%"}</div>}
        </div>}
      </section>
      {selectedRequirement && canResolve(selectedRequirement) && <form className="doc-resolution" onSubmit={resolve}>
        <h3>Regularizar requisito</h3><p>{selectedRequirement.descricao}</p>
        <label>Arquivo como evidência<select value={evidence} onChange={(event) => { setEvidence(event.target.value); setDirty(true); }} disabled={busy || loading}>
          <option value="">Sem arquivo vinculado</option>{available.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select></label>
        <label>Justificativa<textarea required maxLength={4000} value={reason} disabled={busy} onChange={(event) => { setReason(event.target.value); setDirty(true); }} /></label>
        <div className="doc-actions"><button type="button" className="secondary" disabled={busy} onClick={() => {
          if ((reason || evidence) && !window.confirm("Descartar a resolução em edição?")) return;
          setRequirementId(""); setReason(""); setEvidence(""); setDirty(Boolean(file));
        }}>Cancelar</button><button className="primary" disabled={busy || loading || Boolean(file)}>Confirmar regularização</button></div>
      </form>}
    </>}
    <footer className="doc-actions"><button className="secondary" disabled={busy} onClick={onOpen}>Ver serviço completo</button></footer>
    <dialog ref={modal} className="doc-dialog doc-viewer" aria-label="Visualização do documento" onClose={() => setPreview(undefined)}>
      {preview && <>
        <header><h2>{preview.file.nome}</h2><button className="icon" aria-label="Fechar visualização" onClick={() => modal.current?.close()}><X size={18} /></button></header>
        <div className="doc-viewer-meta">
          <small>{formats[preview.file.tipo_validado]} · {Math.ceil(preview.file.tamanho_bytes / 1024)} KB · {day(preview.file.criado_em)}</small>
          <a className="secondary" href={preview.url} download={preview.file.nome}><Download size={16} aria-hidden="true" /> Baixar</a>
        </div>
        {preview.file.tipo_validado === "application/pdf"
          ? <iframe title={preview.file.nome} src={preview.url} />
          : <img src={preview.url} alt={preview.file.nome} />}
        {detail && (() => {
          const versions = detail.anexos_versao.filter((version) => version.anexo_id === preview.file.id);
          return versions.length > 0 && <details><summary>Vínculos com versões do serviço</summary><ul>{versions.map((version) => {
            const record = detail.versoes_servico.find((v) => v.id === version.versao_id);
            const correction = detail.respostas_aceite.find((r) => r.versao_id === version.versao_id)?.motivo_correcao;
            return <li key={version.versao_id}>Versão {record?.numero ?? "—"}{correction ? " · Ajuste solicitado para a versão: " + correction : ""}</li>;
          })}</ul></details>;
        })()}
      </>}
    </dialog>
  </>;
}
