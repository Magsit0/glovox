import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { eventosNavegables } from "@/lib/cierres/navegacion";
import { EventosCierreProvider } from "@/components/cierres/SaltoEventos";

export default async function CierresLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.email) redirect("/login");
  // Para el salto entre cierres y entre mapas vecinos en fecha (SaltoEventos).
  const eventos = eventosNavegables(session.user.permissions ?? []);
  return <EventosCierreProvider eventos={eventos}>{children}</EventosCierreProvider>;
}
