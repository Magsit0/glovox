const proposalPath = "/propuesta-portada";

export function isHomeProposalPath(pathname: string): boolean {
  return pathname === proposalPath || pathname.startsWith(`${proposalPath}/`);
}

/** This design proposal is private to its owner until sharing is requested. */
export function canViewHomeProposal(email: string | null | undefined): boolean {
  return email?.trim().toLowerCase() === "benjamin@glovox.cl";
}
