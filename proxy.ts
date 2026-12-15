import { auth } from "@/lib/auth";
import { isValidShareToken } from "@/lib/lacava/share-token";
import { canAccessPath, getUserPermissions } from "@/lib/permissions";
import { DASHBOARD_GROUPS, accessibleMembers } from "@/lib/dashboard-groups";
import { isHomeProposalPath } from "@/lib/home-proposal-access";
import { NextResponse } from "next/server";

/** Paths always accessible to any logged-in user. */
const PUBLIC_PATHS = ["/", "/login"];

export const proxy = auth((req) => {
  const isLoggedIn = !!req.auth;
  const { pathname } = req.nextUrl;
  const isLoginPage = pathname === "/login";

  if (!isLoggedIn && !isLoginPage) {
    // Link secreto de La Cava: /lacava?k=<LACAVA_SHARE_TOKEN> se ve sin
    // sesión (cliente externo). Solo esa ruta exacta y solo con token válido.
    if (
      pathname === "/lacava" &&
      isValidShareToken(req.nextUrl.searchParams.get("k"))
    ) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
  }

  if (isLoggedIn && isLoginPage) {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }

  // All signed-in Data users can review the proposal, like the current home.
  if (isHomeProposalPath(pathname)) {
    return NextResponse.next();
  }

  // /admin/* is gated on role; api/admin guards itself in handlers.
  if (isLoggedIn && pathname.startsWith("/admin")) {
    if (req.auth?.user?.role !== "superadmin") {
      const homeUrl = new URL("/", req.nextUrl.origin);
      homeUrl.searchParams.set("unauthorized", "1");
      return NextResponse.redirect(homeUrl);
    }
    return NextResponse.next();
  }

  // API routes and public paths skip dashboard permission checks.
  if (PUBLIC_PATHS.includes(pathname) || pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Enforce dashboard-level permissions on page routes only.
  if (isLoggedIn) {
    const email = req.auth?.user?.email ?? "";
    const permissions =
      req.auth?.user?.permissions ?? getUserPermissions(email);

    // El hub de un grupo (ej. /finanzas, /marketing) no es un dashboard del
    // catálogo, así que no matchea por prefijo. Se permite si el usuario puede
    // ver al menos un dashboard miembro del grupo.
    const isAccessibleGroupHub = DASHBOARD_GROUPS.some(
      (g) => g.href === pathname && accessibleMembers(g, permissions).length > 0,
    );

    if (!isAccessibleGroupHub && !canAccessPath(permissions, pathname)) {
      const homeUrl = new URL("/", req.nextUrl.origin);
      homeUrl.searchParams.set("unauthorized", "1");
      return NextResponse.redirect(homeUrl);
    }

    // Las visitas NO se anotan aquí: el proxy no distingue una precarga de Next
    // 16 de una navegación real (la estrategia "Full" no manda
    // `next-router-prefetch`). Las anota el navegador al mostrar la página:
    // components/AccessBeacon.tsx → POST /api/access-log.
  }
});

export const config = {
  // `proxy` corre siempre en Node.js runtime (no es configurable: declarar
  // `runtime` acá lanza error).
  //
  // Keep api/auth excluded from matcher so NextAuth handles OAuth callbacks natively.
  // Other /api/ routes are excluded inside the callback above.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.svg|.*\\.png|.*\\.jpg|.*\\.jpeg|.*\\.webp|.*\\.ico).*)"],
};
