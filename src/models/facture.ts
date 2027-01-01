export interface Paiement {
  id: number;
  factureId: number;
  date: string;
  montant: number;
  mode: string;
  note: string | null;
  automatique: boolean;
}

export interface FactureLigne {
  id: number;
  factureId: number;
  description: string;
  quantite: number;
  prixUnitaire: number;
  total: number;
  categorie: string;
}

export interface Facture {
  id: number;
  numero: string;
  type: 'facture' | 'recu';
  date: string;
  patientId: number | null;
  sourceType: string | null;
  sourceId: number | null;
  tvaTaux: number;
  montantBase: number;
  montantTva: number;
  montantTotal: number;
  note: string | null;
  patientNom: string;
  patientPhone: string | null;
  paye: number;
  lignes: FactureLigne[];
  paiements: Paiement[];
}

export function reste(f: Pick<Facture, 'montantTotal' | 'paye'>): number {
  return f.montantTotal - f.paye;
}

export function statut(f: Pick<Facture, 'montantTotal' | 'paye'>): 'payée' | 'partielle' | 'impayée' {
  if (f.paye >= f.montantTotal) return 'payée';
  if (f.paye > 0) return 'partielle';
  return 'impayée';
}
