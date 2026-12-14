const companyStorageKey = "empresa";
let activeCompanyId: string | null = null;

export function companyPreference() {
  return sessionStorage.getItem(companyStorageKey) ?? localStorage.getItem(companyStorageKey);
}

export function activateCompany(companyId: string | null) {
  activeCompanyId = companyId;
  if (companyId) sessionStorage.setItem(companyStorageKey, companyId);
  else sessionStorage.removeItem(companyStorageKey);
}

export function switchCompany(companyId: string) {
  // A empresa atual continua vinculada às requisições até recarregar a página.
  sessionStorage.setItem(companyStorageKey, companyId);
  localStorage.setItem(companyStorageKey, companyId);
  location.reload();
}

export function clearCompanySelection() {
  activateCompany(null);
  localStorage.removeItem(companyStorageKey);
}

export function companyHeaders(): Record<string, string> {
  return activeCompanyId ? { "X-Empresa-Id": activeCompanyId } : {};
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAt?: number,
  ) {
    super(message);
  }
}

export async function api<T = any>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`/api${url}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...companyHeaders(),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => null);
  if (response.status === 429) {
    const retryAfter = response.headers.get("Retry-After") ?? "";
    const retryAt = /^\d+$/.test(retryAfter)
      ? Date.now() + Number(retryAfter) * 1000
      : Date.parse(retryAfter);
    throw new ApiError(
      "Muitas requisições. Aguarde um momento e tente novamente.",
      response.status,
      Number.isFinite(retryAt) ? retryAt : undefined,
    );
  }
  if (!response.ok && url.startsWith("/auth/")) {
    throw new ApiError(
      authErrors.get(data?.code) ??
        "Não foi possível concluir a solicitação. Tente novamente.",
      response.status,
    );
  }
  if (!response.ok)
    throw new ApiError(
      data?.message ??
        data?.error?.message ??
        "Não foi possível concluir a operação.",
      response.status,
    );
  return data;
}
export function post(url: string, data: unknown = {}) {
  return api(url, { method: "POST", body: JSON.stringify(data) });
}
export function patch(url: string, data: unknown) {
  return api(url, { method: "PATCH", body: JSON.stringify(data) });
}
export function money(value: string) {
  const n = BigInt(value ?? "0");
  return (
    `${n < 0n ? "-" : ""}R$ ${(n < 0n ? -n : n) / 100n}`.replace(
      /(\d)(?=(\d{3})+(?!\d))/g,
      "$1.",
    ) +
    "," +
    ((n < 0n ? -n : n) % 100n).toString().padStart(2, "0")
  );
}
export function cents(value: string) {
  const input = value.trim();
  const hasDecimalPoint = /^\d+\.\d{1,2}$/.test(input);
  const brazilianAmount = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/;
  if (!hasDecimalPoint && !brazilianAmount.test(input)) {
    throw new Error("Informe um valor válido, como 3.000,00.");
  }
  const clean = hasDecimalPoint ? input : input.replaceAll(".", "").replace(",", ".");
  const [whole, fraction = ""] = clean.split(".");
  return (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))).toString();
}
export function day(value: string) {
  return value
    ? new Intl.DateTimeFormat(
        "pt-BR",
        value.length === 10
          ? { timeZone: "UTC" }
          : {
              timeZone: "America/Sao_Paulo",
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            },
      ).format(new Date(value))
    : "—";
}
export const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );
const authErrors = new Map([
  ["INVALID_EMAIL_OR_PASSWORD", "E-mail ou senha inválidos."],
  ["EMAIL_NOT_VERIFIED", "Confirme seu e-mail antes de entrar."],
  ["INVALID_EMAIL", "Informe um endereço de e-mail válido."],
  ["PASSWORD_TOO_SHORT", "A senha precisa ter pelo menos 8 caracteres."],
  ["PASSWORD_TOO_LONG", "A senha tem caracteres demais."],
  ["USER_ALREADY_EXISTS", "Já existe uma conta com este e-mail."],
  ["USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", "Já existe uma conta com este e-mail."],
  ["INVALID_TOKEN", "Este link é inválido ou expirou. Solicite um novo."],
  ["TOKEN_EXPIRED", "Este link expirou. Solicite um novo."],
]);
