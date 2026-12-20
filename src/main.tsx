import { SubscriptionCard } from "./subscription-card";
import React, {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ListTodo,
  ListFilter,
  ArrowDownWideNarrow,
  ChartColumn,
  BriefcaseBusiness,
  Users,
  Building2,
  Coffee,
  HeartPulse,
  ShoppingCart,
  Store,
  GraduationCap,
  Hotel,
  Utensils,
  Factory,
  Warehouse,
  Dumbbell,
  Banknote,
  ClipboardCheck,
  Handshake,
  UserRound,
  CreditCard,
  Settings,
  ArrowUpRight,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Download,
  Upload,
  Check,
  Clock,
  FileText,
  LogOut,
  Link as LinkIcon,
  Paperclip,
  Mail,
  Menu,
  X,
} from "lucide-react";
import {
  activateCompany,
  api,
  ApiError,
  cents,
  clearCompanySelection,
  companyHeaders,
  companyPreference,
  day,
  money,
  patch,
  post,
  switchCompany,
  today,
} from "./api";
import { AuthLayout, Logo, PasswordField } from "./auth-design";
import { PendingNotices } from "./pending-notices";
import { OperationsReport } from "./operations-pages";
import { ReviewWhatsApp } from "./review-whatsapp";
import { AttachmentButtons, AttachmentDialogs, useAttachmentActions, type AttachmentFile } from "./attachment-actions";
import { EmailIntegrationSettings, ReviewEmail, ServiceCommunications } from "./email-integration";
import {
  followWorkspaceLink, readWorkspaceRoute, settingsSections, workspaceHref, workspacePages,
  type ServiceSection, type SettingsSection, type WorkspacePage, type WorkspaceRoute,
} from "./workspace-routes";
import { WorkQueue } from "./work-queue";
import { Documentation } from "./documentation";
import { ServiceWorkspace } from "./service-workspace";
import "./styles/service-detail.css";
import {
  StatusBadge as Badge,
  KpiCard as Metric,
  readTheme,
  ThemeToggle,
} from "./design-system";
import "./styles/tokens.css";
import "./styles/components.css";
import "./style.css";
import "./styles/application.css";
import "./styles/overview.css";
import "./styles/foundation.css";
import "./styles/overview-redesign.css";
type Row = Record<string, any>;
const statusNames: Row = {
  PENDENTE: "Em conferência",
  LIBERADO: "Pronto p/ faturar",
  FATURADO: "Faturado",
  CANCELADO: "Cancelado",
  APROVADO: "Aprovado",
  CORRECAO: "Correção solicitada",
};
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {React.isValidElement(children)
        ? React.cloneElement(
            children as React.ReactElement<{ "aria-label"?: string }>,
            { "aria-label": label },
          )
        : children}
    </label>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <BriefcaseBusiness size={30} />
      <p>{children}</p>
    </div>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current
      ?.querySelector<HTMLElement>("button,input,select,textarea,a[href]")
      ?.focus();
    return () => previous?.focus();
  }, []);
  return (
    <div className="overlay" onClick={close}>
      <section
        role="dialog"
        ref={dialog}
        aria-modal="true"
        aria-label={title}
        className="modal"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
          if (e.key === "Tab") {
            const controls = Array.from(
              dialog.current?.querySelectorAll<HTMLElement>(
                "button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]",
              ) ?? [],
            );
            const first = controls[0];
            const last = controls.at(-1);
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last?.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <header>
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Fechar">
            <X />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
function App() {
  const [me, setMe] = useState<Row | null>(null),
    [loading, setLoading] = useState(true),
    [sessionError, setSessionError] = useState<Error | null>(null),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [urlRoute, setUrlRoute] = useState(() => readWorkspaceRoute(new URL(location.href))),
    [mobile, setMobile] = useState(false),
    [globalQuery, setGlobalQuery] = useState(urlRoute.search ?? "");
  const queueFilters = useRef<Record<string, Row>>({});
  const [queueRevision, setQueueRevision] = useState<string | null>(null);
  const globalSearch = useRef<HTMLInputElement>(null);
  const mobileMenu = useRef<HTMLButtonElement>(null);
  const workspaceNav = useRef<HTMLElement>(null);
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        globalSearch.current?.focus();
      }
      if (event.key === "Escape" && mobile) {
        setMobile(false);
        mobileMenu.current?.focus();
      }
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [mobile]);
  useEffect(() => {
    if (mobile) {
      const navigation = workspaceNav.current;
      (navigation?.querySelector<HTMLAnchorElement>("[aria-current=page]") ??
        navigation?.querySelector<HTMLAnchorElement>("a"))?.focus();
    }
  }, [mobile]);
  const external = location.pathname.startsWith("/revisao/");
  const invitation = new URLSearchParams(location.search).has("convite");
  const company = me?.empresaAtiva;
  const roles = (company?.papeis ?? []) as string[];
  const admin = roles.includes("ADMIN");
  const operation = admin || roles.includes("OPERACAO");
  const financial = admin || roles.includes("FINANCEIRO");
  let route: WorkspaceRoute = company && !financial && urlRoute.page === "financeiro"
    ? urlRoute.serviceId ? { ...urlRoute, page: "servicos", stage: undefined } : { page: "painel" }
    : company && !admin && (urlRoute.settings === "assinatura" || urlRoute.settings === "integrations") ? { page: "configuracoes", settings: "empresa" }
      : urlRoute;
  if (company && !operation && route.detail === "communications") route = { ...route, detail: "overview" };
  const { page, serviceId: selected, stage: serviceStage = "", settings = "empresa" } = route;
  const canonicalPath = workspaceHref(route);
  const pageTitle = external ? "Revisão de serviço"
    : !company || invitation ? "Acesso"
      : selected ? "Ficha do serviço"
        : page === "configuracoes" ? `${settingsSections[settings].title} · Configurações`
          : workspacePages[page].title;
  useEffect(() => {
    document.title = `${pageTitle} | Silevra Serviços`;
  }, [pageTitle, selected]);
  useEffect(() => {
    const synchronize = () => {
      const next = readWorkspaceRoute(new URL(location.href));
      setUrlRoute(next);
      setGlobalQuery(next.search ?? "");
      setQueueRevision(null);
      setMobile(false);
      setError("");
    };
    window.addEventListener("popstate", synchronize);
    return () => window.removeEventListener("popstate", synchronize);
  }, []);
  useEffect(() => {
    if (!company || external || invitation) return;
    if (location.pathname + location.search !== canonicalPath || location.hash === "#minha-conta") {
      const anchor = location.hash === "#conteudo" ? location.hash : "";
      history.replaceState(history.state, "", canonicalPath + anchor);
    }
  }, [canonicalPath, company, external, invitation]);
  async function loadMe(signal?: AbortSignal) {
    try {
      const result = await api<Row>("/me", { signal });
      if (signal?.aborted) return;
      const preferred = companyPreference();
      const company =
        result.empresas.find((e: Row) => e.id === preferred) ?? result.empresas[0];
      if (me?.empresaAtiva && me.empresaAtiva.id !== company?.id) {
        location.reload();
        return;
      }
      activateCompany(company?.id ?? null);
      setSessionError(null);
      setMe({ ...result, empresaAtiva: company });
    } catch (err) {
      if (signal?.aborted) return;
      if (err instanceof ApiError && [401, 403].includes(err.status)) {
        setMe(null);
        setSessionError(null);
      } else {
        const failure = err instanceof TypeError
          ? new Error("Não foi possível conectar ao Silevra. Verifique sua conexão e tente novamente.")
          : (err as Error);
        if (me) setError(failure.message);
        else setSessionError(failure);
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }
  useEffect(() => {
    if (external) return;
    const controller = new AbortController();
    void loadMe(controller.signal);
    return () => controller.abort();
  }, [external]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  async function run(
    action: () => Promise<unknown>,
    message = "Salvo com sucesso.",
  ) {
    setError("");
    try {
      await action();
      setNotice(message);
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  }
  if (external) return <Review token={location.pathname.split("/")[2]} />;
  if (loading) return <div className="loading">Carregando Silevra…</div>;
  if (!me && sessionError) return (
    <SessionUnavailable error={sessionError} onRetry={() => {
      setLoading(true);
      void loadMe();
    }} />
  );
  if (!me) return <Access done={loadMe} />;
  if (!company || invitation)
    return <Onboarding refresh={loadMe} />;
  const nav = [
    ["painel", LayoutDashboard],
    ["fila", ListTodo],
    ["servicos", BriefcaseBusiness],
    ["documentacao", Paperclip],
    ["conferencia", ClipboardCheck],
    ["aprovacoes", Handshake],
    ["financeiro", FileText],
    ["clientes", Users],
    ["relatorios", ChartColumn],
    ["configuracoes", Settings],
  ] as const;
  function updateRoute(next: WorkspaceRoute, mode: "push" | "replace" = "push", returnTo?: { path: string; steps: number }) {
    const href = workspaceHref(next);
    if (href !== location.pathname + location.search + location.hash) {
      if (mode === "replace") history.replaceState(null, "", href);
      else history.pushState(returnTo ? { workspaceReturn: returnTo } : null, "", href);
    }
    setUrlRoute(next);
    setGlobalQuery(next.search ?? "");
    setError("");
    setMobile(false);
  }
  function navigate(next: WorkspacePage) {
    setQueueRevision(null);
    updateRoute({ page: next });
    if (mobile) mobileMenu.current?.focus();
  }
  function serviceList(origin: WorkspacePage = page): WorkspaceRoute {
    return origin === page ? { page, stage: route.stage, search: route.search } : { page: origin };
  }
  function serviceHref(id: string) {
    return workspaceHref({ ...serviceList(), serviceId: id });
  }
  function openService(id: string, origin: WorkspacePage = page, revise = false) {
    const list = serviceList(origin);
    const parent = workspaceHref(list);
    setQueueRevision(revise ? id : null);
    const returnTo = parent === location.pathname + location.search
      ? { path: parent, steps: 1 }
      : history.state?.workspaceReturn?.path === parent
        ? { path: parent, steps: history.state.workspaceReturn.steps + 1 }
        : undefined;
    updateRoute({ ...list, serviceId: id }, "push", returnTo);
    document.getElementById("conteudo")?.focus();
  }
  function closeService() {
    const list = serviceList();
    const returnTo = history.state?.workspaceReturn;
    setQueueRevision(null);
    if (returnTo?.path === workspaceHref(list)) history.go(-returnTo.steps);
    else updateRoute(list, "replace");
    document.getElementById("conteudo")?.focus();
  }
  return (
    <div className="app service-app">
      <a className="skip-link" href="#conteudo">
        Ir para o conteúdo
      </a>
      <div className={page === "painel" && !selected ? "workspace workspace-overview" : "workspace"}>
        <header className="topbar service-topbar">
        <svg className="sidebar-logo-filter" width="0" height="0" aria-hidden="true">
          <defs>
            <filter id="sidebar-logo-on-dark" colorInterpolationFilters="sRGB">
              <feColorMatrix type="matrix" values="0.05 0 0 0 0.95
                -0.16 0 0 0 0.95
                -0.93 0 0 0 0.93
                0 0 -1 1 0" />
            </filter>
          </defs>
        </svg>
          <div className="service-brand"><Logo /><span>Serviços</span></div>
          <button
            ref={mobileMenu}
            className="icon mobile-menu"
            aria-label="Menu"
            aria-expanded={mobile}
            aria-controls="workspace-navigation"
            onClick={() => setMobile(!mobile)}
          >
            <Menu />
          </button>
          <strong className="service-company">{company.nome}</strong>
          <div className="top-actions">
            <form
              className="global-search"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                setQueueRevision(null);
                updateRoute({ page: "servicos", search: globalQuery.trim().slice(0, 200) || undefined });
              }}
            >
              <Search size={17} aria-hidden="true" />
              <input
                ref={globalSearch}
                aria-label="Busca global de serviços"
                placeholder="Buscar serviços…"
                maxLength={200}
                value={globalQuery}
                onChange={(event) => setGlobalQuery(event.target.value)}
              />
              <kbd>Ctrl K</kbd>
            </form>
            <PendingNotices
              key={`${company.id}-${me.usuario.id}`}
              scope={`${company.id}-${me.usuario.id}`}
              onOpenQueue={() => {
                navigate("fila");
                document.getElementById("conteudo")?.focus();
              }}
              onOpen={(id) => openService(id, "servicos")}
            />
            <ThemeToggle />
            <details className="account-menu">
              <summary aria-label="Menu da conta">
                <ProfileAvatar name={me.usuario.nome} photo={company.perfil_foto} />
              </summary>
              <div className="account-popover">
                <strong>{me.usuario.nome}</strong>
                <small>{me.usuario.email}</small>
                <div className="service-account-links">
                  {(["fila", "configuracoes"] as const).map((key) => (
                    <a key={key} href={workspaceHref({ page: key })} onClick={(event) => followWorkspaceLink(event, () => {
                      event.currentTarget.closest("details")?.removeAttribute("open");
                      navigate(key);
                      document.getElementById("conteudo")?.focus();
                    })}>{workspacePages[key].title}</a>
                  ))}
            {me.empresas.length > 1 && (
              <select
                aria-label="Empresa"
                value={company.id}
                onChange={(e) => switchCompany(e.target.value)}
              >
                {me.empresas.map((e: Row) => (
                  <option key={e.id} value={e.id}>
                    {e.nome}
                  </option>
                ))}
              </select>
            )}
                </div>
                <button
                  className="icon"
                  aria-label="Sair"
                  onClick={() =>
                    void post("/auth/sign-out").then(() => {
                      clearCompanySelection();
                      setMe(null);
                    })
                  }
                >
                  <LogOut size={18} />
                  Sair
                </button>
              </div>
            </details>
          </div>
        </header>
          <nav id="workspace-navigation" ref={workspaceNav}
            className={mobile ? "service-nav is-open" : "service-nav"} aria-label="Navegação principal">
            {nav.filter(([key]) => key !== "financeiro" || financial).map(([key, Icon]) => (
              <a key={key} href={workspaceHref({ page: key })}
                aria-current={page === key ? "page" : undefined}
                onClick={(event) => followWorkspaceLink(event, () => navigate(key))}>
                <Icon size={18} aria-hidden="true" />{workspacePages[key].title}
              </a>
            ))}
          </nav>
        <main id="conteudo" tabIndex={-1}>
          {error && (
            <div role="alert" className="alert error">
              {error}
              <button
                className="icon"
                onClick={() => setError("")}
                aria-label="Fechar erro"
              >
                <X size={16} />
              </button>
            </div>
          )}
          {notice && (
            <div role="status" className="alert success">
              <Check size={18} />
              {notice}
            </div>
          )}
          {page === "fila" && (
            <div hidden={Boolean(selected)}>
              <WorkQueue
                key={company.id}
                active={!selected}
                userName={me.usuario.nome}
                financial={financial}
                operation={operation}
                onDownload={downloadServiceFile}
                onOpen={(id, revise) => openService(id, "fila", revise)}
              />
            </div>
          )}
          {page === "documentacao" && (
            <div hidden={Boolean(selected)}>
              <Documentation key={company.id} active={!selected} operation={operation} financial={financial}
                onOpen={(id) => openService(id)}
                onExport={admin ? () => downloadExport(run) : undefined}
              />
            </div>
          )}
          {page === "servicos" && (
            <div hidden={Boolean(selected)}>
              <ServiceWorkspace
                key={`${company.id}-${serviceStage}-${route.search ?? ""}`}
                active={!selected} initialSearch={route.search ?? ""} initialStage={serviceStage}
                onOpen={(id) => openService(id)}
                serviceHref={serviceHref}
                operation={operation}
                onExport={admin ? () => downloadExport(run) : undefined}
                renderCreate={operation ? (clients, team, close, open) => (
                  <Modal title="Novo serviço executado" close={close}>
                    <VersionForm clients={clients} team={team} onSave={async (data) => {
                      await run(async () => {
                        const result = await post("/servicos", data);
                        close();
                        open(result.id);
                      });
                    }} />
                  </Modal>
                ) : undefined}
              />
            </div>
          )}
          {selected ? (
            <ServiceDetail
              key={selected}
              id={selected}
              onDuplicate={(id) => openService(id)}
              back={closeService}
              backLabel={`Voltar para ${workspacePages[page].title}`}
              detailTab={route.detail ?? "overview"}
              detailHref={(detail) => workspaceHref({ ...route, detail })}
              setDetailTab={(detail) => {
                const current = readWorkspaceRoute(new URL(location.href));
                if (current.serviceId !== selected) return;
                const returnTo = history.state?.workspaceReturn;
                updateRoute({ ...current, detail }, "push", returnTo && { ...returnTo, steps: returnTo.steps + 1 });
              }}
              beginRevision={page === "fila" && queueRevision === selected && operation}
              run={run}
              operation={operation}
              financial={financial}
            />
          ) : page === "fila" || page === "documentacao" || page === "servicos" ? null : page === "relatorios" ? (
            <OperationsReport />
          ) : page === "clientes" ? (
            <Clients run={run} operation={operation} />
          ) : page === "configuracoes" ? (
            <Company
              key={company.id}
              company={company}
              me={me}
              run={run}
              refresh={loadMe}
              admin={admin}
              section={settings}
              onSectionChange={(section) => updateRoute({ page: "configuracoes", settings: section })}
            />
          ) : (
            <Dashboard
              key={`${page}-${serviceStage}`}
              page={page}
              initialStage={serviceStage}
              savedFilters={queueFilters.current[page]}
              saveFilters={(filters) => { queueFilters.current[page] = filters; }}
              showStage={(stage, destination = "servicos") => {
                setQueueRevision(null);
                updateRoute({ page: destination, stage });
              }}
              operation={operation}
              financial={financial}
              openQueue={navigate}
              admin={admin}
              run={run}
              open={(id) => openService(id)}
              serviceHref={serviceHref}
              showAll={() => navigate("servicos")}
            />
          )}
        </main>
        {(page !== "painel" || selected) && (
          <footer>Silevra Serviços <span>Da execução ao faturamento.</span></footer>
        )}
      </div>
    </div>
  );
}
function SessionUnavailable({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const retryAt = error instanceof ApiError ? error.retryAt : undefined;
  const [waiting, setWaiting] = useState(() => (retryAt ?? 0) > Date.now());
  useEffect(() => {
    if (!retryAt) return;
    const delay = Math.max(0, retryAt - Date.now());
    const timer = setTimeout(() => setWaiting(false), Math.min(delay, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [retryAt]);
  return (
    <AuthLayout>
      <header><h1>Sessão temporariamente indisponível</h1></header>
      <p role="alert" className="sv-auth-alert">{error.message}</p>
      <button className="sv-btn sv-btn-inverse wide" disabled={waiting} onClick={onRetry}>
        {waiting ? "Aguarde…" : "Tentar novamente"}
      </button>
    </AuthLayout>
  );
}
function Access({ done }: { done: () => Promise<void> }) {
  const params = new URLSearchParams(location.search);
  const reset = params.get("token");
  const [mode, setMode] = useState(reset ? "reset" : "login"),
    [message, setMessage] = useState(""),
    [error, setError] = useState(
      ["INVALID_TOKEN", "TOKEN_EXPIRED"].includes(params.get("error") ?? "")
        ? "Este link é inválido ou expirou. Solicite um novo."
        : "",
    ),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const d = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (mode === "login") {
        await post("/auth/sign-in/email", {
          email: d.email,
          password: d.password,
        });
        await done();
      }
      if (mode === "signup") {
        const callbackURL = new URL("/", location.origin);
        const invitation = params.get("convite");
        if (invitation) callbackURL.searchParams.set("convite", invitation);
        await post("/auth/sign-up/email", {
          name: d.name,
          email: d.email,
          password: d.password,
          callbackURL: callbackURL.href,
        });
        setMessage("Confira seu e-mail para verificar a conta.");
      }
      if (mode === "recover") {
        await post("/auth/request-password-reset", {
          email: d.email,
          redirectTo: location.origin,
        });
        setMessage("Se a conta existir, você receberá um link por e-mail.");
      }
      if (mode === "reset") {
        await post("/auth/reset-password", {
          token: reset,
          newPassword: d.password,
        });
        setMode("login");
        setMessage("Senha redefinida. Entre com sua nova senha.");
        history.replaceState(null, "", "/");
      }
    } catch (err) {
      setError(err instanceof TypeError
        ? "Não foi possível conectar ao Silevra. Verifique sua conexão e tente novamente."
        : (err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout>
      <header>
        <h1>
          {mode === "login"
            ? "Entre no seu workspace"
            : mode === "signup"
              ? "Comece pela sua conta."
              : mode === "reset"
                ? "Escolha uma nova senha."
                : "Recupere seu acesso."}
        </h1>
        <p className="sv-auth-lead">
          {mode === "login"
            ? "Acesse os serviços da sua equipe."
            : "Use seu e-mail profissional para continuar."}
        </p>
      </header>
      {error && (
        <p role="alert" className="sv-auth-alert">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="alert success">
          {message}
        </p>
      )}
      <form onSubmit={submit} aria-busy={busy}>
        {mode === "signup" && (
          <Field label="Seu nome">
            <input
              className="sv-input"
              name="name"
              autoComplete="name"
              required
            />
          </Field>
        )}
        {mode !== "reset" && (
          <Field label="E-mail profissional">
            <input
              className="sv-input"
              name="email"
              type="email"
              autoComplete={mode === "login" ? "username" : "email"}
              required
            />
          </Field>
        )}
        {["login", "signup", "reset"].includes(mode) && (
          <PasswordField key={mode} login={mode === "login"} />
        )}
        <button className="sv-btn sv-btn-inverse wide" disabled={busy}>
          {busy
            ? "Aguarde…"
            : mode === "login"
              ? "Entrar no workspace"
              : mode === "signup"
                ? "Criar conta"
                : mode === "reset"
                  ? "Redefinir senha"
                  : "Enviar link de recuperação"}
          <ArrowUpRight size={18} />
        </button>
      </form>
      <nav className="auth-mode-links" aria-label="Opções de acesso">
        <button
          disabled={busy}
          onClick={() => {
            setMode(mode === "signup" ? "login" : "signup");
            setError("");
            setMessage("");
          }}
        >
          {mode === "signup" ? "Já tenho uma conta" : "Criar uma conta"}
        </button>
        <button
          disabled={busy}
          onClick={() => {
            setMode(mode === "recover" ? "login" : "recover");
            setError("");
            setMessage("");
          }}
        >
          {mode === "recover" ? "Voltar para acesso" : "Esqueci minha senha"}
        </button>
      </nav>
    </AuthLayout>
  );
}
function Onboarding({ refresh }: { refresh: () => Promise<void> }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const invitation = new URLSearchParams(location.search).get("convite");
  return (
    <div className="onboarding">
      <a className="brand" href="/">
        silevra<span>®</span>
      </a>
      <section className="panel">
        <h1>
          {invitation
            ? "Você recebeu um convite."
            : "Crie o espaço da sua empresa."}
        </h1>
        {error && (
          <p role="alert" className="alert error">
            {error}
          </p>
        )}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const d = new FormData(e.currentTarget);
            try {
              if (invitation)
                await post("/convites/aceitar", { token: invitation });
              else await post("/empresas", { nome: d.get("nome") });
              history.replaceState(null, "", "/");
              await refresh();
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {!invitation && (
            <Field label="Nome da prestadora">
              <input name="nome" required />
            </Field>
          )}
          <button className="primary" disabled={busy}>
            {invitation ? "Aceitar convite" : "Criar empresa"}
          </button>
        </form>
      </section>
    </div>
  );
}
const servicePageSize = 8;

function servicePage(rows: Row[], pageNumber: number) {
  const pageCount = Math.max(1, Math.ceil(rows.length / servicePageSize));
  const currentPage = Math.min(pageNumber, pageCount);
  const start = (currentPage - 1) * servicePageSize;
  const pageRows = rows.slice(start, start + servicePageSize);
  const countLabel = pageCount > 1
    ? `${start + 1}–${start + pageRows.length} de ${rows.length} serviços`
    : `${rows.length} ${rows.length === 1 ? "serviço" : "serviços"}`;
  return { currentPage, pageCount, pageRows, countLabel };
}

function ServicePagination({ currentPage, pageCount, onChange }: {
  currentPage: number;
  pageCount: number;
  onChange: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav className="desk-pagination" aria-label="Paginação dos serviços">
      <button type="button" aria-label="Página anterior" disabled={currentPage === 1} onClick={() => onChange(currentPage - 1)}>
        <ChevronLeft size={17} aria-hidden="true" />
      </button>
      <span>Página {currentPage} de {pageCount}</span>
      <button type="button" aria-label="Próxima página" disabled={currentPage === pageCount} onClick={() => onChange(currentPage + 1)}>
        <ChevronRight size={17} aria-hidden="true" />
      </button>
    </nav>
  );
}

function needsAcceptance(service: Row) {
  return service.etapa === "PENDENTE" && service.exige_aceite && service.decisao !== "APROVADO";
}

const queueTitles: Record<string, string> = {
  conferencia: "Conferência",
  aprovacoes: "Aprovações",
};

function Dashboard({
  page,
  initialStage = "",
  initialQuery = "",
  savedFilters,
  saveFilters,
  showStage,
  openQueue,
  operation,
  financial,
  admin,
  run,
  open,
  serviceHref,
  showAll,
}: {
  page: WorkspacePage;
  initialStage?: string;
  initialQuery?: string;
  savedFilters?: Row;
  saveFilters: (filters: Row) => void;
  showStage: (stage: string, destination?: WorkspacePage) => void;
  openQueue: (page: WorkspacePage) => void;
  financial: boolean;
  operation: boolean;
  admin: boolean;
  run: any;
  open: (id: string) => void;
  serviceHref: (id: string) => string;
  showAll: () => void;
}) {
  const [data, setData] = useState<Row | null>(null),
    [clients, setClients] = useState<Row[]>([]),
    [team, setTeam] = useState<Row[]>([]),
    [filters, setFilters] = useState<Row>({
      ...savedFilters,
      etapa: initialStage || savedFilters?.etapa || (page === "financeiro" ? "LIBERADO" : ""),
      busca: initialQuery || savedFilters?.busca || "",
    }),
    [create, setCreate] = useState(false),
    [error, setError] = useState("");
  const [summary, setSummary] = useState<Row | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  useEffect(() => {
    if (page === "financeiro")
      void api("/painel")
        .then(setSummary)
        .catch((e) => setError(e.message));
  }, [page]);
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (
        target.closest(
          "input,textarea,select,[contenteditable=true],[role=dialog]",
        ) ||
        create ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        document
          .querySelector<HTMLInputElement>('[aria-label="Buscar serviços"]')
          ?.focus();
      }
      if (
        event.key.toLowerCase() === "n" &&
        operation &&
        page !== "financeiro"
      ) {
        event.preventDefault();
        setCreate(true);
      }
    };
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [create, operation, page]);
  const registeredInvoices = page === "financeiro" && filters.etapa === "FATURADO";
  const query = new URLSearchParams(
    Object.entries({
      ...filters,
      ...(page === "conferencia" && { etapa: "PENDENTE" }),
      ...(registeredInvoices && { etapa: undefined, faturamento: "VIGENTE" }),
    })
      .filter(([, v]) => v)
      .map(([k, v]) => [k, String(v)]),
  ).toString();
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    async function load() {
      try {
        const result = await api(
          page === "painel" ? "/painel" : `/servicos?${query}`,
          { signal: controller.signal },
        );
        if (!controller.signal.aborted)
          setData(page === "painel" ? result : { servicos: result });
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message);
      }
    }
    void load();
    return () => controller.abort();
  }, [page, query]);
  useEffect(() => {
    if (page === "painel" && !create) return;
    void Promise.all([api("/clientes"), api("/equipe")])
      .then(([c, t]) => {
        setClients(c);
        setTeam(t);
      })
      .catch((e) => setError(e.message));
  }, [page, create]);
  const [documentCount, setDocumentCount] = useState<number>();
  useEffect(() => {
    if (page !== "painel") return;
    const controller = new AbortController();
    void api<{ pendencias_abertas: number }>("/documentacao/resumo", { signal: controller.signal })
      .then((summary) => {
        if (!controller.signal.aborted) setDocumentCount(summary.pendencias_abertas);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [page]);
  const allRows: Row[] = data?.servicos ?? [];
  const rows = page === "aprovacoes" ? allRows.filter(needsAcceptance) : allRows;
  const pagination = servicePage(rows, pageNumber);
  const awaitingAcceptance = rows.filter((service) => service.etapa === "PENDENTE" && service.exige_aceite && !service.decisao);
  function filter(key: string, value: string) {
    setPageNumber(1);
    const next = { ...filters, [key]: value };
    setFilters(next);
    saveFilters(next);
  }
  return (
    <>
      <div className={page === "financeiro" ? "page-heading finance-heading" : "page-heading"}>
        <div>
          <h1>
            {page === "painel"
              ? "Visão geral"
              : page === "financeiro"
                ? "Faturamento"
                : queueTitles[page] ?? "Serviços"}
            {page !== "painel" && <span className="title-dot">.</span>}
          </h1>
          {page === "painel" ? (
            <p>Pendências, liberações e faturamento da sua empresa.</p>
          ) : (
            <p>
              {page === "financeiro"
                ? "Confira liberações, registre notas e consulte o que já foi faturado."
                : page === "conferencia"
                    ? "Serviços executados que ainda aguardam liberação."
                    : page === "aprovacoes"
                      ? "Serviços que precisam de aceite ou de ajustes solicitados pelo cliente."
                      : "Busque, filtre e acompanhe os serviços da sua equipe."}
            </p>
          )}
        </div>
        <div className="heading-actions">
          {admin && (
            <button
              className="secondary"
              onClick={() => void downloadExport(run).catch(() => {})}
            >
              <Download size={16} />
              Exportar
            </button>
          )}
          {operation && page !== "financeiro" && (
            <button className="primary" onClick={() => setCreate(true)}>
              <Plus size={18} />
              Novo serviço
            </button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="alert error">
          {error}
        </p>
      )}
      {page === "painel" && (
        <>
          <section className="operation-flow" aria-labelledby="operation-flow-title">
            <h2 id="operation-flow-title">Fluxo de serviços</h2>
            <div className="operation-stages">
              {[
                { tone: "documentation", label: "Documentação", note: "Pendências documentais abertas", count: documentCount, Icon: Paperclip, open: () => openQueue("documentacao") },
                { tone: "review", label: "Conferência", note: "Aguardando liberação", count: data ? rows.filter((s) => s.etapa === "PENDENTE").length : undefined, Icon: ClipboardCheck, open: () => openQueue("conferencia") },
                { tone: "approval", label: "Aprovação", note: "Aceite ou ajustes do cliente", count: data ? rows.filter(needsAcceptance).length : undefined, Icon: Handshake, open: () => openQueue("aprovacoes") },
                { tone: "ready", label: "Liberado para faturar", note: "Aguardando registro da nota", count: data ? rows.filter((s) => s.etapa === "LIBERADO").length : undefined, Icon: Banknote, open: () => showStage("LIBERADO", financial ? "financeiro" : "servicos") },
              ].map(({ tone, label, note, count, Icon, open }) => (
                <button className="operation-stage" type="button" key={label} data-tone={tone} onClick={open}>
                  <span className="operation-stage-label"><Icon size={16} aria-hidden="true" />{label}</span>
                  <strong>{count ?? "—"}</strong>
                  <small>{note}</small>
                  <ArrowUpRight className="operation-stage-arrow" size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>
          <div className={financial ? "overview-work has-finance" : "overview-work"}>
            {data ? (
              <OverviewAttention
                services={rows}
                financial={financial}
                open={open}
                showAll={showAll}
              />
            ) : (
              !error && <p className="loading overview-loading" role="status">Carregando visão geral…</p>
            )}
            {financial && <section className="overview-finance" aria-labelledby="overview-finance-title">
              <header className="overview-finance-heading"><Banknote size={17} aria-hidden="true" /><h2 id="overview-finance-title">Resumo financeiro</h2></header>
              <div className="metrics">
                <Metric
                  label="Pronto para faturar"
                  tone="ready"
                  count={
                    data
                      ? rows.filter((s) => s.etapa === "LIBERADO").length
                      : undefined
                  }
                  onClick={() => showStage("LIBERADO", "financeiro")}
                  value={data ? money(data.liberado_centavos) : "—"}
                  note="Aguardando registro da nota"
                  icon={<Banknote size={19} aria-hidden="true" />}
                />
                <Metric
                  label="Em conferência"
                  tone="review"
                  count={
                    data
                      ? rows.filter((s) => s.etapa === "PENDENTE").length
                      : undefined
                  }
                  onClick={() => openQueue("conferencia")}
                  value={data ? money(data.pendente_centavos) : "—"}
                  note="Aguardando liberação"
                  icon={<ClipboardCheck size={19} aria-hidden="true" />}
                />
                <Metric
                  label="Aguardando aceite"
                  tone="approval"
                  count={data ? awaitingAcceptance.length : undefined}
                  value={data ? money(String(awaitingAcceptance.reduce((sum, service) => sum + BigInt(service.valor_centavos), 0n))) : "—"}
                  note="Aguardando resposta do cliente"
                  icon={<Handshake size={19} aria-hidden="true" />}
                />
                <Metric
                  label="Faturado no período"
                  tone="billed"
                  count={
                    data
                      ? rows.filter((s) => s.faturamento_id).length
                      : undefined
                  }
                  onClick={() => showStage("FATURADO", "financeiro")}
                  value={data ? money(data.faturado_centavos) : "—"}
                  note="Pela data de emissão da nota"
                  icon={<Check size={19} />}
                />
              </div>
            </section>}
          </div>
        </>
      )}
      {page !== "painel" && (
        <section className={page === "financeiro" ? "finance-workspace" : undefined}>
          {page === "financeiro" && (
            <aside className="finance-stages" aria-label="Etapas do financeiro">
              <h2>Fluxo de faturamento</h2>
              {([
                { stage: "PENDENTE", label: "Em conferência", total: "pendente_centavos", Icon: ClipboardCheck },
                { stage: "LIBERADO", label: "Pronto para faturar", total: "liberado_centavos", Icon: Banknote },
                { stage: "FATURADO", label: "Faturado", total: "faturado_centavos", Icon: FileText },
              ] as const).map(({ stage, label, total, Icon }) => {
                const count = summary?.servicos.filter((s: Row) =>
                  stage === "FATURADO" ? Boolean(s.faturamento_id) : s.etapa === stage,
                ).length;
                return (
                  <button
                    type="button"
                    className="finance-stage"
                    data-stage={stage}
                    key={stage}
                    aria-pressed={filters.etapa === stage}
                    onClick={() => filter("etapa", stage)}
                  >
                    <span className="finance-stage-label"><Icon size={17} aria-hidden="true" />{label}</span>
                    <strong>{summary ? money(summary[total]) : "—"}</strong>
                    <small>{count === undefined ? "Total da etapa" : count === 1 ? "1 serviço" : `${count} serviços`}</small>
                  </button>
                );
              })}
            </aside>
          )}
          <div className={page === "financeiro" ? "panel services-panel finance-queue" : "panel services-panel"}>
          <div className="section-heading">
            <div>
              <h2>
                {page === "financeiro"
                  ? filters.etapa === "FATURADO" ? "Notas registradas"
                    : filters.etapa === "LIBERADO" ? "Serviços prontos para faturar" : "Serviços em conferência"
                  : "Serviços cadastrados"}{" "}
                {data && <span className="count">{rows.length}</span>}
              </h2>
              {page === "financeiro" && (
                <p className="muted finance-stage-hint">
                  {filters.etapa === "LIBERADO"
                    ? "Serviços liberados, aguardando o registro da nota."
                    : filters.etapa === "FATURADO"
                      ? "Notas vigentes, incluindo as de serviços cancelados."
                      : "Revise aceites e pendências antes de liberar o faturamento."}
                </p>
              )}
            </div>
          </div>
          <div className="filters">
            <label className="search">
              <Search size={17} />
              <input
                aria-label="Buscar serviços"
                placeholder="Buscar cliente, serviço ou código"
                value={filters.busca ?? ""}
                onChange={(e) => filter("busca", e.target.value)}
              />
            </label>
            <select
              aria-label="Filtrar cliente"
              value={filters.cliente_id ?? ""}
              onChange={(e) => filter("cliente_id", e.target.value)}
            >
              <option value="">Todos os clientes</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
            {!["financeiro", "conferencia", "aprovacoes"].includes(page) && (
              <select
                aria-label="Filtrar etapa"
                value={filters.etapa ?? ""}
                onChange={(e) => filter("etapa", e.target.value)}
              >
                <option value="">Todas as etapas</option>
                {Object.entries(statusNames)
                  .slice(0, 4)
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
              </select>
            )}
            <select
              aria-label="Filtrar responsável"
              value={filters.responsavel_id ?? ""}
              onChange={(e) => filter("responsavel_id", e.target.value)}
            >
              <option value="">Todos os responsáveis</option>
              {team.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="date-filters">
            <label>
              De{" "}
              <input
                aria-label="Data inicial"
                type="date"
                value={filters.de ?? ""}
                onChange={(e) => filter("de", e.target.value)}
              />
            </label>
            <label>
              Até{" "}
              <input
                aria-label="Data final"
                type="date"
                value={filters.ate ?? ""}
                onChange={(e) => filter("ate", e.target.value)}
              />
            </label>
            <select
              aria-label="Filtrar pendência"
              value={filters.pendencia ?? ""}
              onChange={(e) => filter("pendencia", e.target.value)}
            >
              <option value="">Todas as pendências</option>
              <option value="PEDIDO_COMPRA">Pedido de compra</option>
              <option value="DOCUMENTO">Documento</option>
              <option value="OUTRO">Outra pendência</option>
            </select>
            <span>{registeredInvoices ? "Período pela data de emissão" : "Período pela data de execução"}</span>
            {Object.entries(filters).some(
              ([key, value]) =>
                value && (page !== "financeiro" || key !== "etapa"),
            ) && (
              <button
                className="text-button"
                onClick={() => {
                  setPageNumber(1);
                  const next = page === "financeiro" ? { etapa: filters.etapa } : {};
                  setFilters(next);
                  saveFilters(next);
                }}
              >
                Limpar filtros
              </button>
            )}
          </div>
          {!data ? (
            !error && (
              <div className="loading" role="status">
                Carregando serviços…
              </div>
            )
          ) : rows.length === 0 ? (
            <Empty>
              Nenhum serviço encontrado.{" "}
              {operation && page === "servicos"
                ? "Cadastre um serviço para começar."
                : "Ajuste os filtros para ver outros registros."}
            </Empty>
          ) : page === "financeiro" ? (
            <ul className="finance-records" aria-label="Fila do financeiro">
              {pagination.pageRows.map((service) => {
                const billed = Boolean(service.faturamento_id);
                const ready = service.etapa === "LIBERADO";
                const details = billed
                  ? [
                      service.referencia_nota ? `Nota ${service.referencia_nota}` : "Nota registrada",
                      service.emitido_em ? day(service.emitido_em) : null,
                      service.etapa === "CANCELADO" ? "Serviço cancelado" : null,
                    ].filter(Boolean)
                  : ready
                    ? [service.liberada_em ? `Liberado em ${day(service.liberada_em)}` : "Liberado para registrar a nota"]
                    : [
                        service.principal_pendencia,
                        service.exige_aceite && !service.decisao ? "Aguardando aceite" : null,
                        service.decisao === "CORRECAO" ? "Cliente solicitou ajustes" : null,
                      ].filter(Boolean);

                return (
                  <li className="finance-record" key={service.id}>
                    <div className="finance-record-identity">
                      <ClientIllustration name={service.cliente_nome} compact />
                      <div>
                        <strong>{service.cliente_nome}</strong>
                        <small><code>{service.codigo}</code> · {service.titulo}</small>
                      </div>
                    </div>
                    <div className="finance-record-detail">
                      <strong>{money(billed ? service.faturado_centavos ?? service.valor_centavos : service.valor_centavos)}</strong>
                      <small>{details.length ? details.join(" · ") : "Aguardando conferência"}</small>
                    </div>
                    <button type="button" className="secondary" onClick={() => open(service.id)} aria-label={`${billed ? "Ver registro" : ready ? "Abrir faturamento" : "Abrir conferência"} de ${service.codigo}`}>
                      {billed ? "Ver registro" : ready ? "Abrir faturamento" : "Abrir conferência"}
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="table-wrap" role="region" aria-label="Tabela de serviços" tabIndex={0}>
              <table className="service-table" role="table">
                <thead role="rowgroup">
                  <tr role="row">
                    <th>CLIENTE / SERVIÇO</th>
                    <th>VALOR</th>
                    <th>SITUAÇÃO</th>
                    <th>PRINCIPAL PENDÊNCIA</th>
                    <th>RESPONSÁVEL</th>
                    <th>ESPERA</th>
                    <th aria-label="Ações" />
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {pagination.pageRows.map((s: Row) => (
                    <tr key={s.id} role="row">
                      <td>
                        <a
                          className="service-name"
                          href={serviceHref(s.id)}
                          onClick={(event) => followWorkspaceLink(event, () => open(s.id))}
                        >
                          <ClientIllustration name={s.cliente_nome} compact />
                          <span>
                            <strong>{s.cliente_nome}</strong>
                            <small>
                              <code>{s.codigo}</code> · {s.titulo}
                            </small>
                          </span>
                        </a>
                      </td>
                      <td className="amount">{money(s.valor_centavos)}</td>
                      <td>
                        <Badge value={page === "aprovacoes"
                          ? s.decisao === "CORRECAO" ? "CORRECAO" : "AGUARDANDO_ACEITE"
                          : s.etapa} />
                        {s.cancelado_em && s.faturamento_id && (
                          <Badge value="FATURADO" />
                        )}
                      </td>
                      <td>
                        <span
                          className={
                            s.principal_pendencia ? "pending-label" : "muted"
                          }
                          data-blocking={s.principal_pendencia && s.bloqueio_pendencia ? true : undefined}
                        >
                          {s.principal_pendencia ?? "Tudo em dia"}
                        </span>
                        {s.principal_pendencia && s.bloqueio_pendencia && (
                          <small className="service-blocking-note">Obrigatória</small>
                        )}
                      </td>
                      <td>
                        <span className="service-cell-label" aria-hidden="true">Responsável</span>
                        <span className="small-avatar">
                          {(
                            s.pendencia_responsavel ?? s.responsavel_nome
                          ).slice(0, 1)}
                        </span>
                        {s.pendencia_responsavel ?? s.responsavel_nome}
                      </td>
                      <td className="muted">
                        <span className="service-cell-label" aria-hidden="true">Espera</span>
                        <span className="wait-days">
                          <Clock size={14} aria-hidden="true" />
                          {s.espera_dias} {s.espera_dias === 1 ? "dia" : "dias"}
                        </span>
                        {s.pendencia_vencida_prazo && <small className="service-overdue-note">Prazo vencido</small>}
                      </td>
                      <td>
                        <a
                          className="icon"
                          aria-label={`Abrir ${s.codigo}`}
                          href={serviceHref(s.id)}
                          onClick={(event) => followWorkspaceLink(event, () => open(s.id))}
                        >
                          <ArrowUpRight size={18} />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data && (
            <div className="table-footer">
              <span role="status">{pagination.countLabel}</span>
              <ServicePagination currentPage={pagination.currentPage} pageCount={pagination.pageCount} onChange={setPageNumber} />
              <span>Valores em reais (BRL)</span>
            </div>
          )}
          </div>
        </section>
      )}
      {create && (
        <Modal title="Novo serviço executado" close={() => setCreate(false)}>
          <VersionForm
            clients={clients}
            team={team}
            onSave={async (d) => {
              await run(async () => {
                const result = await post("/servicos", d);
                setCreate(false);
                open(result.id);
              });
            }}
          />
        </Modal>
      )}
    </>
  );
}
function OverviewAttention({
  services,
  financial,
  open,
  showAll,
}: {
  services: Row[];
  financial: boolean;
  open: (id: string) => void;
  showAll: () => void;
}) {
  const [view, setView] = useState<"pending" | "active" | "done">("pending");
  const [sort, setSort] = useState("deadline");
  const [client, setClient] = useState("");
  const [pageNumber, setPageNumber] = useState(1);
  const groups: Record<typeof view, Row[]> = { pending: [], active: [], done: [] };
  for (const service of services) {
    if (service.etapa === "FATURADO") {
      groups.done.push(service);
    } else if (service.etapa === "PENDENTE" || service.etapa === "LIBERADO") {
      const waiting = service.exige_aceite && service.decisao !== "APROVADO";
      const blocked = service.etapa === "PENDENTE" && (service.principal_pendencia || service.pendencia_vencida_prazo || waiting);
      groups[blocked ? "pending" : "active"].push(service);
    }
  }
  const clients = [...new Set(services.map((service) => String(service.cliente_nome)))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const visible = groups[view].filter((service) => !client || service.cliente_nome === client);
  visible.sort((a, b) => {
    if (sort === "value") return Number(b.valor_centavos) - Number(a.valor_centavos);
    if (sort === "recent") return String(b.executado_em).localeCompare(String(a.executado_em));
    return (a.pendencia_vencida_prazo ?? "9999").localeCompare(b.pendencia_vencida_prazo ?? "9999")
      || Number(Boolean(b.bloqueio_pendencia)) - Number(Boolean(a.bloqueio_pendencia))
      || Number(b.espera_dias) - Number(a.espera_dias);
  });
  const { pageCount, currentPage, pageRows, countLabel } = servicePage(visible, pageNumber);
  return (
    <section className="desk-table" aria-labelledby="desk-queue-title">
      <header className="desk-section-heading">
        <h2 id="desk-queue-title">Requer sua ação</h2>
        <button type="button" className="text-button" onClick={showAll}>Ver todos os serviços <ArrowUpRight size={15} aria-hidden="true" /></button>
      </header>
      <div className="desk-tabs" role="group" aria-label="Estado dos serviços">
        {([
          ["pending", "Pendências"],
          ["active", "Em andamento"],
          ["done", "Concluídos"],
        ] as const).map(([key, label]) => (
          <button type="button" key={key} aria-pressed={view === key} onClick={() => {
            setView(key);
            setPageNumber(1);
          }}>
            {label} <span>{groups[key].length}</span>
          </button>
        ))}
      </div>
      <div className="desk-toolbar">
        <div className="desk-controls">
          <label><ListFilter size={15} aria-hidden="true" /><span id="desk-client-label">Cliente</span>
            <select aria-labelledby="desk-client-label" value={client} onChange={(event) => {
              setClient(event.target.value);
              setPageNumber(1);
            }}>
              <option value="">Todos</option>
              {clients.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label><ArrowDownWideNarrow size={15} aria-hidden="true" /><span>Ordenar por</span>
            <select value={sort} onChange={(event) => {
              setSort(event.target.value);
              setPageNumber(1);
            }}>
              <option value="deadline">Prazo</option>
              <option value="value">Maior valor</option>
              <option value="recent">Mais recentes</option>
            </select>
          </label>
        </div>
        {client && (
          <button type="button" className="text-button desk-clear" onClick={() => { setClient(""); setPageNumber(1); }}>
            <X size={14} aria-hidden="true" /> Limpar filtro
          </button>
        )}
      </div>
      {visible.length > 0 && <div className="desk-table-scroll" role="region" aria-label="Tabela de serviços" tabIndex={0}>
        <table role="table">
          <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Serviço / cliente</th><th scope="col" role="columnheader">Situação</th><th scope="col" role="columnheader">Prazo</th><th scope="col" role="columnheader">Responsável</th>{financial && <th scope="col" role="columnheader" className="desk-value">Valor</th>}<th scope="col" role="columnheader"><span className="sv-sr">Ação</span></th></tr></thead>
          <tbody role="rowgroup">{pageRows.map((service) => {
            const due = service.pendencia_vencida_prazo?.slice(0, 10);
            const days = due ? Math.max(1, Math.round((Date.parse(today()) - Date.parse(due)) / 86400000)) : null;
            const waiting = service.etapa === "PENDENTE" && service.exige_aceite && !service.decisao;
            const correction = service.etapa === "PENDENTE" && service.decisao === "CORRECAO";
            return (
              <tr role="row" key={service.id}>
                <th scope="row" role="rowheader"><button type="button" className="desk-record" onClick={() => open(service.id)}>
                  <strong>{service.titulo}</strong>
                  <small><span className="desk-code">{service.codigo}</span><span>{service.cliente_nome}</span></small>
                </button></th>
                <td role="cell">{waiting || correction ? <span className="desk-stage">{correction ? "Ajustes" : "Aceite"}</span> : <Badge value={service.etapa} />}
                  {(service.pendencia_vencida_descricao || service.principal_pendencia) && <small className="desk-reason">{service.pendencia_vencida_descricao ?? service.principal_pendencia}</small>}
                </td>
                <td role="cell">{days !== null ? <span className="desk-late" title={day(due)}>{days} {days === 1 ? "dia" : "dias"} de atraso</span> : `${Math.max(0, Number(service.espera_dias) || 0)} d desde a execução`}</td>
                <td role="cell">{service.pendencia_responsavel ?? service.responsavel_nome}</td>
                {financial && <td role="cell" className="desk-value">{money(service.etapa === "FATURADO" ? service.faturado_centavos ?? service.valor_centavos : service.valor_centavos)}</td>}
                <td role="cell"><button type="button" className="text-button desk-open" onClick={() => open(service.id)}>{due || service.bloqueio_pendencia ? "Ver pendência" : correction ? "Ver ajustes" : waiting ? "Ver aceite" : "Abrir ficha"}<ArrowUpRight size={14} aria-hidden="true" /></button></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>}
      {!visible.length && (
        <div className="desk-empty" role="status">
          <ListTodo size={19} aria-hidden="true" />
          <strong>{client ? "Nenhum serviço para este cliente" : view === "pending" ? "Nenhuma pendência aberta" : view === "active" ? "Nenhum serviço em andamento" : "Nenhum serviço concluído"}</strong>
        </div>
      )}
      <div className="desk-table-footer">
        <span role="status">{countLabel}</span>
        <ServicePagination currentPage={currentPage} pageCount={pageCount} onChange={setPageNumber} />
      </div>
    </section>
  );
}
async function downloadExport(run: any) {
  await run(async () => {
    const response = await fetch("/api/exportar", {
      headers: companyHeaders(),
    });
    if (!response.ok)
      throw new Error("Não foi possível exportar os registros.");
    const blob = await response.blob(),
      url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = "silevra-exportacao.zip";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "Exportação concluída.");
}
function VersionForm({
  clients = [],
  team = [],
  initial,
  duplicate = false,
  onSave,
}: {
  clients?: Row[];
  team?: Row[];
  initial?: Row;
  duplicate?: boolean;
  onSave: (data: Row) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [suggestedCode] = useState(() => duplicate ? `SV-${crypto.randomUUID().slice(0, 8).toUpperCase()}` : "");
  return (
    <form
      className="form-grid"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          d = Object.fromEntries(new FormData(form));
        setBusy(true);
        setError("");
        try {
          await onSave({
            ...d,
            valor_centavos: cents(String(d.valor)),
            exige_aceite: d.exige_aceite === "on",
            local: d.local || null,
          });
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {(!initial || duplicate) && (
        <>
          <Field label="Cliente">
            <select name="cliente_id" defaultValue={initial?.cliente_id ?? ""} required>
              <option value="">Selecione</option>
              {clients
                .filter((c) => c.ativo)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Código do serviço">
            <input name="codigo" required placeholder="SV-0001" defaultValue={suggestedCode} />
          </Field>
          <Field label="Responsável">
            <select name="responsavel_usuario_id" defaultValue={initial?.responsavel_usuario_id} required>
              {team
                .filter((u) => u.situacao === "ATIVO")
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nome}
                  </option>
                ))}
            </select>
          </Field>
        </>
      )}
      <Field label="Título">
        <input name="titulo" defaultValue={initial?.titulo} required />
      </Field>
      <Field label="Descrição do que foi executado">
        <textarea
          name="descricao"
          defaultValue={initial?.descricao}
          required
          rows={3}
        />
      </Field>
      <div className="two-columns">
        <Field label="Valor (R$)">
          <input
            name="valor"
            inputMode="decimal"
            defaultValue={
              initial ? money(initial.valor_centavos).replace("R$ ", "") : ""
            }
            placeholder="3.000,00"
            required
          />
        </Field>
        <Field label="Data de execução">
          <input
            name="executado_em"
            type="date"
            defaultValue={duplicate ? "" : initial?.executado_em ?? today()}
            required
          />
        </Field>
      </div>
      <Field label="Local (opcional)">
        <input name="local" defaultValue={initial?.local ?? ""} />
      </Field>
      <label className="checkbox">
        <input
          name="exige_aceite"
          type="checkbox"
          defaultChecked={initial?.exige_aceite ?? true}
        />
        Exigir aceite do cliente antes da liberação
      </label>
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      <button className="primary" disabled={busy}>
        {busy
          ? "Salvando…"
          : duplicate
            ? "Criar cópia"
          : initial
            ? "Criar nova versão"
            : "Cadastrar serviço"}
      </button>
    </form>
  );
}
const clientIllustrations = [
  { kind: "coffee", match: /\b(cafe|cafeteria|cafeterias|padaria|padarias)\b/, icon: Coffee },
  { kind: "health", match: /\b(hospital|hospitais|clinica|clinicas|farmacia|farmacias|posto de saude)\b/, icon: HeartPulse },
  { kind: "market", match: /\b(mercado|mercados|supermercado|supermercados|mercearia|mercearias|atacarejo)\b/, icon: ShoppingCart },
  { kind: "retail", match: /\b(loja|lojas|boutique|boutiques|shopping)\b/, icon: Store },
  { kind: "property", match: /\b(edificio|edificios|condominio|condominios|residencial|torre|torres|predio|predios)\b/, icon: Building2 },
  { kind: "education", match: /\b(escola|escolas|colegio|colegios|universidade|universidades|faculdade|creche)\b/, icon: GraduationCap },
  { kind: "hotel", match: /\b(hotel|hoteis|pousada|pousadas|resort)\b/, icon: Hotel },
  { kind: "food", match: /\b(restaurante|restaurantes|bistro|lanchonete|pizzaria|churrascaria)\b/, icon: Utensils },
  { kind: "industry", match: /\b(industria|industrias|fabrica|fabricas)\b/, icon: Factory },
  { kind: "warehouse", match: /\b(armazem|armazens|galpao|galpoes|deposito|logistica)\b/, icon: Warehouse },
  { kind: "fitness", match: /\b(academia|academias|fitness)\b/, icon: Dumbbell },
];

function normalizeClientText(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
}

function ClientIllustration({ name, compact = false }: { name: string; compact?: boolean }) {
  const normalized = normalizeClientText(name);
  const { kind, icon: Illustration } = clientIllustrations.find(({ match }) => match.test(normalized))
    ?? { kind: "general", icon: BriefcaseBusiness };
  return (
    <span className={compact ? "client-illustration is-compact" : "client-illustration"} data-kind={kind} aria-hidden="true">
      <Illustration size={compact ? 19 : 42} strokeWidth={1.5} />
    </span>
  );
}

function Clients({ run, operation }: { run: any; operation: boolean }) {
  const [clients, setClients] = useState<Row[]>([]),
    [contacts, setContacts] = useState<Row[]>([]),
    [modal, setModal] = useState<string | null>(null),
    [editing, setEditing] = useState<Row | null>(null),
    [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [clientStatus, setClientStatus] = useState("todos");
  const [loadingClients, setLoadingClients] = useState(true);
  const [services, setServices] = useState<Row[]>([]);
  async function load() {
    setError("");
    try {
      const [c, t, s] = await Promise.all([
        api("/clientes"),
        api("/contatos"),
        api("/servicos"),
      ]);
      setClients(c);
      setContacts(t);
      setServices(s);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingClients(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  const term = normalizeClientText(query.trim());
  const visibleClients = clients.filter((client) => (
    (clientStatus === "todos" || client.ativo === (clientStatus === "ativos"))
    && normalizeClientText(`${client.nome} ${contacts
      .filter((contact) => contact.cliente_id === client.id)
      .map((contact) => `${contact.nome} ${contact.contato_profissional}`)
      .join(" ")}`).includes(term)
  ));
  return (
    <>
      <div className="page-heading client-page-heading">
        <div>
          <h1>
            Clientes<span className="title-dot">.</span>
          </h1>
          <p>Consulte contatos profissionais e o andamento dos serviços por cliente.</p>
        </div>
        {operation && (
          <button
            className="primary"
            onClick={() => {
              setEditing(null);
              setModal("cliente");
            }}
          >
            <Plus size={17} />
            Novo cliente
          </button>
        )}
      </div>
      {error && <p className="alert error" role="alert">{error}</p>}
      {loadingClients && <p className="loading" role="status">Carregando clientes…</p>}
      <div className="panel client-toolbar">
        <label className="client-search">
          <span>Buscar clientes</span>
          <input type="search" placeholder="Nome ou contato profissional" value={query}
            onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="field">
          <span>Situação</span>
          <select aria-label="Situação" value={clientStatus} onChange={(event) => setClientStatus(event.target.value)}>
            <option value="todos">Todos os clientes</option>
            <option value="ativos">Ativos</option>
            <option value="inativos">Inativos</option>
          </select>
        </label>
        {!loadingClients && !error && <p className="muted client-results" role="status">
          {visibleClients.length} {visibleClients.length === 1 ? "cliente encontrado" : "clientes encontrados"}
        </p>}
      </div>
      <div className="client-grid">
        {visibleClients.map((c) => (
            <section className="panel client-card" key={c.id}>
              <ClientIllustration name={c.nome} />
              <div className="section-heading">
                <div className="client-identity">
                  <div><h2>{c.nome}</h2><small className={c.ativo ? "client-state is-active" : "client-state"}>{c.ativo ? "Ativo" : "Inativo"}</small></div>
                </div>
                {operation && (
                  <button
                    className="text-button"
                    onClick={() => {
                      setEditing(c);
                      setModal("cliente");
                    }}
                  >
                    Editar
                  </button>
                )}
              </div>
              <dl className="client-totals">
                {[
                  ["PENDENTE", "Em conferência"],
                  ["LIBERADO", "A faturar"],
                  ["FATURADO", "Faturado"],
                ].map(([stage, label]) => (
                  <div key={stage} data-stage={stage}>
                    <dt>{label}</dt>
                    <dd>
                      {money(
                        services
                          .filter(
                            (s) => s.cliente_id === c.id && s.etapa === stage,
                          )
                          .reduce(
                            (total, s) => total + BigInt(s.valor_centavos),
                            0n,
                          )
                          .toString(),
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="contact-list">
                {contacts
                  .filter((t) => t.cliente_id === c.id)
                  .map((t) => (
                    <div key={t.id}>
                      <strong>
                        {t.nome} {!t.ativo && "(inativo)"}
                      </strong>
                      <small>
                        {t.tipo_canal === "WHATSAPP" ? "WhatsApp" : "E-mail"} · {t.contato_profissional}
                      </small>
                      {operation && (
                        <button
                          className="text-button"
                          onClick={() => {
                            setEditing(t);
                            setModal(c.id);
                          }}
                        >
                          Editar contato
                        </button>
                      )}
                    </div>
                  ))}
              </div>
              {operation && (
                <button
                  className="secondary client-add-contact"
                  onClick={() => {
                    setEditing(null);
                    setModal(c.id);
                  }}
                >
                  <Plus size={15} />
                  Adicionar contato
                </button>
              )}
            </section>
          ))}
      </div>
      {!loadingClients && !error && visibleClients.length === 0 && (
        <Empty>{clients.length
          ? "Nenhum cliente corresponde à busca e à situação selecionada."
          : operation ? "Cadastre seu primeiro cliente para registrar os serviços."
            : "Nenhum cliente cadastrado."}</Empty>
      )}
      {modal && (
        <Modal
          title={
            modal === "cliente" ? "Cadastro de cliente" : "Contato profissional"
          }
          close={() => setModal(null)}
        >
          <SimpleForm
            submit={async (d) => {
              await run(async () => {
                if (modal === "cliente") {
                  const body = { nome: d.nome, ativo: d.ativo === "on" };
                  if (editing) await patch(`/clientes/${editing.id}`, body);
                  else await post("/clientes", body);
                } else {
                  const body = {
                    ...d,
                    cliente_id: modal,
                    ativo: d.ativo === "on",
                  };
                  if (editing) await patch(`/contatos/${editing.id}`, body);
                  else await post("/contatos", body);
                }
                setModal(null);
                await load();
              });
            }}
          >
            <Field label="Nome">
              <input name="nome" required defaultValue={editing?.nome} />
            </Field>
            {modal !== "cliente" && (
              <>
                <Field label="Canal">
                  <select
                    name="tipo_canal"
                    defaultValue={editing?.tipo_canal ?? "EMAIL"}
                  >
                    <option value="EMAIL">E-mail</option>
                    <option value="WHATSAPP">WhatsApp</option>
                  </select>
                </Field>
                <Field label="Contato profissional">
                  <input
                    name="contato_profissional"
                    required
                    defaultValue={editing?.contato_profissional}
                    placeholder="E-mail ou telefone com DDI e DDD"
                  />
                </Field>
              </>
            )}
            <label className="checkbox">
              <input
                type="checkbox"
                name="ativo"
                defaultChecked={editing?.ativo ?? true}
              />
              Ativo
            </label>
          </SimpleForm>
        </Modal>
      )}
    </>
  );
}
function SimpleForm({
  children,
  submit,
  label = "Salvar",
  destructive = false,
}: {
  children: ReactNode;
  submit: (d: Row) => Promise<void>;
  label?: string;
  destructive?: boolean;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <form
      className="form-grid"
      aria-busy={busy}
      onSubmit={async (e) => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(e.currentTarget));
        setBusy(true);
        setError("");
        try {
          await submit(d);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      {error && (
        <p role="alert" className="alert error">
          {error}
        </p>
      )}
      <button className={destructive ? "primary danger-action" : "primary"} disabled={busy}>
        {busy ? "Aguarde…" : label}
      </button>
    </form>
  );
}
function serviceEventLabel(action: string) {
  const labels: Record<string, string> = {
    SERVICO_CRIADO: "Serviço criado",
    PENDENCIA_CRIADA: "Pendência criada",
    PENDENCIA_RESOLVIDA: "Pendência resolvida",
    PENDENCIA_REABERTA: "Pendência reaberta",
    ANEXO_ADICIONADO: "Documento anexado",
    ANEXO_REMOVIDO: "Documento excluído",
    WHATSAPP_REVISAO_ACEITO: "Mensagem de revisão aceita pelo WhatsApp",
    EMAIL_ENVIADO: "E-mail aceito pelo provedor",
  };
  const label = action.toLocaleLowerCase("pt-BR").replaceAll("_", " ");
  return labels[action] ?? label.charAt(0).toLocaleUpperCase("pt-BR") + label.slice(1);
}

const recordSections = [
  ["overview", "Visão geral"],
  ["documents", "Documentos e fotos"],
  ["pending", "Pendências"],
  ["history", "Histórico"],
  ["versions", "Versões e aceite"],
  ["communications", "Comunicações"],
] as const;

function ServiceDetail({
  id,
  onDuplicate,
  back,
  backLabel = "Todos os serviços",
  beginRevision = false,
  detailTab,
  detailHref,
  setDetailTab,
  run,
  operation,
  financial,
}: {
  id: string;
  onDuplicate: (id: string) => void;
  back: () => void;
  backLabel?: string;
  beginRevision?: boolean;
  detailTab: ServiceSection;
  detailHref: (section: ServiceSection) => string;
  setDetailTab: (section: ServiceSection) => void;
  run: any;
  operation: boolean;
  financial: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const uploadLock = useRef(false);
  const [reviewContactId, setReviewContactId] = useState("");
  const [reviewShare, setReviewShare] = useState<{
    contactId: string;
    requestId: string;
    url: string;
    whatsapp: { name: string; number: string } | null;
    email: string | null;
  } | null>(null);
  const [s, setService] = useState<Row | null>(null),
    [team, setTeam] = useState<Row[]>([]),
    [contacts, setContacts] = useState<Row[]>([]),
    [duplicateClients, setDuplicateClients] = useState<Row[] | null>(null),
    [modal, setModal] = useState(beginRevision ? "version" : ""),
    [selectedFiles, setSelectedFiles] = useState<string[]>([]),
    [error, setError] = useState("");
  const loadedVersion = useRef<string | null>(null);
  const attachmentActions = useAttachmentActions(`/servicos/${id}/anexos`, (attachmentId) => {
    setSelectedFiles((selected) => selected.filter((current) => current !== attachmentId));
    void load();
  });
  const recordName = s ? `${s.codigo} · ${s.titulo}` : "";
  const sectionTitle = detailTab === "overview" ? "" : recordSections.find(([section]) => section === detailTab)?.[1];
  useEffect(() => {
    if (recordName) document.title = [sectionTitle, recordName, "Silevra Serviços"].filter(Boolean).join(" | ");
  }, [recordName, sectionTitle]);
  async function load() {
    try {
      const service = await api(`/servicos/${id}`);
      setService(service);
      setError("");
      if (
        loadedVersion.current !== service.versao_vigente_id ||
        service.publicada_em
      ) {
        setSelectedFiles(
          service.anexos_versao
            .filter((a: Row) => a.versao_id === service.versao_vigente_id)
            .map((a: Row) => a.anexo_id),
        );
      }
      loadedVersion.current = service.versao_vigente_id;
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void load();
    const controller = new AbortController();
    const options = { signal: controller.signal };
    void Promise.all([api("/equipe", options), api("/contatos", options)])
      .then(([users, people]) => {
        setTeam(users);
        setContacts(people);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [id]);
  async function action(path: string, data: unknown = {}) {
    await run(async () => {
      await post(`/servicos/${id}/${path}`, data);
      setModal("");
      if (path === "liberar" || path === "faturar" || path === "cancelar") setDetailTab("overview");
      await load();
    });
  }
  if (!s)
    return (
      <>
        <button className="text-button" onClick={back}>
          <ArrowLeft size={16} />
          Voltar
        </button>
        {error ? (
          <p role="alert" className="alert error">
            {error}
          </p>
        ) : (
          <div className="loading">Carregando serviço…</div>
        )}
      </>
    );
  const active = !s.cancelado_em,
    unbilled = !s.faturamento_id;
  const blockers = s.bloqueios_liberacao as
    | { aceite: boolean; pendencias: { id: string; descricao: string }[] }
    | undefined;
  const firstPending = blockers?.pendencias[0];
  const needsCorrection = blockers?.aceite && s.decisao === "CORRECAO";
  const nextStep = !active ? "Serviço cancelado"
    : !unbilled ? "Faturamento registrado"
      : s.liberacao_id ? "Registrar a nota"
        : firstPending ? "Resolver pendências obrigatórias"
          : blockers?.aceite ? (s.decisao === "CORRECAO" ? "Atender ajustes do cliente" : "Solicitar aceite do cliente")
            : "Pronto para liberação";
  const financeState = s.faturamento_id ? "Faturado"
    : !active ? "Cancelado"
      : s.liberacao_id ? "Liberado para faturar"
        : firstPending || blockers?.aceite ? "Bloqueado" : "Aguardando liberação";
  const acceptanceState = !s.exige_aceite ? "Dispensado"
    : s.decisao === "APROVADO" ? "Aceite confirmado"
      : needsCorrection ? "Ajustes solicitados" : "Aguardando aceite";
  const attachments = s.anexos.filter((item: AttachmentFile) =>
    item.situacao === "DISPONIVEL" && !attachmentActions.removed.includes(item.id));
  const openPendencies = s.pendencias.filter((item: Row) => item.situacao === "ABERTA");
  const missingDocuments = openPendencies.some((item: Row) => item.tipo === "DOCUMENTO");
  const events = [...s.eventos_auditoria].sort((a, b) => b.ocorrido_em.localeCompare(a.ocorrido_em));
  function openPending(event: React.MouseEvent<HTMLAnchorElement>, pendingId: string) {
    followWorkspaceLink(event, () => {
      setDetailTab("pending");
      requestAnimationFrame(() => {
        const pending = document.getElementById(`pendencia-${pendingId}`);
        pending?.focus({ preventScroll: true });
        pending?.scrollIntoView({ block: "nearest" });
      });
    });
  }
  function openReview() {
    setReviewContactId("");
    setReviewShare(null);
    setModal("share");
  }
  const reviewContacts = contacts.filter((contact) => contact.cliente_id === s.cliente_id && contact.ativo);
  const share = reviewShare?.contactId === reviewContactId ? reviewShare : null;
  const primaryAction = !active ? null
    : unbilled && !s.liberacao_id && firstPending ? (
      <a className="primary" href={detailHref("pending")} onClick={(event) => openPending(event, firstPending.id)}>Ver pendência</a>
    ) : unbilled && !s.liberacao_id && blockers?.aceite && operation ? (
      <button className="primary" onClick={needsCorrection ? () => setModal("version") : openReview}>
        {needsCorrection ? "Revisar versão" : "Gerar link de revisão"}
      </button>
    ) : financial && unbilled && (s.liberacao_id || (!blockers?.aceite && !firstPending)) ? (
      <button className="primary" onClick={() => s.liberacao_id ? setModal("invoice") : void action("liberar").catch(() => {})}>
        {s.liberacao_id ? "Registrar faturamento" : "Conferir e liberar"}
      </button>
    ) : null;
  return (
    <div className="service-record">
      <button className="back" onClick={back}><ArrowLeft size={16} aria-hidden="true" />{backLabel}</button>
      {error && <p className="alert error" role="alert">{error}</p>}
      <header className="service-detail-heading record-header">
        <div>
          <p className="record-code">{s.codigo} / DETALHES DO SERVIÇO</p>
          <h1>{s.titulo}</h1>
          <p>{s.cliente_nome} · Versão {s.numero}</p>
        </div>
        {primaryAction}
      </header>
      <ol className="record-flow" aria-label="Etapas do serviço">
        <li data-state="done"><strong>Execução</strong><small>{day(s.executado_em)}</small></li>
        <li data-tone="documentation" data-state={missingDocuments ? "attention" : attachments.length ? "done" : undefined}><strong>Documentação</strong><small>{missingDocuments ? "Pendência documental" : attachments.length ? attachments.length + (attachments.length === 1 ? " arquivo" : " arquivos") : "Nenhum arquivo anexado"}</small></li>
        <li data-tone="review" data-state={!active ? undefined : firstPending ? "attention" : !unbilled || s.liberacao_id ? "done" : undefined}><strong>Conferência</strong><small>{!active ? "Serviço cancelado" : firstPending ? "Pendência obrigatória" : !unbilled || s.liberacao_id ? "Liberação registrada" : "Em conferência"}</small></li>
        <li data-tone="approval" data-state={s.decisao === "APROVADO" ? "done" : needsCorrection ? "attention" : undefined}><strong>Aceite</strong><small>{acceptanceState}</small></li>
        <li data-tone={unbilled ? "ready" : "billed"} data-state={financeState === "Bloqueado" ? "blocked" : !unbilled || s.liberacao_id ? "done" : undefined}><strong>Faturamento</strong><small>{financeState}</small></li>
      </ol>
      <nav className="record-tabs" aria-label="Seções da ficha">
        {recordSections.filter(([key]) => key !== "communications" || operation).map(([key, label]) => (
          <a href={detailHref(key)} key={key} aria-current={detailTab === key ? "page" : undefined} onClick={(event) => followWorkspaceLink(event, () => setDetailTab(key))}>
            {label}{key === "pending" && openPendencies.length > 0 && <small>{openPendencies.length}</small>}
          </a>
        ))}
      </nav>
      <div className="record-layout">
        <div className="record-content">
          {detailTab === "communications" && operation && <ServiceCommunications serviceId={id} canSend={active} />}
          {detailTab === "overview" && <>
            <section className="record-next" data-blocked={financeState === "Bloqueado"}>
              <p className="record-next-label"><Clock size={15} aria-hidden="true" /> {financeState === "Bloqueado" ? "Ação necessária" : "Próximo passo"}</p>
              <h2>{nextStep}</h2>
              {active && unbilled && !s.liberacao_id && blockers && (blockers.aceite || firstPending) ? (
                <section className="record-blockers" aria-label="Condições para liberar">
                  <h3>O que falta para liberar o serviço?</h3>
                  <ul>
                    {blockers.pendencias.map((item) => (
                      <li key={item.id}><a href={`#pendencia-${item.id}`} onClick={(event) => openPending(event, item.id)}>{item.descricao}</a></li>
                    ))}
                    {blockers.aceite && <li><span>{needsCorrection ? "Atender os ajustes pedidos pelo cliente." : "Receber o aceite do cliente."}</span>
                      {operation && (firstPending || needsCorrection) && <button className="text-button" onClick={needsCorrection ? () => setModal("version") : openReview}>{needsCorrection ? "Revisar ajuste" : "Gerar link de revisão"}</button>}
                    </li>}
                  </ul>
                </section>
              ) : <p>{!active ? "Consulte os registros do serviço nas abas da ficha."
                : s.faturamento_id ? `${s.referencia_nota} · Emissão ${day(s.emitido_em)}`
                  : s.liberacao_id ? "Aguardando o registro da nota emitida pela prestadora."
                    : financial ? "O financeiro já pode liberar este serviço." : "Aguardando a liberação pelo financeiro."}</p>}
              {(operation || financial) && active && unbilled && <button className="secondary" onClick={() => setModal("pending")}><Plus size={16} aria-hidden="true" /> Nova pendência</button>}
            </section>
            <section className="record-description"><h2>Execução</h2><p>{s.descricao}</p></section>
          </>}
          <section hidden={detailTab !== "overview" && detailTab !== "documents"} className="panel detail-section detail-documents" id="ficha-documentos-do-servico" tabIndex={-1}>
            <div className="section-heading">
              <div>
                <h2>Documentos e fotos</h2>
                <p>Selecione os arquivos que o cliente poderá acessar.</p>
              </div>
              {operation && active && (
                <label className="secondary upload">
                  <Paperclip size={16} />
                  {uploading ? "Enviando…" : "Anexar"}
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    className="record-file-input"
                    disabled={uploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || uploadLock.current) return;
                      const input = e.currentTarget;
                      uploadLock.current = true;
                      setUploading(true);
                      const body = new FormData();
                      body.append("file", file);
                      try {
                        await run(async () => {
                          await api(`/servicos/${id}/anexos`, {
                            method: "POST",
                            body,
                          });
                          await load();
                        });
                      } catch {
                        /* Error is shown by run. */
                      } finally {
                        uploadLock.current = false;
                        setUploading(false);
                        input.value = "";
                      }
                    }}
                  />
                </label>
              )}
            </div>
            <div className="record-file-list">{(detailTab === "overview" ? attachments.slice(0, 4) : attachments)
              .map((a: AttachmentFile) => (
                <div className="file-row" key={a.id} data-attachment-removing={attachmentActions.removing === a.id || undefined}>
                  <input
                    type="checkbox"
                    aria-label={`Compartilhar ${a.nome}`}
                    checked={selectedFiles.includes(a.id)}
                    disabled={!operation || Boolean(s.publicada_em) || attachmentActions.removing === a.id}
                    onChange={(e) =>
                      setSelectedFiles((f) =>
                        e.target.checked
                          ? [...f, a.id]
                          : f.filter((i) => i !== a.id),
                      )
                    }
                  />
                  <FileText size={20} />
                  <div>
                    <strong>{a.nome}</strong>
                    <small>
                      {Math.ceil(Number(a.tamanho_bytes) / 1024)} KB ·{" "}
                      {selectedFiles.includes(a.id)
                        ? "Selecionado para revisão"
                        : "Acesso interno"}
                    </small>
                  </div>
                  <AttachmentButtons file={a} actions={attachmentActions} canRemove={operation && active}
                    download={() => void downloadAttachment(id, a.id, a.nome, run)} />
                </div>
              ))}</div>
            {attachments.length === 0 && (
              <p className="record-empty">{operation && active
                ? "Nenhum arquivo anexado. Adicione a ordem de serviço ou os registros da execução."
                : "Nenhum arquivo anexado."}</p>
            )}
            {detailTab === "overview" && attachments.length > 4 && (
              <button className="text-button" onClick={() => setDetailTab("documents")}>Ver todos os {attachments.length} arquivos</button>
            )}
            {uploading && <p role="status">Enviando documento…</p>}
            <AttachmentDialogs actions={attachmentActions} />
            {s.publicada_em && (
              <p className="muted caption">
                Seleção congelada na publicação. Uma nova versão permite alterar
                os arquivos compartilhados.
              </p>
            )}
          </section>
          <section hidden={detailTab !== "pending"} className="panel detail-section" id="ficha-pendencias-do-servico" tabIndex={-1}>
            <div className="section-heading">
              <h2>
                Pendências{" "}
                <span className="count">
                  {
                    s.pendencias.filter((p: Row) => p.situacao === "ABERTA")
                      .length
                  }
                </span>
              </h2>
              {(operation || financial) && active && unbilled && (
                <button
                  className="secondary"
                  onClick={() => setModal("pending")}
                >
                  <Plus size={16} />
                  Nova pendência
                </button>
              )}
            </div>
            {s.pendencias.map((p: Row) => (
              <div className="pending-row" id={`pendencia-${p.id}`} key={p.id} tabIndex={-1}>
                <span
                  className={`pending-indicator ${p.situacao === "RESOLVIDA" ? "resolved" : ""}`}
                >
                  {p.situacao === "RESOLVIDA" ? (
                    <Check size={15} />
                  ) : (
                    <Clock size={15} />
                  )}
                </span>
                <div>
                  <strong>{p.descricao}</strong>
                  <small>
                    {p.obrigatoria ? "Obrigatória" : "Opcional"} ·{" "}
                    {team.find((u) => u.id === p.responsavel_usuario_id)?.nome}{" "}
                    {p.prazo && `· Prazo ${day(p.prazo.slice(0, 10))}`}
                  </small>
                  {p.resolucao && (
                    <small>
                      {p.resolucao}{" "}
                      {p.referencia_pedido_compra &&
                        `· Pedido ${p.referencia_pedido_compra}`}
                    </small>
                  )}
                </div>
                {(operation || financial) && active &&
                  (unbilled || (p.situacao === "ABERTA" && !p.obrigatoria)) &&
                  (p.tipo !== "PEDIDO_COMPRA" || p.situacao !== "ABERTA" || financial) && (
                  <button
                    className="text-button"
                    onClick={() => setModal(`pending:${p.id}`)}
                  >
                    {p.situacao === "ABERTA" ? "Resolver" : "Reabrir"}
                  </button>
                )}
              </div>
            ))}
            {s.pendencias.length === 0 && (
              <Empty>Nenhuma pendência cadastrada.</Empty>
            )}
          </section>
          <section hidden={detailTab !== "history"} className="panel detail-section" id="ficha-historico-do-servico" tabIndex={-1}>
            <h2>Histórico do serviço</h2>
            <details className="service-history">
              <summary>Ver eventos ({s.eventos_auditoria.length})</summary>
              <div className="timeline">
                {events.map((event: Row) => (
                    <div key={event.id}>
                      <span className="timeline-dot" />
                      <div>
                        <strong>
                          {serviceEventLabel(event.acao)}
                        </strong>
                        <small>
                          {day(event.ocorrido_em)} ·{" "}
                          {event.origem === "EXTERNA"
                            ? "Cliente · identidade declarada"
                            : (team.find((t) => t.id === event.autor_usuario_id)
                                ?.nome ?? "Sistema")}
                        </small>
                        {event.justificativa && <p>{event.justificativa}</p>}
                      </div>
                    </div>
                  ))}
              </div>
            </details>
          </section>
          <section className="panel detail-section" hidden={detailTab !== "versions"}>
            <h2>Versões e decisões anteriores</h2>
              {[...s.versoes_servico].sort((a, b) => b.numero - a.numero).map((v: Row) => {
                const response = s.respostas_aceite.find(
                  (r: Row) => r.versao_id === v.id,
                );
                return (
                  <div key={v.id} className="version-row">
                    <strong>
                      Versão {v.numero} · {v.titulo}{v.id === s.versao_vigente_id && <small> · Vigente</small>}
                    </strong>
                    <p>
                      {money(v.valor_centavos)} · {v.descricao}
                    </p>
                    {response && (
                      <p>
                        <Badge value={response.decisao} />{" "}
                        {response.nome_informado} · identidade declarada ·{" "}
                        {day(response.respondido_em)}{" "}
                        {response.motivo_correcao &&
                          `· ${response.motivo_correcao}`}
                      </p>
                    )}
                  </div>
                );
              })}
          </section>
          <section hidden={detailTab !== "versions"} className="panel detail-section" id="ficha-links-do-servico" tabIndex={-1}>
            <div className="section-heading"><h2>Links de revisão</h2>
              {operation && active && <button className="secondary" onClick={openReview}><LinkIcon size={16} aria-hidden="true" /> Criar link</button>}
            </div>
            <p className="muted caption">
              Gerar ou copiar um link não confirma o envio ao cliente.
            </p>
            {s.solicitacoes_aceite.length === 0 && <p className="muted caption">Nenhum link gerado.</p>}
            {s.solicitacoes_aceite.map((r: Row) => (
              <div className="request-row" key={r.id}>
                <strong>
                  Versão{" "}
                  {
                    s.versoes_servico.find((v: Row) => v.id === r.versao_id)
                      ?.numero
                  }
                </strong>
                <small>
                  {r.revogada_em
                    ? "Revogado"
                    : new Date(r.expira_em) < new Date()
                      ? "Expirado"
                      : `Válido até ${day(r.expira_em)}`}
                </small>
                <small>
                  {r.primeira_visualizacao_em
                    ? `Visualizado ${day(r.primeira_visualizacao_em)}`
                    : "Aguardando visualização"}
                </small>
                {operation && !r.revogada_em && active && (
                  <button
                    className="text-button"
                    onClick={() =>
                      void action(`solicitacoes/${r.id}/revogar`).catch(
                        () => {},
                      )
                    }
                  >
                    Revogar acesso
                  </button>
                )}
              </div>
            ))}
          </section>
          {detailTab === "overview" && (
            <section className="record-recent">
              <div className="section-heading"><h2>Atividade recente</h2><button className="text-button" onClick={() => setDetailTab("history")}>Ver histórico</button></div>
              {events.length ? <ol>{events.slice(0, 3).map((event: Row) => (
                <li key={event.id}><strong>{serviceEventLabel(event.acao)}</strong><small>{day(event.ocorrido_em)}</small></li>
              ))}</ol> : <p>Nenhum evento registrado.</p>}
            </section>
          )}
        </div>
        <aside className="record-aside">
          <section className="panel service-facts-panel" id="ficha-dados-do-servico" tabIndex={-1}>
            <h2>Informações do serviço</h2>
            <dl className="facts">
              <div className="record-amount">
                <dt>Valor executado</dt>
                <dd>{money(s.valor_centavos)}</dd>
              </div>
              <div><dt>Situação financeira</dt><dd data-blocked={financeState === "Bloqueado"}>{financeState}</dd></div>
              <div><dt>Situação operacional</dt><dd>{!active ? "Cancelado" : firstPending ? "Pendência obrigatória" : needsCorrection ? "Ajustes solicitados" : blockers?.aceite ? "Aguardando aceite" : "Execução registrada"}</dd></div>
              <div><dt>Cliente</dt><dd>{s.cliente_nome}</dd></div>
              <div><dt>Data de execução</dt><dd>{day(s.executado_em)}</dd></div>
              {s.faturamento_id && (
                <div><dt>Nota registrada</dt><dd>{s.referencia_nota} · {day(s.emitido_em)}</dd></div>
              )}
              <div>
                <dt>Responsável</dt>
                <dd>{s.responsavel_nome}</dd>
              </div>
              <div>
                <dt>Local</dt>
                <dd>{s.local ?? "—"}</dd>
              </div>
              <div>
                <dt>Aceite</dt>
                <dd>
                  {s.exige_aceite
                    ? (statusNames[s.decisao] ?? "Aguardando aprovação")
                    : "Dispensado"}
                </dd>
              </div>
            </dl>
            <div className="service-tools" aria-label="Opções da ficha">
              <button className="secondary" onClick={() => setModal("report")}>
                <Download size={16} aria-hidden="true" /> Relatório PDF
              </button>
              {operation && active && unbilled && (
                <button className="secondary" onClick={() => setModal("version")}>Criar nova versão</button>
              )}
              {operation && (
                <button className="secondary" onClick={() => {
                  setModal("duplicate");
                  setDuplicateClients(null);
                  void api<Row[]>("/clientes").then(setDuplicateClients).catch((e) => {
                    setModal("");
                    setError(e.message);
                  });
                }}>Duplicar serviço</button>
              )}
              {financial && s.faturamento_id && <button className="secondary" onClick={() => setModal(`correction:${s.faturamento_id}`)}>Corrigir registro da nota</button>}
              {operation && active && <button className="danger-link" onClick={() => setModal("cancel")}>Cancelar serviço</button>}
            </div>
            {s.cancelado_em && (
              <p className="alert error">
                Cancelado em {day(s.cancelado_em)} · {s.motivo_cancelamento}
              </p>
            )}
          </section>
        </aside>
      </div>
      {modal === "duplicate" && (
        <Modal title="Duplicar serviço" close={() => setModal("")}>
          <p className="muted">Revise os dados e informe a data de execução da cópia.</p>
          {duplicateClients ? (
            <VersionForm
              duplicate initial={s} clients={duplicateClients} team={team}
              onSave={async (data) => {
                await run(async () => {
                  const created = await post("/servicos", data);
                  onDuplicate(created.id);
                }, "Serviço duplicado.");
              }}
            />
          ) : <p role="status">Carregando clientes…</p>}
        </Modal>
      )}
      {modal === "report" && (
        <Modal title="Relatório de execução" close={() => setModal("")}>
          <SimpleForm label="Baixar PDF" submit={async (values) => {
            const version = s.versoes_servico.find((item: Row) => item.id === values.versao);
            if (!version) return;
            const query = version.id === s.versao_vigente_id && !version.publicada_em
              ? `?anexos=${encodeURIComponent(selectedFiles.join(","))}`
              : "";
            await run(
              () => downloadServiceFile(`/api/servicos/${id}/relatorio/${version.id}${query}`, `${s.codigo}-v${version.numero}.pdf`),
              "Relatório baixado.",
            );
          }}>
            <Field label="Versão do serviço">
              <select name="versao" defaultValue={s.versao_vigente_id} required>
                {[...s.versoes_servico].sort((a, b) => b.numero - a.numero).map((version: Row) => (
                  <option key={version.id} value={version.id}>Versão {version.numero}</option>
                ))}
              </select>
            </Field>
            <p className="muted">Para a versão atual ainda em edição, o PDF usa os arquivos marcados em Documentos e fotos.</p>
          </SimpleForm>
        </Modal>
      )}
      {modal === "version" && (
        <Modal title="Nova versão do serviço" close={() => setModal("")}>
          <VersionForm
            initial={s}
            onSave={(d) =>
              action("versoes", { ...d, anexo_ids: selectedFiles })
            }
          />
        </Modal>
      )}
      {modal === "share" && (
        <Modal title="Enviar para revisão" close={() => setModal("")}>
          <SimpleForm
            label="Gerar link"
            submit={async (d) => {
              const contact = reviewContacts.find((item) => item.id === d.contato_id);
              if (!contact) throw new Error("Selecione um contato ativo do cliente.");
              const number = contact.tipo_canal === "WHATSAPP"
                ? String(contact.contato_profissional).replace(/[\s().-]/g, "").replace(/^\+/, "")
                : "";
              await run(async () => {
                const result = await post(`/servicos/${id}/compartilhar`, {
                  contato_id: contact.id,
                  anexo_ids: selectedFiles,
                });
                setReviewShare({
                  contactId: contact.id,
                  requestId: result.id,
                  url: result.url,
                  whatsapp: /^[1-9]\d{9,14}$/.test(number) ? { name: contact.nome, number } : null,
                  email: contact.tipo_canal === "EMAIL" ? String(contact.contato_profissional) : null,
                });
                await load();
              });
            }}
          >
            <p className="muted">
              O cliente acessa somente os arquivos selecionados desta versão.
            </p>
            <Field label="Contato destinatário">
              <select
                name="contato_id"
                required
                value={reviewContactId}
                onChange={(event) => {
                  setReviewContactId(event.target.value);
                  setReviewShare(null);
                }}
              >
                <option value="">Selecione</option>
                {reviewContacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome} · {c.contato_profissional}
                    {c.tipo_canal === "WHATSAPP" ? " · WhatsApp" : ""}
                  </option>
                ))}
              </select>
            </Field>
            {!reviewContacts.some((contact) => contact.tipo_canal === "WHATSAPP") && (
              <p className="muted">Para enviar por WhatsApp, adicione um contato desse tipo em Clientes.</p>
            )}
          </SimpleForm>
          {share && (
            <div className="share-result">
              <Field label="Link privado">
                <input value={share.url} readOnly />
              </Field>
              <div className="heading-actions">
                <button
                  className="secondary"
                  onClick={() => void navigator.clipboard.writeText(share.url)}
                >
                  Copiar link
                </button>
                <a
                  className="text-button"
                  href={share.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir revisão
                </a>
              </div>
              {share.whatsapp && (
                <ReviewWhatsApp key={share.requestId} serviceId={id} requestId={share.requestId}
                  reviewUrl={share.url} name={share.whatsapp.name} number={share.whatsapp.number}
                  onAccepted={() => void load()} />
              )}
              {share.email && (
                <ReviewEmail key={share.requestId} serviceId={id} requestId={share.requestId}
                  reviewUrl={share.url} recipient={share.email} onAccepted={() => void load()} />
              )}
            </div>
          )}
        </Modal>
      )}
      {modal === "pending" && (
        <Modal title="Nova pendência" close={() => setModal("")}>
          <SimpleForm
            submit={(d) =>
              action("pendencias", {
                ...d,
                prazo: d.prazo || null,
                obrigatoria: d.obrigatoria === "on",
              })
            }
          >
            <Field label="Tipo">
              <select name="tipo">
                <option value="PEDIDO_COMPRA">Pedido de compra</option>
                <option value="DOCUMENTO">Documento</option>
                <option value="OUTRO">Outro</option>
              </select>
            </Field>
            <Field label="Descrição">
              <input name="descricao" required />
            </Field>
            <Field label="Responsável">
              <select name="responsavel_usuario_id">
                {team
                  .filter((u) => u.situacao === "ATIVO")
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nome}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Prazo (opcional)">
              <input name="prazo" type="date" />
            </Field>
            <label className="checkbox">
              <input name="obrigatoria" type="checkbox" defaultChecked />
              Obrigatória para liberar
            </label>
          </SimpleForm>
        </Modal>
      )}
      {modal.startsWith("pending:") &&
        (() => {
          const p = s.pendencias.find((p: Row) => p.id === modal.split(":")[1]);
          return (
            <Modal
              title={
                p.situacao === "ABERTA"
                  ? "Resolver pendência"
                  : "Reabrir pendência"
              }
              close={() => setModal("")}
            >
              <SimpleForm
                submit={(d) =>
                  action(`pendencias/${p.id}`, {
                    ...d,
                    acao: p.situacao === "ABERTA" ? "RESOLVER" : "REABRIR",
                  })
                }
              >
                <Field label="Justificativa / resolução">
                  <textarea name="justificativa" required />
                </Field>
                {p.situacao === "ABERTA" && p.tipo === "PEDIDO_COMPRA" && (
                  <Field label="Referência do pedido conferido">
                    <input name="referencia_pedido_compra" required />
                  </Field>
                )}
              </SimpleForm>
            </Modal>
          );
        })()}
      {modal === "invoice" && (
        <Modal title="Registrar faturamento" close={() => setModal("")}>
          <SimpleForm
            label="Registrar nota"
            submit={(d) =>
              action("faturar", { ...d, valor_centavos: s.valor_centavos })
            }
          >
            <p>Valor integral de {money(s.valor_centavos)}</p>
            <Field label="Referência da nota">
              <input name="referencia_nota" required />
            </Field>
            <Field label="Data de emissão">
              <input
                name="emitido_em"
                type="date"
                defaultValue={today()}
                required
              />
            </Field>
            <Field label="Observação (opcional)">
              <textarea name="observacao" />
            </Field>
          </SimpleForm>
        </Modal>
      )}
      {modal.startsWith("correction:") && (
        <Modal title="Corrigir faturamento" close={() => setModal("")}>
          <SimpleForm
            submit={(d) =>
              action("faturamento/corrigir", {
                faturamento_id: modal.slice("correction:".length),
                justificativa: d.justificativa,
                ...(d.substituir === "on"
                  ? {
                      substituicao: {
                        referencia_nota: d.referencia_nota,
                        emitido_em: d.emitido_em,
                        valor_centavos: s.faturado_centavos,
                      },
                    }
                  : {}),
              })
            }
          >
            <Field label="Justificativa e referência no sistema emissor">
              <textarea name="justificativa" required />
            </Field>
            <label className="checkbox">
              <input type="checkbox" name="substituir" />
              Substituir por nova nota nesta operação
            </label>
            <Field label="Nova referência (para substituição)">
              <input name="referencia_nota" />
            </Field>
            <Field label="Data de emissão da substituição">
              <input name="emitido_em" type="date" defaultValue={today()} />
            </Field>
          </SimpleForm>
        </Modal>
      )}
      {modal === "cancel" && (
        <Modal title="Cancelar serviço" close={() => setModal("")}>
          <SimpleForm
            label="Confirmar cancelamento"
            destructive
            submit={(d) => action("cancelar", d)}
          >
            <p>O histórico e os registros de faturamento serão preservados.</p>
            <Field label="Motivo do cancelamento">
              <textarea name="justificativa" required />
            </Field>
          </SimpleForm>
        </Modal>
      )}
    </div>
  );
}
async function downloadAttachment(
  service: string,
  id: string,
  name: string,
  run: any,
) {
  await run(
    () => downloadServiceFile(`/api/servicos/${service}/anexos/${id}`, name),
    "Download concluído.",
  );
}
async function downloadServiceFile(path: string, name: string) {
    const r = await fetch(path, {
      headers: companyHeaders(),
    });
    if (!r.ok) throw new Error("Arquivo indisponível.");
    const url = URL.createObjectURL(await r.blob()),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function ProfileAvatar({
  name,
  photo,
}: {
  name: string;
  photo?: string | null;
}) {
  return (
    <span className="avatar settings-avatar" aria-hidden="true" title={name}>
      {photo ? (
        <img src={photo} alt="" />
      ) : (
        name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0])
          .join("")
          .toUpperCase()
      )}
    </span>
  );
}

async function prepareProfilePhoto(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 8_000_000
  )
    throw new Error("Escolha uma imagem JPG, PNG ou WebP de até 8 MB.");
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const size = Math.min(image.width, image.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Não foi possível preparar a foto.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 192, 192);
    ctx.drawImage(
      image,
      (image.width - size) / 2,
      (image.height - size) / 2,
      size,
      size,
      0,
      0,
      192,
      192,
    );
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    image.close();
  }
}

function Company({
  company,
  me,
  run,
  refresh,
  admin,
  section,
  onSectionChange,
}: {
  company: Row;
  me: Row;
  run: any;
  refresh: () => Promise<void>;
  admin: boolean;
  section: SettingsSection;
  onSectionChange: (section: SettingsSection) => void;
}) {
  const [team, setTeam] = useState<Row[]>([]),
    [editing, setEditing] = useState<Row | null>(null),
    [error, setError] = useState("");
  const [photo, setPhoto] = useState<string | null>(
    company.perfil_foto ?? null,
  );
  const [photoError, setPhotoError] = useState("");
  const [photoLoading, setPhotoLoading] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [memberRole, setMemberRole] = useState("");
  const [teamLoading, setTeamLoading] = useState(true);
  const roleDescriptions: Record<string, string> = {
    ADMIN: "Gerencia empresa, convites, acessos e assinatura.",
    OPERACAO: "Registra serviços, anexa documentos e acompanha revisões.",
    FINANCEIRO: "Confere, libera e registra o faturamento dos serviços.",
  };
  const roleLabels: Record<string, string> = {
    ADMIN: "Administrador",
    OPERACAO: "Operação",
    FINANCEIRO: "Financeiro",
  };
  const sections: { id: SettingsSection; label: string; hint: string; Icon: typeof Building2 }[] = [
    {
      id: "empresa",
      label: "Empresa",
      hint: "Identidade e links de revisão",
      Icon: Building2,
    },
    {
      id: "conta",
      label: "Sua conta",
      hint: "Foto, contato e acesso",
      Icon: UserRound,
    },
    {
      id: "equipe",
      label: "Equipe",
      hint: "Pessoas e permissões",
      Icon: Users,
    },
    ...(admin
      ? [
          {
            id: "assinatura" as const,
            label: "Assinatura",
            hint: "Plano e cobrança",
            Icon: CreditCard,
          },
          {
            id: "integrations" as const,
            label: "Integrações",
            hint: "Conexão de e-mail",
            Icon: Mail,
          },
        ]
      : []),
  ];
  async function load() {
    try {
      setTeamLoading(true);
      setError("");
      const [members, profiles] = await Promise.all([
        api<Row[]>("/equipe"),
        api<Row[]>("/equipe/perfis"),
      ]);
      const profileById = new Map(
        profiles.map((profile) => [profile.id, profile]),
      );
      setTeam(
        members.map((member) => ({ ...member, ...profileById.get(member.id) })),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setTeamLoading(false);
    }
  }
  useEffect(() => {
    if (section === "equipe") void load();
  }, [section, company.id]);
  const search = memberSearch.trim().toLocaleLowerCase("pt-BR");
  const visibleMembers = team.filter(
    (member) =>
      (!memberRole || member.papeis.includes(memberRole)) &&
      [member.nome, member.email, member.cargo].some((value) =>
        value?.toLocaleLowerCase("pt-BR").includes(search),
      ),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>
            Configurações<span className="title-dot">.</span>
          </h1>
          <p>Gerencie seu acesso e as preferências da empresa.</p>
        </div>
      </div>
      {error && (
        <p role="alert" className="alert error">
          {error}
        </p>
      )}
      <div className="settings-layout">
        <nav
          className="settings-navigation"
          aria-label="Seções das configurações"
        >
          {sections.map(({ id, label, hint, Icon }) => (
            <a
              href={workspaceHref({ page: "configuracoes", settings: id })}
              key={id}
              aria-label={label}
              aria-describedby={"settings-hint-" + id}
              aria-current={section === id ? "true" : undefined}
              onClick={(event) => followWorkspaceLink(event, () => onSectionChange(id))}
            >
              <Icon size={19} aria-hidden="true" />
              <span>
                <strong>{label}</strong>
                <small id={"settings-hint-" + id}>{hint}</small>
              </span>
            </a>
          ))}
        </nav>
        <div className="settings-content">
          {admin && section === "integrations" && <EmailIntegrationSettings />}
          {admin && section === "assinatura" && (
            <SubscriptionCard
              onExport={() => void downloadExport(run).catch(() => {})}
            />
          )}
          {section === "empresa" && (
            <section className="panel" id="dados-empresa">
              <h2>Dados da empresa</h2>
              {admin ? (
                <SimpleForm
                  label="Salvar alterações"
                  submit={async (d) => {
                    await run(async () => {
                      await patch("/empresa", {
                        nome: d.nome,
                        razao_social: d.razao_social,
                        documento: d.documento,
                        email_contato: d.email_contato,
                        telefone: d.telefone,
                        validade_link_dias: Number(d.validade_link_dias),
                      });
                      await refresh();
                    });
                  }}
                >
                  <Field label="Nome da empresa">
                    <input
                      name="nome"
                      defaultValue={company.nome}
                      required
                      aria-describedby="company-name-hint"
                    />
                  </Field>
                  <p
                    id="company-name-hint"
                    className="settings-field-hint muted"
                  >
                    Nome exibido no espaço de trabalho e nas páginas de revisão.
                  </p>
                  <div className="settings-fields">
                    <Field label="Razão social">
                      <input
                        name="razao_social"
                        defaultValue={company.razao_social ?? ""}
                        maxLength={180}
                      />
                    </Field>
                    <Field label="CNPJ ou documento">
                      <input
                        name="documento"
                        defaultValue={company.documento ?? ""}
                        maxLength={30}
                      />
                    </Field>
                    <Field label="E-mail da empresa">
                      <input
                        name="email_contato"
                        type="email"
                        defaultValue={company.email_contato ?? ""}
                        maxLength={254}
                      />
                    </Field>
                    <Field label="Telefone da empresa">
                      <input
                        name="telefone"
                        type="tel"
                        defaultValue={company.telefone ?? ""}
                        maxLength={40}
                      />
                    </Field>
                  </div>
                  <h3>Revisão de serviços</h3>
                  <Field label="Validade dos links de revisão (dias)">
                    <input
                      aria-describedby="review-link-hint"
                      name="validade_link_dias"
                      type="number"
                      min={1}
                      max={90}
                      defaultValue={company.validade_link_dias}
                      required
                    />
                  </Field>
                  <p
                    id="review-link-hint"
                    className="settings-field-hint muted"
                  >
                    Defina de 1 a 90 dias para novos links enviados aos
                    clientes.
                  </p>
                </SimpleForm>
              ) : (
                <p>{company.nome}</p>
              )}
            </section>
          )}
          {section === "conta" && (
            <section className="panel" id="minha-conta">
              <h2>Sua conta</h2>
              <div className="settings-profile">
                <ProfileAvatar name={me.usuario.nome} photo={photo} />
                <div>
                  <strong>{me.usuario.nome}</strong>
                  <p className="muted">{me.usuario.email}</p>
                  <p className="muted">
                    {company.papeis
                      .map((role: string) => roleLabels[role])
                      .join(", ")}
                  </p>
                </div>
              </div>
              <SimpleForm
                label="Salvar perfil"
                submit={async (d) => {
                  if (photoLoading) return;
                  await run(async () => {
                    await patch("/perfil", {
                      cargo: d.cargo,
                      telefone: d.telefone,
                      foto: photo,
                    });
                    await refresh();
                  }, "Perfil atualizado.");
                }}
              >
                <h3>Perfil nesta empresa</h3>
                <p className="muted">
                  A foto, o cargo e o telefone profissional ficam visíveis para
                  a sua equipe.
                </p>
                <div className="settings-fields">
                  <Field label="Cargo">
                    <input
                      name="cargo"
                      defaultValue={company.perfil_cargo ?? ""}
                      maxLength={100}
                    />
                  </Field>
                  <Field label="Telefone profissional">
                    <input
                      name="telefone"
                      type="tel"
                      defaultValue={company.perfil_telefone ?? ""}
                      maxLength={40}
                    />
                  </Field>
                </div>
                <label className="field">
                  <span>Foto de perfil</span>
                  <span className="settings-photo-picker">
                    <input
                      type="file"
                      aria-label="Foto de perfil"
                      aria-describedby="settings-photo-formats"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={photoLoading}
                      onChange={async (event) => {
                        const file = event.currentTarget.files?.[0];
                        event.currentTarget.value = "";
                        if (!file) return;
                        setPhotoLoading(true);
                        setPhotoError("");
                        try {
                          setPhoto(await prepareProfilePhoto(file));
                        } catch (e) {
                          setPhotoError((e as Error).message);
                        } finally {
                          setPhotoLoading(false);
                        }
                      }}
                    />
                    <span className="settings-photo-action" aria-hidden="true"><Upload size={15} /> Escolher imagem</span>
                    <small id="settings-photo-formats">JPEG, PNG ou WebP</small>
                  </span>
                </label>
                {photoLoading && <p role="status">Preparando foto…</p>}
                {photoError && (
                  <p role="alert" className="alert error">
                    {photoError}
                  </p>
                )}
                {photo && (
                  <button
                    className="secondary settings-remove-photo"
                    type="button"
                    disabled={photoLoading}
                    onClick={() => setPhoto(null)}
                  >
                    Remover foto
                  </button>
                )}
              </SimpleForm>
            </section>
          )}
          {section === "conta" && (
            <section className="panel settings-security">
              <h2>Segurança da conta</h2>
              <p className="muted">
                O link de redefinição será enviado para o seu e-mail de acesso.
              </p>
              <SimpleForm
                label="Enviar link de redefinição"
                submit={async () => {
                  await run(
                    () =>
                      post("/auth/request-password-reset", {
                        email: me.usuario.email,
                        redirectTo: location.origin,
                      }),
                    "Solicitação enviada. Confira seu e-mail.",
                  );
                }}
              >
                {null}
              </SimpleForm>
            </section>
          )}
          {section === "equipe" && (
            <section className="panel" id="equipe">
              <h2>Equipe</h2>
              <div className="settings-fields">
                <Field label="Buscar pessoa">
                  <input
                    type="search"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Nome, e-mail ou cargo"
                  />
                </Field>
                <Field label="Filtrar por papel">
                  <select
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value)}
                  >
                    <option value="">Todos os papéis</option>
                    {Object.entries(roleLabels).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              {teamLoading && <p role="status">Carregando equipe…</p>}
              {!teamLoading && !error && !visibleMembers.length && (
                <p className="muted">Nenhuma pessoa encontrada.</p>
              )}
              {!teamLoading &&
                visibleMembers.map((u) => (
                  <div className="team-row" key={u.id}>
                    <ProfileAvatar name={u.nome} photo={u.foto} />
                    <div>
                      <strong>{u.nome}</strong>
                      <small>
                        {u.cargo && <span>{u.cargo} · </span>}
                        {u.email} ·{" "}
                        {u.situacao === "ATIVO" ? "Ativo" : "Inativo"}
                      </small>
                      {u.telefone && <small>{u.telefone}</small>}
                    </div>
                    <span className="muted">
                      {u.papeis
                        .map((role: string) => roleLabels[role] ?? role)
                        .join(", ")}
                    </span>
                    {admin && (
                      <button
                        className="text-button"
                        onClick={() => setEditing(u)}
                      >
                        Editar permissões
                      </button>
                    )}
                  </div>
                ))}
            </section>
          )}
          {section === "equipe" && (
            <section className="panel settings-roles">
              <h2>Papéis e permissões</h2>
              <dl>
                {Object.entries(roleLabels).map(([key, label]) => (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd className="muted">{roleDescriptions[key]}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {admin && section === "equipe" && (
            <section className="panel invite-panel" id="convites">
              <h2>Convidar para a equipe</h2>
              <SimpleForm
                label="Enviar convite por e-mail"
                submit={async (d) => {
                  await run(
                    () =>
                      post("/convites", { email: d.email, papeis: [d.papel] }),
                    "Convite enviado.",
                  );
                }}
              >
                <Field label="E-mail profissional">
                  <input name="email" type="email" required />
                </Field>
                <Field label="Papel inicial">
                  <select name="papel">
                    <option value="OPERACAO">Operação</option>
                    <option value="FINANCEIRO">Financeiro</option>
                    <option value="ADMIN">Administrador</option>
                  </select>
                </Field>
              </SimpleForm>
            </section>
          )}
        </div>
      </div>
      {editing && (
        <Modal
          title={`Permissões de ${editing.nome}`}
          close={() => setEditing(null)}
        >
          <SimpleForm
            submit={async (d) => {
              await run(async () => {
                await patch(`/equipe/${editing.id}`, {
                  situacao: d.situacao,
                  papeis: ["ADMIN", "OPERACAO", "FINANCEIRO"].filter(
                    (p) => d[p] === "on",
                  ),
                });
                setEditing(null);
                await load();
                await refresh();
              });
            }}
          >
            <Field label="Situação">
              <select name="situacao" defaultValue={editing.situacao}>
                <option value="ATIVO">Ativo</option>
                <option value="INATIVO">Inativo</option>
              </select>
            </Field>
            {["ADMIN", "OPERACAO", "FINANCEIRO"].map((p) => (
              <label key={p} className="checkbox">
                <input
                  name={p}
                  type="checkbox"
                  defaultChecked={editing.papeis.includes(p)}
                />
                <span>
                  <strong>{roleLabels[p]}</strong>
                  <small className="muted">{roleDescriptions[p]}</small>
                </span>
              </label>
            ))}
          </SimpleForm>
        </Modal>
      )}
    </>
  );
}
function Review({ token }: { token: string }) {
  const [data, setData] = useState<Row | null>(null),
    [error, setError] = useState(""),
    [decision, setDecision] = useState("APROVADO"),
    [refreshing, setRefreshing] = useState(false);
  const attachmentActions = useAttachmentActions(`/revisao/${token}/anexos`, undefined, false);
  async function load() {
    setRefreshing(true);
    setError("");
    try {
      setData(await api(`/revisao/${token}`));
    } catch (e) {
      setData(null);
      setError((e as Error).message);
    } finally {
      setRefreshing(false);
    }
  }
  useEffect(() => {
    document.documentElement.dataset.theme = readTheme();
    void load();
  }, [token]);
  return (
    <div className="review">
      <header>
        <a className="brand" href="#">
          silevra<span>®</span>
        </a>
        <span>Revisão de serviço</span>
      </header>
      <main>
        {error && (
          <p role="alert" className="alert error">
            {error}
          </p>
        )}
        {!data && !error && <div className="loading">Carregando revisão…</div>}
        {data && (
          <>
            <div className="eyebrow">
              {data.empresa_nome} → {data.cliente_nome}
            </div>
            <h1>{data.titulo}</h1>
            <p className="muted">
              {data.codigo} · Versão {data.numero} · {day(data.executado_em)}
            </p>
            <section className="panel review-progress" aria-labelledby="review-progress-title">
              <div className="section-heading">
                <h2 id="review-progress-title">Acompanhamento do serviço</h2>
                <button className="text-button" disabled={refreshing} onClick={() => void load()}>
                  {refreshing ? "Atualizando…" : "Atualizar andamento"}
                </button>
              </div>
              <ol>
                <li><strong>Execução registrada</strong><small>{day(data.executado_em)}</small></li>
                <li aria-current={!data.resposta || data.resposta.decisao === "CORRECAO" ? "step" : undefined}>
                  <strong>Revisão do cliente</strong>
                  <small>{!data.resposta ? "Sua revisão está pendente" : data.resposta.decisao === "APROVADO" ? "Aceite confirmado" : "Ajustes encaminhados à prestadora"}</small>
                </li>
                <li aria-current={data.resposta?.decisao === "APROVADO" ? "step" : undefined}>
                  <strong>Faturamento</strong>
                  <small>{data.andamento === "FATURADO" ? "Faturamento registrado" : data.andamento === "LIBERADO" ? "Liberado para faturamento" : "Em conferência pela prestadora"}</small>
                </li>
              </ol>
              {!data.resposta && <a className="text-button" href="#sua-revisao">Ir para sua revisão</a>}
            </section>
            <section className="panel">
              <h2>Confira o que foi executado</h2>
              <p className="description">{data.descricao}</p>
              <dl className="facts">
                <div>
                  <dt>Valor do serviço</dt>
                  <dd>{money(data.valor_centavos)}</dd>
                </div>
                <div>
                  <dt>Local</dt>
                  <dd>{data.local ?? "—"}</dd>
                </div>
              </dl>
              {data.anexos.map((a: AttachmentFile) => (
                <div
                  className="file-row"
                  key={a.id}
                >
                  <a className="review-attachment-link" title="Baixar" href={`/api/revisao/${token}/anexos/${a.id}`}>
                    <FileText size={20} aria-hidden="true" />
                    <strong>{a.nome}</strong>
                    <Download size={18} aria-hidden="true" />
                  </a>
                  <AttachmentButtons file={a} actions={attachmentActions} />
                </div>
              ))}
              <AttachmentDialogs actions={attachmentActions} />
            </section>
            {data.resposta ? (
              <section className="panel confirmation">
                <span className="confirmation-check">
                  <Check size={28} />
                </span>
                <h2>
                  {data.resposta.decisao === "APROVADO"
                    ? "Aprovação registrada."
                    : "Pedido de correção registrado."}
                </h2>
                <p>
                  Resposta confirmada para o serviço{" "}
                  <strong>{data.codigo}</strong>, versão {data.numero}.
                </p>
                <p className="muted">
                  {data.resposta.nome_informado} · identidade declarada
                  <br />
                  {day(data.resposta.respondido_em)}
                </p>
                {data.resposta.motivo_correcao && (
                  <p>{data.resposta.motivo_correcao}</p>
                )}
              </section>
            ) : (
              <section className="panel" id="sua-revisao">
                <h2>Sua revisão</h2>
                <SimpleForm
                  label={
                    decision === "APROVADO"
                      ? "Confirmar aprovação"
                      : "Enviar pedido de correção"
                  }
                  submit={async (d) => {
                    await post(`/revisao/${token}/resposta`, {
                      ...d,
                      decisao: decision,
                    });
                    await load();
                  }}
                >
                  <div className="decision-options">
                    <button
                      type="button"
                      className={decision === "APROVADO" ? "selected" : ""}
                      aria-pressed={decision === "APROVADO"}
                      onClick={() => setDecision("APROVADO")}
                    >
                      <Check size={18} />
                      Aprovar serviço
                    </button>
                    <button
                      type="button"
                      className={decision === "CORRECAO" ? "selected" : ""}
                      aria-pressed={decision === "CORRECAO"}
                      onClick={() => setDecision("CORRECAO")}
                    >
                      Pedir correção
                    </button>
                  </div>
                  <Field label="Seu nome completo">
                    <input name="nome_informado" autoComplete="name" required />
                  </Field>
                  {decision === "CORRECAO" && (
                    <Field label="O que precisa ser corrigido?">
                      <textarea name="motivo_correcao" rows={4} required />
                    </Field>
                  )}
                  <p className="caption muted">
                    Seu nome será registrado como identidade declarada. Este
                    link não verifica sua identidade ou a titularidade do canal
                    de contato.
                  </p>
                </SimpleForm>
              </section>
            )}
            <p className="review-note">
              Acesso privado válido até {day(data.expira_em)}.
            </p>
          </>
        )}
      </main>
      <footer>Organizado com Silevra Serviços.</footer>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
