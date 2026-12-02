import { useId, useState, type ReactNode } from "react";
import { Check, Clock, Eye, EyeOff } from "lucide-react";
import { ThemeToggle } from "./design-system";

export function Logo() {
  return (
    <a className="sv-logo" href="/" aria-label="Silevra, início">
      <img src="/silevra-logo.png" alt="Silevra" width="185" height="66" />
    </a>
  );
}

export function PasswordField({ login }: { login: boolean }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [caps, setCaps] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>Senha</label>
      <div className="sv-pw">
        <input
          id={id}
          className="sv-input"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete={login ? "current-password" : "new-password"}
          minLength={8}
          required
          aria-describedby={caps ? `${id}-caps` : undefined}
          onKeyDown={(e) => setCaps(e.getModifierState("CapsLock"))}
          onKeyUp={(e) => setCaps(e.getModifierState("CapsLock"))}
          onBlur={() => setCaps(false)}
        />
        <button
          className="sv-iconbtn"
          type="button"
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {caps && (
        <small id={`${id}-caps`} role="status">
          Caps Lock está ativado.
        </small>
      )}
    </div>
  );
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="sv-auth">
      <section className="sv-auth-form" aria-label="Acesso à conta">
        <div className="sv-auth-top">
          <Logo />
          <ThemeToggle />
        </div>
        <div className="sv-auth-body">{children}</div>
        <footer className="sv-auth-foot">
          <span>© {new Date().getFullYear()} Silevra</span>
          <span>Serviços</span>
        </footer>
      </section>
      <section
        className="sv-show"
        data-theme="light"
        aria-label="Sobre a Silevra"
      >
        <div className="sv-show-grid" />
        <header>
          <span className="sv-show-eyebrow">Da execução ao faturamento</span>
          <h2>Serviço feito não pode ficar parado na gaveta.</h2>
        </header>
        <div>
          <p className="auth-example">Exemplo ilustrativo</p>
          <div className="sv-show-stage" aria-hidden="true">
            <div className="sv-flow">
              <div className="sv-flow-head">
                <b>Edifício Ipê</b>
                <span>SV-0004</span>
              </div>
              <ol>
                {[
                  ["Executado em campo", "Relatório e fotos anexados", "10/11"],
                  ["Aceite do cliente", "Pedro Alves aprovou", "12/11"],
                  ["Conferência", "Pedido validado", "hoje"],
                  ["Faturado", "Nota registrada", "—"],
                ].map(([title, detail, date], i) => (
                  <li
                    key={title}
                    className={i < 2 ? "is-done" : i === 2 ? "is-now" : ""}
                  >
                    <span className="sv-flow-dot">
                      {i < 2 ? <Check size={14} /> : <Clock size={14} />}
                    </span>
                    <div>
                      <b>{title}</b>
                      <small>{detail}</small>
                    </div>
                    <em>{date}</em>
                  </li>
                ))}
              </ol>
            </div>
            <div className="sv-float sv-float-kpi">
              <span>Faturado em novembro</span>
              <b>R$ 14.400,00</b>
              <i />
              <small>↑ 18% vs. outubro</small>
            </div>
            <div className="sv-float sv-float-toast">
              <span className="sv-avatar">PA</span>
              <div>
                <b>Serviço aceito pelo cliente</b>
                <span>Edifício Ipê · agora</span>
              </div>
            </div>
          </div>
        </div>
        <p>
          Documentos, aceite e pendências em um só lugar.
          <br />
          Saiba o que falta e quem pode resolver.
        </p>
      </section>
    </main>
  );
}
