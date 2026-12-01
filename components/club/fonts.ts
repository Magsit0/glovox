import localFont from "next/font/local";

// GT Cinetype — Grilli Type, licensed to Glovox. Copy assets/fonts/*.woff2 next
// to this file (e.g. app/fonts/ or packages/ui/src/fonts/) and adjust the paths.
// Exposes --font-cinetype and --font-cinetype-mono, the variables theme.css
// wires into --font-sans / --font-mono.
//
// GT Cinetype ships Light (300), Regular (400) and Bold (700) only. A `500`
// falls back to Regular per the CSS font-matching algorithm — fine, expected.
export const cinetype = localFont({
  src: [
    { path: "./fonts/GT-Cinetype-Light.woff2", weight: "300", style: "normal" },
    {
      path: "./fonts/GT-Cinetype-Light-Italic.woff2",
      weight: "300",
      style: "italic",
    },
    {
      path: "./fonts/GT-Cinetype-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/GT-Cinetype-Regular-Italic.woff2",
      weight: "400",
      style: "italic",
    },
    { path: "./fonts/GT-Cinetype-Bold.woff2", weight: "700", style: "normal" },
    {
      path: "./fonts/GT-Cinetype-Bold-Italic.woff2",
      weight: "700",
      style: "italic",
    },
  ],
  variable: "--font-cinetype",
  display: "swap",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
});

// Monospaced sibling for numerics: ids, dates, points, prices. Single weight.
export const cinetypeMono = localFont({
  src: [
    { path: "./fonts/GT-Cinetype-Mono.woff2", weight: "400", style: "normal" },
  ],
  variable: "--font-cinetype-mono",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

// In app/layout.tsx:
//   <html lang="es" className={`${cinetype.variable} ${cinetypeMono.variable}`}>
