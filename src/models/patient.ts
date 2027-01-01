export const SEXES = ['Homme', 'Femme'] as const;
export const GROUPES_SANGUINS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

/** A patient of the practice: identity, contact details and the medical background. */
export interface Patient {
  id: number;
  numeroDossier: string | null;
  nom: string;
  prenom: string | null;
  sexe: string | null;
  dateNaissance: string | null;
  poids: number | null;
  telephone: string | null;
  telephone2: string | null;
  adresse: string | null;
  email: string | null;
  profession: string | null;
  groupeSanguin: string | null;
  assurance: string | null;
  personneContact: string | null;
  allergies: string | null;
  antecedents: string | null;
  photoPath: string | null;
  notes: string | null;
  archive: boolean;
  createdAt: string;
}

/** A new patient not yet saved — same shape minus the fields the database assigns. */
export type NewPatient = Omit<Patient, 'id' | 'archive' | 'createdAt'> & { id?: number };

export function fullName(p: Pick<Patient, 'nom' | 'prenom'>): string {
  return (p.nom ?? '') + (p.prenom && p.prenom.trim() ? ' ' + p.prenom : '');
}

/** Name followed by the phone number, for lists and pickers. */
export function patientLabel(p: Pick<Patient, 'nom' | 'prenom' | 'telephone'>): string {
  const name = fullName(p);
  return p.telephone && p.telephone.trim() ? `${name} · ${p.telephone}` : name;
}
