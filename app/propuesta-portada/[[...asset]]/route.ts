import { readFile } from "node:fs/promises";
import path from "node:path";
import { auth } from "@/lib/auth";
import { canViewHomeProposal } from "@/lib/home-proposal-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const proposalRoot = "content/portada-proposal";
const fontRoot = "app/donations/brand/fonts";
const assets = new Map<string, [string, string]>([
  ["", [`${proposalRoot}/index.html`, "text/html; charset=utf-8"]],
  ["app.js", [`${proposalRoot}/app.js`, "text/javascript; charset=utf-8"]],
  ["catalog.js", [`${proposalRoot}/catalog.js`, "text/javascript; charset=utf-8"]],
  ["icons.js", [`${proposalRoot}/icons.js`, "text/javascript; charset=utf-8"]],
  ["styles.css", [`${proposalRoot}/styles.css`, "text/css; charset=utf-8"]],
  ["theme.css", [`${proposalRoot}/theme.css`, "text/css; charset=utf-8"]],
  ["logo.svg", [`${proposalRoot}/logo.svg`, "image/svg+xml"]],
  ["fonts/GT-Cinetype-Regular.woff2", [`${fontRoot}/GT-Cinetype-Regular.woff2`, "font/woff2"]],
  ["fonts/GT-Cinetype-Bold.woff2", [`${fontRoot}/GT-Cinetype-Bold.woff2`, "font/woff2"]],
  ["fonts/GT-Cinetype-Mono.woff2", [`${fontRoot}/GT-Cinetype-Mono.woff2`, "font/woff2"]],
]);

const headers = {
  "Cache-Control": "private, no-store",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ asset?: string[] }> },
) {
  // Check every asset as well: image extensions bypass the proxy matcher.
  const session = await auth();
  if (!session?.user) {
    return new Response(null, {
      status: 307,
      headers: { ...headers, Location: new URL("/login", request.url).href },
    });
  }
  if (!canViewHomeProposal(session.user.email)) {
    return new Response(null, {
      status: 307,
      headers: { ...headers, Location: new URL("/?unauthorized=1", request.url).href },
    });
  }

  const { asset } = await params;
  const file = assets.get(asset?.join("/") ?? "");
  if (!file) return new Response("Not found", { status: 404, headers });

  // Only fixed paths from the allowlist reach the filesystem.
  const [relativePath, contentType] = file;
  // Keep both roots statically visible to the production file tracer.
  const fileName = path.basename(relativePath);
  const content = relativePath.startsWith(`${fontRoot}/`)
    ? await readFile(path.join(process.cwd(), "app/donations/brand/fonts", fileName))
    : await readFile(path.join(process.cwd(), "content/portada-proposal", fileName));
  return new Response(new Uint8Array(content), {
    headers: { ...headers, "Content-Type": contentType },
  });
}
