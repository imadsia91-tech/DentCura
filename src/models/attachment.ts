export const ATTACHMENT_TYPES = ['radio', 'analyse', 'photo', 'compte rendu', 'autre'] as const;

export interface Attachment {
  id: number;
  patientId: number;
  consultationId: number | null;
  nom: string;
  fichier: string; // relative path, e.g. "attachments/12/169...-radio.jpg"
  type: string;
  date: string;
  note: string | null;
}

export function isImageAttachment(a: Pick<Attachment, 'fichier'>): boolean {
  const n = a.fichier.toLowerCase();
  return n.endsWith('.png') || n.endsWith('.jpg') || n.endsWith('.jpeg') || n.endsWith('.gif') || n.endsWith('.bmp');
}

export function isPdfAttachment(a: Pick<Attachment, 'fichier'>): boolean {
  return a.fichier.toLowerCase().endsWith('.pdf');
}
