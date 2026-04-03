export const RESERVED_SLUGS = [
  "login", "registro", "selecionar-barbearia", "barbearia", "agendar",
  "produtos", "meus-agendamentos", "meu-perfil", "pedido", "checkout",
  "minhas-compras", "admin", "plano-bloqueado", "b", "owner"
];

export const isReservedSlug = (slug: string): boolean =>
  RESERVED_SLUGS.includes(slug.toLowerCase());

export const slugify = (text: string): string => {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
};

export const getBarbershopUrl = (slug: string) => `/${slug}`;
export const getSchedulingUrl = (slug: string) => `/${slug}/agendar`;
export const getProductsUrl = (slug: string) => `/${slug}/produtos`;

export const getFullBarbershopUrl = (slug: string) =>
  `${window.location.origin}/${slug}`;

export const getFullSchedulingUrl = (slug: string) =>
  `${window.location.origin}/${slug}/agendar`;

export const getFullProductsUrl = (slug: string) =>
  `${window.location.origin}/${slug}/produtos`;
