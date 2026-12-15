import type { MouseEvent } from "react";

export const workspacePages = {
  painel: { slug: "visao-geral", title: "Visão geral" },
  fila: { slug: "minha-fila", title: "Minha fila" },
  servicos: { slug: "servicos", title: "Serviços" },
  documentacao: { slug: "documentacao", title: "Documentação" },
  conferencia: { slug: "conferencia", title: "Conferência" },
  aprovacoes: { slug: "aprovacoes", title: "Aprovações" },
  financeiro: { slug: "faturamento", title: "Faturamento" },
  clientes: { slug: "clientes", title: "Clientes" },
  relatorios: { slug: "relatorios", title: "Relatórios" },
  configuracoes: { slug: "configuracoes", title: "Configurações" },
} as const;

export const settingsSections = {
  empresa: { slug: "empresa", title: "Empresa" },
  conta: { slug: "minha-conta", title: "Sua conta" },
  equipe: { slug: "equipe", title: "Equipe" },
  assinatura: { slug: "assinatura", title: "Assinatura" },
  integrations: { slug: "integracoes", title: "Integrações" },
} as const;

const serviceSections = {
  overview: "visao-geral",
  documents: "documentos-e-fotos",
  pending: "pendencias",
  history: "historico",
  versions: "versoes-e-aceite",
  communications: "comunicacoes",
} as const;

export type WorkspacePage = keyof typeof workspacePages;
export type SettingsSection = keyof typeof settingsSections;
export type ServiceSection = keyof typeof serviceSections;
export type WorkspaceRoute = {
  page: WorkspacePage;
  settings?: SettingsSection;
  serviceId?: string;
  detail?: ServiceSection;
  stage?: string;
  search?: string;
};

const pagesBySlug = new Map<string, WorkspacePage>(
  (Object.keys(workspacePages) as WorkspacePage[]).map((key) => [workspacePages[key].slug, key]),
);
const serviceOrigins = new Set<WorkspacePage>(["painel", "fila", "documentacao", "conferencia", "aprovacoes", "financeiro"]);
const stages = new Set(["PENDENTE", "LIBERADO", "FATURADO", "CANCELADO"]);

export function readWorkspaceRoute(url: URL): WorkspaceRoute {
  if (url.pathname === "/" && url.hash === "#minha-conta") {
    return { page: "configuracoes", settings: "conta" };
  }
  const [slug, segment, tab, extra] = url.pathname.replace(/^\/|\/$/g, "").split("/");
  const page = pagesBySlug.get(slug);
  if (!page || extra) return { page: "painel" };
  const stage = url.searchParams.get("etapa") ?? "";
  const search = url.searchParams.get("busca")?.slice(0, 200) || undefined;
  if (page === "servicos" && segment && /^[a-zA-Z0-9-]+$/.test(segment)) {
    const origin = pagesBySlug.get(url.searchParams.get("origem") ?? "");
    const detail = (Object.keys(serviceSections) as ServiceSection[]).find((key) => serviceSections[key] === tab);
    return {
      page: origin && serviceOrigins.has(origin) ? origin : page,
      serviceId: segment, detail, stage: stages.has(stage) ? stage : undefined, search,
    };
  }
  if (page === "configuracoes" && !tab) {
    const settings = (Object.keys(settingsSections) as SettingsSection[]).find((key) => settingsSections[key].slug === segment);
    return { page, settings: settings ?? "empresa" };
  }
  if (segment || tab) return { page: "painel" };
  if (page === "servicos" || page === "financeiro") {
    return { page, stage: stages.has(stage) ? stage : undefined, search: page === "servicos" ? search : undefined };
  }
  return { page };
}

export function workspaceHref(route: WorkspaceRoute): string {
  const slug = workspacePages[route.page].slug;
  let path = `/${slug}`;
  const params = new URLSearchParams();
  if (route.serviceId) {
    path = `/servicos/${encodeURIComponent(route.serviceId)}`;
    if (route.detail && route.detail !== "overview") path += `/${serviceSections[route.detail]}`;
    if (serviceOrigins.has(route.page)) params.set("origem", slug);
  } else if (route.page === "configuracoes") {
    path += `/${settingsSections[route.settings ?? "empresa"].slug}`;
  }
  if (route.stage) params.set("etapa", route.stage);
  if (route.search) params.set("busca", route.search);
  return params.size ? `${path}?${params}` : path;
}

export function followWorkspaceLink(event: MouseEvent<HTMLAnchorElement>, navigate: () => void) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate();
}
