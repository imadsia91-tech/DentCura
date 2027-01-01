export const RDV_STATUTS = ['planifié', 'terminé', 'manqué', 'annulé'] as const;

export interface RendezVous {
  id: number;
  patientId: number;
  dateHeure: string;
  dureeMin: number;
  motif: string | null;
  statut: string;
  notes: string | null;
  patientNom: string;
  patientPhone: string | null;
}

export type NewRendezVous = Omit<RendezVous, 'id' | 'patientNom' | 'patientPhone'> & { id?: number };

export function rdvEnd(r: Pick<RendezVous, 'dateHeure' | 'dureeMin'>): Date {
  const start = new Date(r.dateHeure.replace(' ', 'T'));
  return new Date(start.getTime() + r.dureeMin * 60_000);
}

/** A planned appointment whose time has passed shows as missed, same as the desktop app. */
export function effectiveStatus(r: Pick<RendezVous, 'dateHeure' | 'dureeMin' | 'statut'>, now = new Date()): string {
  if (r.statut === 'planifié' && rdvEnd(r) < now) return 'manqué';
  return r.statut;
}
