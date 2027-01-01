export interface Transaction {
  id: number;
  type: 'revenu' | 'depense';
  montant: number;
  date: string;
  categorieId: number;
  categorie: string;
  modePaiement: string;
  sourceType: string | null;
  sourceId: number | null;
  patientId: number | null;
  patientNom: string | null;
  note: string | null;
  automatique: boolean;
}

export type NewTransaction = Omit<Transaction, 'id' | 'categorie' | 'patientNom' | 'sourceType' | 'sourceId' | 'automatique'> & { id?: number };

export interface Category {
  id: number;
  nom: string;
  type: 'revenu' | 'depense';
  systeme: boolean;
}

export interface Closure {
  id: number;
  date: string;
  attendu: number;
  compte: number;
  ecart: number;
  note: string | null;
}
