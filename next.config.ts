import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Habilita la integración de React `<ViewTransition>` para animar las
    // navegaciones del grupo MARKETING (home → hub → dashboards y vuelta).
    viewTransition: true,
  },
  // Los mapas de ventas se leen del disco en runtime (fs.readFile con ruta
  // armada): el trazado automático no los ve, así que se declaran aquí.
  outputFileTracingIncludes: {
    "/api/cierres/mapas/*": ["./content/mapas-ventas/*.html"],
    "/api/instructivo/capturas/*": ["./content/instructivo/*.png"],
    "/propuesta-portada/*": [
      "./content/portada-proposal/*",
      "./app/donations/brand/fonts/*.woff2",
    ],
  },
  async redirects() {
    return [
      { source: "/events", destination: "/club/events", permanent: true },
      { source: "/earnings", destination: "/club/earnings", permanent: true },
      { source: "/unabase/cierre-mensual", destination: "/cierre-mensual", permanent: true },
      { source: "/unabase", destination: "/finanzas", permanent: true },
    ];
  },
};

export default nextConfig;
