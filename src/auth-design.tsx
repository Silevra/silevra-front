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
      <svg className="sidebar-logo-filter" width="0" height="0" aria-hidden="true">
        <filter id="auth-logo-on-dark" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values=".05 0 0 0 .95 -.16 0 0 0 .95 -.93 0 0 0 .93 0 0 -1 1 0" />
        </filter>
      </svg>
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
        className="sv-show sv-show-enter"
        aria-label="Sobre a Silevra"
      >
        <div className="sv-show-grid" />
        <header>
          <h2>Serviço entregue.<br /><em>Faturamento em dia.</em></h2>
        </header>
        <div>
          <div className="sv-show-stage" aria-hidden="true">
            <div className="sv-flow">
              <div className="sv-flow-head">
                <b>Edifício Ipê</b>
                <span>SV-0004</span>
              </div>
              <ol>
                {[
                  ["Executado em campo", "Relatório e fotos anexados"],
                  ["Aceite do cliente", "Pedro Alves aprovou"],
                  ["Em conferência", "Pedido validado"],
                  ["Faturado", "Aguardando registro da nota"],
                ].map(([title, detail], i) => (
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
                  </li>
                ))}
              </ol>
            </div>
            <div className="sv-float sv-float-kpi">
              <span>Valor do serviço</span>
              <b>R$ 14.400,00</b>
              <i />
            </div>
            <div className="sv-float sv-float-toast">
              <span className="sv-avatar"><Check size={15} /></span>
              <div>
                <b>Cliente aprovou o serviço</b>
                <span>Edifício Ipê</span>
              </div>
            </div>
          </div>
          <p className="auth-example">Exemplo ilustrativo</p>
        </div>
      </section>
    </main>
  );
}
