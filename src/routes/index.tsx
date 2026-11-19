import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Mais Mix – Controle de Validades" },
      { name: "description", content: "Controle de validades, lotes e alertas do Supermercado Mais Mix." },
      { property: "og:title", content: "Mais Mix – Controle de Validades" },
      { property: "og:description", content: "Controle de validades, lotes e alertas do Supermercado Mais Mix." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/painel" });
  },
});
