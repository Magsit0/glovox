import localFont from "next/font/local";

// GT Cinetype is licensed to Glovox. Load only the faces used by this route.
export const cinetype = localFont({
  src: [
    { path: "./fonts/GT-Cinetype-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/GT-Cinetype-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-cinetype",
  display: "swap",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
});

export const cinetypeMono = localFont({
  src: [{ path: "./fonts/GT-Cinetype-Mono.woff2", weight: "400", style: "normal" }],
  variable: "--font-cinetype-mono",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});
