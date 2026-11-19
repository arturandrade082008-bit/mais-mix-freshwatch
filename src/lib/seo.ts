export function paginaHead(titulo: string, descricao: string) {
  const title = `${titulo} – Mais Mix Controle de Validades`;
  return {
    meta: [
      { title },
      { name: "description", content: descricao },
      { property: "og:title", content: title },
      { property: "og:description", content: descricao },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
