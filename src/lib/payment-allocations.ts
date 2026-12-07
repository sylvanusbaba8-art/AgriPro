import { parseAmount } from "./parse";

export interface AllocationPayment {
  id: string;
  montant: number;
}

export interface AllocationRow {
  remboursement_id: string;
  membre_id: string;
  montant: number;
}

export interface AllocationMember {
  id: string;
  nom: string;
  part_credit: number;
}

export interface AllocationDraft {
  membre_id: string;
  montant: string;
}

export interface PreparedAllocation {
  rows: { membre_id: string; montant: number }[];
  total: number;
  error: string | null;
}

export function allocationBalance(payments: AllocationPayment[], allocations: AllocationRow[]) {
  const paid = payments.reduce((sum, payment) => sum + Number(payment.montant), 0);
  const allocated = allocations.reduce((sum, allocation) => sum + Number(allocation.montant), 0);
  return { paid, allocated, pending: paid - allocated };
}

export function memberAllocationBalance(memberId: string, partCredit: number, allocations: AllocationRow[]) {
  const paid = allocations
    .filter((allocation) => allocation.membre_id === memberId)
    .reduce((sum, allocation) => sum + Number(allocation.montant), 0);
  return { paid, remaining: partCredit - paid };
}

export function preparePaymentAllocation(
  drafts: AllocationDraft[],
  payment: AllocationPayment,
  members: AllocationMember[],
  allocations: AllocationRow[],
): PreparedAllocation {
  const rows: { membre_id: string; montant: number }[] = [];
  let total = 0;
  let error: string | null = null;

  for (const draft of drafts) {
    const member = members.find((item) => item.id === draft.membre_id);
    if (!member) return { rows: [], total: 0, error: "Un membre ne fait plus partie du groupement" };
    const raw = draft.montant.trim();
    const amount = raw === "" ? 0 : parseAmount(raw);
    if (amount === null || !Number.isSafeInteger(amount) || amount < 0) {
      return { rows: [], total: 0, error: `Montant invalide pour ${member.nom}` };
    }
    const allocatedOnOtherPayments = allocations
      .filter((allocation) => allocation.membre_id === member.id && allocation.remboursement_id !== payment.id)
      .reduce((sum, allocation) => sum + Number(allocation.montant), 0);
    if (allocatedOnOtherPayments + amount > Number(member.part_credit)) {
      return { rows: [], total: 0, error: `Le total ventilé pour ${member.nom} dépasserait sa part de crédit` };
    }
    if (amount > 0) rows.push({ membre_id: member.id, montant: amount });
    total += amount;
  }

  if (total > Number(payment.montant)) {
    return { rows: [], total, error: "La somme ventilée dépasse le montant du versement" };
  }
  return { rows, total, error };
}
