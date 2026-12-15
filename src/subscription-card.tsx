import { useEffect, useState } from "react";
import { CreditCard, Download } from "lucide-react";
import { api, day } from "./api";

type Subscription = {
  status: "TESTE" | "ATIVA" | "EXPIRADA";
  inicio_teste: string | null;
  fim_teste: string | null;
  somente_consulta: boolean;
};

export function SubscriptionCard({ onExport }: { onExport: () => void }) {
  const [data, setData] = useState<Subscription | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let disposed = false;
    const load = async () => {
      try {
        const result = await api<Subscription>("/assinatura");
        if (!disposed) {
          setData(result);
          setError("");
        }
      } catch (e) {
        if (!disposed) {
          setData(null);
          setError((e as Error).message);
        }
      }
    };
    void load();
    const interval = window.setInterval(() => void load(), 60000);
    window.addEventListener("focus", load);
    return () => {
      disposed = true;
      window.clearInterval(interval);
      window.removeEventListener("focus", load);
    };
  }, []);
  return (
    <section
      className="panel settings-billing"
      id="assinatura"
      aria-label="Assinatura da empresa"
    >
      <h2>Assinatura da empresa</h2>
      {error && (
        <p role="alert" className="alert error">
          {error}
        </p>
      )}
      {!data && !error && <p role="status">Consultando assinatura…</p>}
      {data && (
        <>
          <div className="settings-billing-status" data-status={data.status}>
            <CreditCard size={22} aria-hidden="true" />
            <div>
              <strong>
                {data.status === "ATIVA"
                  ? "Assinatura ativa"
                  : data.status === "TESTE"
                    ? "Teste grátis vigente"
                    : "Teste encerrado"}
              </strong>
              <p>
                {data.somente_consulta
                  ? "Modo de consulta"
                  : "Acesso conforme as permissões da equipe"}
              </p>
            </div>
          </div>
          <dl className="settings-fields settings-billing-dates">
            <div>
              <dt>Início do teste</dt>
              <dd>
                {data.inicio_teste ? day(data.inicio_teste) : "Não registrado"}
              </dd>
            </div>
            <div>
              <dt>Término do teste</dt>
              <dd>{data.fim_teste ? day(data.fim_teste) : "Não registrado"}</dd>
            </div>
          </dl>
          <p className={data.somente_consulta ? "alert warning" : "muted"}>
            {data.somente_consulta
              ? "Você pode consultar e exportar os dados. Cadastros, alterações, convites e ações financeiras estão bloqueados."
              : "O teste dura 30 dias por empresa e dispensa cartão. Após o vencimento sem assinatura ativa, a empresa entra em modo de consulta."}
          </p>
          <div className="settings-billing-actions">
            <div>
              <h3>Cobrança</h3>
              <p className="muted">
                Contratação online disponível após a integração de cobrança.
              </p>
            </div>
            <button type="button" className="secondary" onClick={onExport}>
              <Download size={16} />
              Exportar registros e anexos
            </button>
          </div>
        </>
      )}
    </section>
  );
}
