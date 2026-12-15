import { useEffect, useRef, useState } from "react";
import { Mail, RefreshCw } from "lucide-react";
import { api, ApiError, day, post } from "./api";
import "./styles/email-integration.css";

type Provider = "gmail" | "outlook";
type Mailbox = { id: string; provider: Provider; address: string };
type Connection = { mailbox: Mailbox | null; providers: Record<Provider, boolean> };
type Status = "sending" | "accepted" | "rejected" | "uncertain";
const providers = { gmail: "Gmail", outlook: "Outlook" } as const;
const statusLabels: Record<Status, string> = {
  sending: "Enviando e-mail…",
  accepted: "E-mail aceito pelo provedor.",
  rejected: "O provedor recusou o envio. Confira a conexão e tente novamente.",
  uncertain: "O envio ficou sem confirmação. Confira a pasta Enviados da caixa conectada antes de tentar em outra conversa.",
};
const callbackMessages: Record<string, string> = {
  "#email-connected": "Caixa de e-mail conectada.",
  "#email-error": "Não foi possível conectar a caixa. Confira as permissões, reconecte a mesma conta ou desconecte a anterior para trocar.",
  "#email-cancelled": "Conexão cancelada no provedor.",
};

export function EmailIntegrationSettings() {
  const [connection, setConnection] = useState<Connection>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice] = useState(() => callbackMessages[location.hash] ?? "");
  const [reload, setReload] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    if (callbackMessages[location.hash]) history.replaceState(history.state, "", location.pathname + location.search);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    api<Connection>("/email/connection", { signal: controller.signal }).then(setConnection).catch((err: Error) => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [reload]);

  async function change(provider?: Provider) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (provider) {
        const result = await post("/email/connection", { provider });
        location.assign(result.url);
        return;
      }
      await api("/email/connection", { method: "DELETE" });
      setConnection((current) => current && { ...current, mailbox: null });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return <section className="panel email-panel" aria-labelledby="email-integrations-heading">
    <h2 id="email-integrations-heading">Caixa de e-mail da empresa</h2>
    <p className="muted">Use uma caixa operacional para enviar links de revisão e responder clientes nas fichas de serviço.</p>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert" className="alert error">{error}</p>}
    {!connection && (error
      ? <button className="secondary" onClick={() => { setError(""); setReload((count) => count + 1); }}>Tentar novamente</button>
      : <p role="status">Carregando conexão…</p>)}
    {connection?.mailbox && <div className="email-account">
      <p><strong>{providers[connection.mailbox.provider]}</strong> <span>{connection.mailbox.address}</span></p>
      <div className="heading-actions">
        <button className="secondary" disabled={busy || !connection.providers[connection.mailbox.provider]}
          onClick={() => void change(connection.mailbox?.provider)}>Reconectar conta</button>
        <button className="text-button" disabled={busy} onClick={() => void change()}>Desconectar e-mail</button>
      </div>
    </div>}
    {connection && !connection.mailbox && <>
      <div className="heading-actions">
        {Object.entries(providers).map(([provider, name]) => (
          <button key={provider} className="secondary" type="button" disabled={busy || !connection.providers[provider as Provider]}
            onClick={() => void change(provider as Provider)}><Mail size={16} aria-hidden="true" /> Conectar {name}</button>
        ))}
      </div>
      {(!connection.providers.gmail || !connection.providers.outlook) && <p className="muted">
        {Object.values(connection.providers).some(Boolean)
          ? "O outro provedor aguarda configuração do ambiente."
          : "Gmail e Outlook aguardam configuração no ambiente da Silevra."}
      </p>}
    </>}
  </section>;
}

export function ReviewEmail({ serviceId, requestId, recipient, reviewUrl, onAccepted }: {
  serviceId: string; requestId: string; recipient: string; reviewUrl: string; onAccepted: () => void;
}) {
  const [connection, setConnection] = useState<Connection>();
  const [status, setStatus] = useState<Status>();
  const [error, setError] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    api<Connection>("/email/connection", { signal: controller.signal }).then(setConnection).catch((err: Error) => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, []);
  async function send() {
    if (lock.current) return;
    const token = new URL(reviewUrl).pathname.split("/").at(-1);
    lock.current = true;
    setError("");
    setStatus("sending");
    try {
      const result = await post(`/servicos/${serviceId}/revisao/email`, { requestId, token, recipient });
      setStatus(result.status);
      if (result.status === "accepted") onAccepted();
    } catch (err) {
      setError((err as Error).message);
      setStatus(undefined);
    } finally {
      lock.current = false;
    }
  }
  return <div className="email-panel">
    {error && <p role="alert" className="alert error">{error}</p>}
    {connection && !connection.mailbox && <p className="muted">Uma caixa precisa estar conectada em Configurações → Integrações para enviar por e-mail.</p>}
    {connection?.mailbox && <>
      <p className="muted">De {connection.mailbox.address} para {recipient}.</p>
      <button type="button" className="secondary" disabled={Boolean(status && status !== "rejected")}
        onClick={() => void send()}><Mail size={16} aria-hidden="true" /> Enviar por e-mail</button>
    </>}
    {status && <p role={status === "rejected" || status === "uncertain" ? "alert" : "status"}>{statusLabels[status]}</p>}
  </div>;
}

type Thread = { id: string; recipient: string; subject: string; available: boolean; status: Status };
type EmailMessage = { id: string; incoming: boolean; from: string; text: string; date: string; canReply: boolean };
type ThreadList = { mailbox: Mailbox | null; threads: Thread[] };

