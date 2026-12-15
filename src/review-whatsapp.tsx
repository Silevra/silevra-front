import { useEffect, useState } from "react";
import { api } from "./api";

type Delivery = "PROCESSANDO" | "ACEITO" | "RECUSADO" | "INDETERMINADO";

const feedback: Record<Delivery, { message: string; tone: string }> = {
  PROCESSANDO: { message: "Já existe um envio em processamento para este link.", tone: "warning" },
  ACEITO: { message: "O WhatsApp aceitou a mensagem para envio.", tone: "success" },
  RECUSADO: { message: "O WhatsApp recusou o envio. Você pode tentar novamente ou copiar o link.", tone: "error" },
  INDETERMINADO: { message: "O WhatsApp ainda não confirmou o envio deste link.", tone: "warning" },
};

export function ReviewWhatsApp({ serviceId, requestId, reviewUrl, name, number, onAccepted }: {
  serviceId: string;
  requestId: string;
  reviewUrl: string;
  name: string;
  number: string;
  onAccepted: () => void;
}) {
  const [available, setAvailable] = useState<boolean>();
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [delivery, setDelivery] = useState<Delivery>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void api<{ disponivel: boolean }>("/whatsapp", { signal: controller.signal })
      .then(({ disponivel }) => { if (!controller.signal.aborted) setAvailable(disponivel); })
      .catch(() => {
        if (!controller.signal.aborted) {
          setAvailable(false);
          setError("Não foi possível consultar a conexão com o WhatsApp.");
        }
      });
    return () => controller.abort();
  }, []);

  const status = delivery && feedback[delivery];
  const canSend = !delivery || delivery === "RECUSADO";

  return (
    <form className="form-grid whatsapp-review-form" aria-busy={busy} onSubmit={async (event) => {
      event.preventDefault();
      if (!available || !confirmed || busy || !canSend) return;
      setBusy(true);
      setError("");
      setDelivery(undefined);
      try {
        const result = await api<{ situacao: Delivery }>(`/servicos/${serviceId}/revisao/whatsapp`, {
          method: "POST",
          body: JSON.stringify({
            solicitacao_id: requestId,
            token: new URL(reviewUrl).pathname.split("/").at(-1),
            numero: number,
            autorizacao_confirmada: true,
          }),
        });
        setDelivery(result.situacao);
        if (result.situacao === "ACEITO") onAccepted();
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "Não foi possível consultar o resultado do envio.");
      } finally {
        setBusy(false);
      }
    }}>
      <p className="muted">WhatsApp de {name} · +{number}</p>
      {available === undefined && <p className="muted" role="status">Consultando conexão com o WhatsApp…</p>}
      {available === false && !error && <p className="muted">WhatsApp Business ainda não conectado neste workspace.</p>}
      {available && canSend && (
        <>
          <label className="checkbox">
            <input type="checkbox" checked={confirmed} disabled={busy} onChange={(event) => setConfirmed(event.target.checked)} />
            <span>O contato autorizou receber esta revisão por WhatsApp.</span>
          </label>
          <button type="submit" className="primary" disabled={!confirmed || busy}>
            {busy ? "Enviando…" : delivery === "RECUSADO" ? "Tentar novamente" : "Enviar pelo WhatsApp"}
          </button>
        </>
      )}
      {error && <p className="alert error" role="alert">{error}</p>}
      {status && <p className={`alert ${status.tone}`} role={status.tone === "error" ? "alert" : "status"}>{status.message}</p>}
    </form>
  );
}
