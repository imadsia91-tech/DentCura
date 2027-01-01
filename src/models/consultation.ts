export interface Consultation {
  id: number;
  patientId: number;
  dateHeure: string;
  motif: string | null;
  symptomes: string | null;
  examenClinique: string | null;
  temperature: number | null;
  tension: string | null;
  pouls: number | null;
  spo2: number | null;
  glycemie: number | null;
  poids: number | null;
  taille: number | null;
  diagnostic: string | null;
  actes: string | null;
  notes: string | null;
  honoraires: number; // centimes
  dateSuivi: string | null;
  modePaiement: string;
  patientNom: string;
}

export type NewConsultation = Omit<Consultation, 'id' | 'patientNom'> & { id?: number };

export const PAYMENT_MODES = ['espèces', 'carte', 'chèque'] as const;