export function ServiceCommunications({ serviceId, canSend }: { serviceId: string; canSend: boolean }) {
  const [list, setList] = useState<ThreadList>();
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const endpoint = `/servicos/${serviceId}/email`;
  const thread = list?.threads.find((item) => item.id === selected) ?? list?.threads[0];
  useEffect(() => {
    const controller = new AbortController();
    api<ThreadList>(endpoint, { signal: controller.signal }).then((result) => {
      setList(result);
      setError("");
    }).catch((err: Error) => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [endpoint, reload]);
  return <section className="record-section email-panel" aria-labelledby="service-email-heading">
    <div className="section-heading">
      <h2 id="service-email-heading">Comunicações</h2>
      <button className="text-button" type="button" onClick={() => setReload((count) => count + 1)}>
        <RefreshCw size={15} aria-hidden="true" /> Atualizar mensagens
      </button>
    </div>
    {error && <p role="alert" className="alert error">{error}</p>}
    {!list && !error && <p role="status">Carregando conversas…</p>}
    {list && list.threads.length === 0 && <p className="muted">Os e-mails enviados ao cliente pelo link de revisão aparecem aqui.</p>}
    {list && !list.mailbox && <p className="muted">Conecte a caixa em Configurações → Integrações para consultar e responder mensagens.</p>}
    {thread && <>
      <label className="field"><span>Conversa de e-mail</span>
        <select value={thread.id} onChange={(event) => setSelected(event.target.value)}>
          {list?.threads.map((item) => <option key={item.id} value={item.id}>{item.subject} · {item.recipient}</option>)}
        </select>
      </label>
      {thread.available
        ? <EmailConversation key={thread.id} endpoint={`${endpoint}/${thread.id}`} thread={thread} reload={reload} canSend={canSend} />
        : <p role="status">{thread.status === "accepted" ? "Reconecte a caixa original para abrir esta conversa." : statusLabels[thread.status]}</p>}
    </>}
  </section>;
}

function EmailConversation({ endpoint, thread, reload, canSend }: { endpoint: string; thread: Thread; reload: number; canSend: boolean }) {
  const [messages, setMessages] = useState<EmailMessage[]>();
  const [text, setText] = useState("");
  const [target, setTarget] = useState<EmailMessage>();
  const [status, setStatus] = useState<Status>();
  const [readError, setReadError] = useState("");
  const [sendError, setSendError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const sendLock = useRef(false);
  const requestId = useRef<string | undefined>(undefined);
  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    async function load() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const result = await api<{ messages: EmailMessage[] }>(endpoint, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setMessages(result.messages);
          setReadError("");
        }
      } catch (err) {
        if (!controller.signal.aborted) setReadError((err as Error).message);
      } finally {
        loading = false;
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [endpoint, reload, refresh]);
  async function send() {
    if (!canSend || !target || sendLock.current || !text.trim()) return;
    sendLock.current = true;
    setStatus("sending");
    setSendError("");
    try {
      requestId.current ??= crypto.randomUUID();
      const result = await post(endpoint, { requestId: requestId.current, messageId: target.id, text });
      setStatus(result.status);
      if (result.status === "accepted") {
        setText("");
        setTarget(undefined);
        requestId.current = undefined;
        setRefresh((count) => count + 1);
      }
    } catch (err) {
      setSendError((err as Error).message);
      setStatus(err instanceof ApiError && err.status < 500 ? undefined : "uncertain");
    } finally {
      sendLock.current = false;
    }
  }
  const blocked = status === "sending" || status === "uncertain";
  return <>
    {readError && <p role="alert" className="alert error">{readError}</p>}
    {!messages && !readError && <p role="status">Carregando mensagens…</p>}
    {messages?.length === 0 && <p className="muted">Aguardando a conversa aparecer na caixa conectada.</p>}
    {Boolean(messages?.length) && <ol className="email-message-list">
      {messages?.map((message) => <li key={message.id}>
        <div className="email-message-heading">
          <strong>{message.incoming ? message.from : "Equipe · " + message.from}</strong>
          {message.date && <time dateTime={message.date}>{day(message.date)}</time>}
        </div>
        <p className="email-message-body">{message.text || "Mensagem sem texto."}</p>
        {canSend && message.canReply && <button className="text-button" type="button" disabled={blocked} onClick={() => {
          setTarget(message);
          setStatus(undefined);
          requestId.current = undefined;
        }}>Responder</button>}
      </li>)}
    </ol>}
    {target && canSend && <form className="email-panel" onSubmit={(event) => { event.preventDefault(); void send(); }}>
      <label className="field"><span>Resposta para {thread.recipient}</span>
        <textarea required rows={5} maxLength={16000} value={text} disabled={blocked} onChange={(event) => setText(event.target.value)} />
      </label>
      <div className="heading-actions">
        <button className="primary" type="submit" disabled={blocked || !text.trim()}>Enviar resposta</button>
        <button className="text-button" type="button" disabled={blocked} onClick={() => { setTarget(undefined); setText(""); requestId.current = undefined; }}>Cancelar resposta</button>
      </div>
    </form>}
    {sendError && <p role="alert" className="alert error">{sendError}</p>}
    {status && <p role={status === "rejected" || status === "uncertain" ? "alert" : "status"}>{statusLabels[status]}</p>}
  </>;
}
