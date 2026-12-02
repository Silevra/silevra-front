export async function api<T = any>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const company = localStorage.getItem("empresa");
  const response = await fetch(`/api${url}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(company ? { "X-Empresa-Id": company } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok && url.startsWith("/auth/")) {
    throw new Error(
      authErrors.get(data?.code) ??
        (response.status === 429
          ? "Muitas tentativas. Aguarde um momento e tente novamente."
          : "Não foi possível concluir a solicitação. Tente novamente."),
    );
  }
  if (!response.ok)
    throw new Error(
      data?.message ??
        data?.error?.message ??
        "Não foi possível concluir a operação.",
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
  const clean = value.trim().replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(clean))
    throw new Error("Informe um valor válido, como 3.000,00.");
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
