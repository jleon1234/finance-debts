import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Reparte",
    short_name: "Reparte",
    description: "Divide tu sueldo o quincena en cuentas",
    start_url: "/",
    display: "standalone",
    background_color: "#0f172a",
    theme_color: "#0f172a",
    lang: "es",
    // Android: aparece al mantener presionado el ícono
    shortcuts: [{ name: "Anotar gasto", url: "/anotar", icons: [{ src: "/icon-192.png", sizes: "192x192" }] }],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
