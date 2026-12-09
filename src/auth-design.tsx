import { useId, useState, type ReactNode } from "react";
import { Check, CircleAlert, Eye, EyeOff, FileCheck2 } from "lucide-react";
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
      <section className="sv-show" aria-labelledby="auth-show-title">
        <h2 id="auth-show-title">
          Organização, controle e transparência <em>em um só lugar.</em>
        </h2>
        <p className="sv-show-description">
          O Silevra Serviços conecta prestadora, cliente e financeiro para
          organizar os serviços realizados, reunir documentos, resolver
          pendências e obter o aceite do cliente para liberar o faturamento.
        </p>
        <div className="sv-show-scene">
          <ul className="sv-show-status" aria-label="Exemplos de status dos serviços">
            <li>
              <FileCheck2 size={18} aria-hidden="true" />
              <div><strong>Serviço entregue</strong><small>Comprovado e documentado</small></div>
            </li>
            <li>
              <CircleAlert size={18} aria-hidden="true" />
              <div><strong>Pendente de ajuste</strong><small>Aguardando resolução</small></div>
            </li>
            <li>
              <Check size={18} aria-hidden="true" />
              <div><strong>Pronto para faturamento</strong><small>Com aceite do cliente</small></div>
            </li>
          </ul>
        </div>
        <p className="sv-show-tagline">
          Do serviço entregue ao faturamento, tudo claro e organizado.
        </p>
      </section>
    </main>
  );
}
