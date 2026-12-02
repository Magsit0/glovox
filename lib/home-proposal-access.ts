const proposalPath = "/propuesta-portada";

export function isHomeProposalPath(pathname: string): boolean {
  return pathname === proposalPath || pathname.startsWith(`${proposalPath}/`);
}
