import type { NextConfig } from "next";

const config: NextConfig = {
  // Volver a una pantalla ya vista es instantáneo. Al guardar algo se limpia (app/actions.ts).
  experimental: { staleTimes: { dynamic: 30 } },
  redirects: async () => [{ source: "/resumen", destination: "/", permanent: false }],
};

export default config;
