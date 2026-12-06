import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Calorias da Família",
    short_name: "Calorias",
    description: "Registre suas refeições por foto e acompanhe seu saldo calórico.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f7f4",
    theme_color: "#059669",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
