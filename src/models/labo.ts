export const STATUTS_LABO = ['à envoyer', 'envoyé', 'reçu', 'posé'] as const;
export const TRAVAUX = [
  'Couronne céramique',
  'Couronne métallique',
  'Bridge',
  'Prothèse amovible',
  'Inlay-core',
  'Facette',
  'Gouttière',
  'Prothèse provisoire',
  'Réparation',
  'Autre',
];

export interface Labo {
  id: number;
  patientId: number;
  patientNom: string;
  dent: string | null;
  travail: string;
  laboratoire: string | null;
  statut: string;
  dateEnvoi: string | null;
  datePrevue: string | null;
  dateReception: string | null;
  datePose: string | null;
  prixLabo: number;
  note: string | null;
}

export type NewLabo = Omit<Labo, 'id' | 'patientNom'> & { id?: number };

export function isLate(l: Pick<Labo, 'statut' | 'datePrevue'>, todayIso: string): boolean {
  return l.statut === 'envoyé' && l.datePrevue != null && l.datePrevue < todayIso;
}
