export const QUEUE_WAITING = 'en attente';
export const QUEUE_IN_PROGRESS = 'en consultation';
export const QUEUE_DONE = 'terminé';
export const QUEUE_ABSENT = 'absent';

export interface QueueEntry {
  id: number;
  patientId: number;
  patientNom: string;
  patientPhone: string | null;
  arrivee: string;
  motif: string | null;
  urgent: boolean;
  statut: string;
  rendezVousId: number | null;
}
