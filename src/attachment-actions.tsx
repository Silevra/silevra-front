import { useEffect, useRef, useState, type ReactNode } from "react";
import { Download, Eye, Trash2, X } from "lucide-react";
import { api, companyHeaders, day } from "./api";
import "./styles/attachment-actions.css";

export type AttachmentFile = {
  id: string;
  nome: string;
  situacao?: string;
  tipo_validado?: string;
  tamanho_bytes?: number | string;
  criado_em?: string;
  pode_excluir?: boolean;
};
type AttachmentSelection = { file: AttachmentFile; intent: "view" | "remove" };

export function useAttachmentActions(path: string, onRemoved?: (id: string) => void, authenticated = true) {
  const [selection, setSelection] = useState<AttachmentSelection>();
  const [removing, setRemoving] = useState<string>();
  const [removed, setRemoved] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function finish(file: AttachmentFile) {
    setSelection(undefined);
    const complete = () => {
      setRemoved((ids) => [...ids, file.id]);
      setRemoving(undefined);
      setNotice(`${file.nome} excluído.`);
      onRemoved?.(file.id);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) complete();
    else {
      setRemoving(file.id);
      timer.current = window.setTimeout(complete, 220);
    }
  }

  function open(file: AttachmentFile, intent: AttachmentSelection["intent"]) {
    if (intent === "remove" && removing) return;
    setNotice("");
    setSelection({ file, intent });
  }
  return {
    path, authenticated, selection, open, finish, removing, removed, notice,
    close: () => setSelection(undefined),
  };
}

type AttachmentActions = ReturnType<typeof useAttachmentActions>;
const previewTypes = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const formatLabels: Record<string, string> = { "application/pdf": "PDF", "image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WebP" };

export function AttachmentButtons({ file, actions, canRemove, download, disabled = false }: {
  file: AttachmentFile; actions: AttachmentActions; canRemove?: boolean; download?: () => void; disabled?: boolean;
}) {
  return <div className="attachment-actions">
    <button type="button" className="icon" aria-label={`Visualizar ${file.nome}`} title="Visualizar"
      disabled={disabled || actions.removing === file.id} onClick={() => actions.open(file, "view")}>
      <Eye size={17} aria-hidden="true" />
    </button>
    {download && <button type="button" className="icon" aria-label={`Baixar ${file.nome}`} title="Baixar"
      disabled={disabled || actions.removing === file.id} onClick={download}><Download size={17} aria-hidden="true" /></button>}
    {canRemove && file.pode_excluir && <button type="button" className="icon attachment-delete"
      aria-label={`Excluir ${file.nome}`} title="Excluir"
      disabled={disabled || Boolean(actions.removing)} onClick={() => actions.open(file, "remove")}>
      <Trash2 size={17} aria-hidden="true" />
    </button>}
  </div>;
}

export function AttachmentDialogs({ actions, details, showNotice = true }: {
  actions: AttachmentActions; details?: (file: AttachmentFile) => ReactNode; showNotice?: boolean;
}) {
  const current = actions.selection;
  return <>
    {showNotice && actions.notice && <span role="status" className="attachment-notice">{actions.notice}</span>}
    {current && <AttachmentDialog key={current.intent + current.file.id} selection={current} actions={actions} details={details} />}
  </>;
}

function AttachmentDialog({ selection, actions, details }: {
  selection: AttachmentSelection; actions: AttachmentActions; details?: (file: AttachmentFile) => ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const locked = useRef(false);
  const [preview, setPreview] = useState<{ url: string; type: string }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { file, intent } = selection;
  const { authenticated } = actions;
  const path = actions.path + "/" + encodeURIComponent(file.id);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    if (intent !== "view") return;
    const controller = new AbortController();
    let url: string | undefined;
    void fetch("/api" + path, {
      signal: controller.signal, headers: authenticated ? companyHeaders() : undefined,
    }).then(async (response) => {
      if (!response.ok) throw new Error("Não foi possível visualizar o arquivo.");
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setPreview({ url, type: blob.type });
    }).catch((reason: Error) => {
      if (!controller.signal.aborted) setError(reason.message);
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [path, intent, authenticated]);

  async function remove() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await api(path, { method: "DELETE", body: "{}" });
      dialog.current?.close();
      actions.finish(file);
    } catch (reason) {
      setError((reason as Error).message);
      setBusy(false);
      locked.current = false;
    }
  }

  const viewing = intent === "view";
  return <dialog ref={dialog} className={viewing ? "attachment-dialog attachment-viewer" : "attachment-dialog"}
    aria-label={viewing ? "Visualização do documento" : "Excluir arquivo"}
    onClose={(event) => {
      event.stopPropagation();
      actions.close();
    }}
    onCancel={(event) => {
      event.stopPropagation();
      if (locked.current) event.preventDefault();
    }}>
    <header>
      <h2>{viewing ? file.nome : "Excluir arquivo"}</h2>
      {viewing && <button type="button" className="icon" aria-label="Fechar visualização" onClick={() => dialog.current?.close()}>
        <X size={18} aria-hidden="true" />
      </button>}
    </header>
    {error && <p role="alert" className="alert error">{error}</p>}
    {viewing ? <>
      {!preview && !error && <p role="status">Abrindo arquivo…</p>}
      {preview && <>
        <div className="attachment-viewer-meta">
          <small>{[
            formatLabels[preview.type],
            file.tamanho_bytes ? `${Math.ceil(Number(file.tamanho_bytes) / 1024)} KB` : "",
            file.criado_em ? day(file.criado_em) : "",
          ].filter(Boolean).join(" · ")}</small>
          <a className="secondary" href={preview.url} download={file.nome}><Download size={16} aria-hidden="true" /> Baixar</a>
        </div>
        {preview.type === "application/pdf" && <iframe title={file.nome} src={preview.url} />}
        {previewTypes.has(preview.type) && preview.type !== "application/pdf" && <img src={preview.url} alt={file.nome} />}
        {!previewTypes.has(preview.type) && <p className="muted">Baixe o arquivo para abrir este formato.</p>}
        {details?.(file)}
      </>}
    </> : <>
      <p><strong>{file.nome}</strong> será removido dos documentos do serviço.</p>
      <div className="attachment-confirm-actions">
        <button type="button" className="secondary" autoFocus disabled={busy} onClick={() => dialog.current?.close()}>Cancelar</button>
        <button type="button" className="primary attachment-confirm-delete" disabled={busy} onClick={() => void remove()}>
          <Trash2 size={16} aria-hidden="true" /> {busy ? "Excluindo…" : "Excluir arquivo"}
        </button>
      </div>
    </>}
  </dialog>;
}
