import { useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import { api, day } from "./api";

type Pending = {
  id: string;
  servico_id: string;
  descricao: string;
  codigo: string;
  cliente_nome?: string;
  prazo: string | null;
  vencida: boolean | null;
  evento_id: string;
  ocorrido_em: string | null;
};
type Action = {
  servico_id: string;
  codigo: string;
  titulo: string;
  cliente_nome: string;
  responsavel_nome: string;
  executado_em: string;
  acao: "CORRIGIR" | "LIBERAR" | "FATURAR";
};
export type PendingFeed = {
  total: number;
  total_vencidas?: number;
  itens: Pending[];
  acoes?: Action[];
  total_acoes?: number;
};
export const nextAction = {
  CORRIGIR: "Revisar ajustes do cliente",
  LIBERAR: "Conferir e liberar",
  FATURAR: "Registrar faturamento",
};

export function PendingNotices({
  scope,
  onOpen,
  onOpenQueue,
}: {
  scope: string;
  onOpen: (id: string) => void;
  onOpenQueue: () => void;
}) {
  const storageKey = `silevra:pendencias-vistas:${scope}`;
  const [viewed, setViewed] = useState<string[]>(() => {
    try {
      const saved: unknown = JSON.parse(
        localStorage.getItem(storageKey) ?? "[]",
      );
      return Array.isArray(saved)
        ? saved.filter((id): id is string => typeof id === "string")
        : [];
    } catch {
      return [];
    }
  });
  const menu = useRef<HTMLDetailsElement>(null);
  const [feed, setFeed] = useState<PendingFeed>();
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState<Pending[]>();
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    let last: { date: string; ids: Set<string> } | undefined;
    async function refresh() {
      if (loading || document.hidden) return;
      loading = true;
      try {
        const next = await api<PendingFeed>("/pendencias/minhas", {
          signal: controller.signal,
        });
        if (controller.signal.aborted || !Array.isArray(next.itens)) return;
        setFeed(next);
        setError(false);
        if (last) {
          const incoming = next.itens.filter(
            (item) =>
              item.ocorrido_em &&
              item.ocorrido_em >= last!.date &&
              !last!.ids.has(item.evento_id),
          );
          if (incoming.length) {
            setNotice(incoming);
            setPaused(false);
          }
        }
        const date = next.itens[0]?.ocorrido_em ?? "";
        if (!last || date >= last.date) {
          const ids = date === last?.date ? last.ids : new Set<string>();
          for (const item of next.itens)
            if (item.ocorrido_em === date) ids.add(item.evento_id);
          last = { date, ids };
        }
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        loading = false;
      }
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 20_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  useEffect(() => {
    if (!notice || paused) return;
    const timer = window.setTimeout(() => setNotice(undefined), 8000);
    return () => window.clearTimeout(timer);
  }, [notice, paused]);

  function openService(item: Pending) {
    const next = [
      item.evento_id,
      ...viewed.filter((id) => id !== item.evento_id),
    ].slice(0, 500);
    setViewed(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // The notification remains viewed until this session ends.
    }
    openAction(item.servico_id);
  }

  function openAction(id: string) {
    if (menu.current) menu.current.open = false;
    setNotice(undefined);
    onOpen(id);
  }

  const total = feed?.total ?? 0;
  const unread =
    feed?.itens.filter((item) => !viewed.includes(item.evento_id)).length ?? 0;
  return (
    <>
      <details
        className="pending-menu"
        ref={menu}
        onKeyDown={(event) => {
          if (event.key === "Escape" && event.currentTarget.open) {
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }
        }}
      >
        <summary
          className="icon"
          aria-label={
            unread
              ? `Minhas pendências, ${unread} não vistas`
              : "Minhas pendências"
          }
        >
          <Bell size={19} aria-hidden="true" />
          {unread > 0 && (
            <span className="pending-count" aria-hidden="true">
              {unread}
            </span>
          )}
        </summary>
        <section className="pending-popover" aria-label="Minha próxima ação">
          <h2>Minha próxima ação</h2>
          <button
            className="text-button"
            onClick={() => {
              if (menu.current) menu.current.open = false;
              setNotice(undefined);
              onOpenQueue();
            }}
          >
            Abrir Minha fila
          </button>
          {error && (
            <p role="alert">Não foi possível atualizar as pendências.</p>
          )}
          {!feed && !error && <p role="status">Carregando pendências…</p>}
          {feed && <h3>Minhas pendências</h3>}
          {feed && total === 0 && (
            <p className="muted">Você não tem pendências em aberto.</p>
          )}
          {feed?.itens.map((item) => (
            <button
              key={item.id}
              className="pending-notice-item"
              onClick={() => openService(item)}
            >
              <span className="muted">
                {item.codigo} ·{" "}
                {viewed.includes(item.evento_id) ? "Vista" : "Não vista"}
              </span>
              <strong>{item.descricao}</strong>
              {item.prazo && (
                <small className={item.vencida ? "pending-overdue" : "muted"}>
                  {item.vencida ? "Vencida desde" : "Prazo até"}{" "}
                  {day(item.prazo)}
                </small>
              )}
            </button>
          ))}
          {total > 50 && (
            <p className="muted">Mostrando 50 de {total} pendências.</p>
          )}
          {!!feed?.acoes?.length && (
            <div className="pending-next-actions">
              <h3>Serviços que precisam de ação</h3>
              {feed.acoes.map((item) => (
                <button
                  key={item.servico_id}
                  className="pending-notice-item"
                  onClick={() => openAction(item.servico_id)}
                >
                  <span className="muted">
                    {item.codigo} · {item.cliente_nome}
                  </span>
                  <strong>{nextAction[item.acao]}</strong>
                  <span>{item.titulo}</span>
                  <small className="muted">
                    {item.responsavel_nome} · Execução em{" "}
                    {day(item.executado_em)}
                  </small>
                </button>
              ))}
            </div>
          )}
        </section>
      </details>
      {notice && (
        <aside
          className="pending-toast"
          aria-label="Aviso de pendência"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={(event) => {
            if (!event.currentTarget.contains(document.activeElement))
              setPaused(false);
          }}
          onFocus={() => setPaused(true)}
          onBlur={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget) &&
              !event.currentTarget.matches(":hover")
            )
              setPaused(false);
          }}
        >
          <div>
            <p role="status">
              <strong>
                {notice.length === 1
                  ? `Nova pendência em ${notice[0].codigo}`
                  : `${notice.length} novas pendências atribuídas a você`}
              </strong>
            </p>
            {notice.length === 1 ? (
              <button
                className="text-button"
                onClick={() => openService(notice[0])}
              >
                Abrir serviço
              </button>
            ) : (
              <button
                className="text-button"
                onClick={() => {
                  if (menu.current) {
                    menu.current.open = true;
                    menu.current.querySelector("summary")?.focus();
                  }
                  setNotice(undefined);
                }}
              >
                Ver pendências
              </button>
            )}
          </div>
          <button
            className="icon"
            aria-label="Fechar aviso"
            onClick={() => setNotice(undefined)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </aside>
      )}
    </>
  );
}
