import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, CardTitle, ErrorBanner, FormLabel, Pill, ScreenContainer, TextField } from '../components/ui';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { shadow } from '../theme/shadows';
import { type } from '../theme/typography';
import { GROUPES_SANGUINS, NewPatient, Patient, SEXES } from '../models/patient';
import { ATTACHMENT_TYPES, Attachment, isImageAttachment, isPdfAttachment } from '../models/attachment';
import {
  deletePatient,
  getPatient,
  hasHistory,
  importPhoto,
  photoUri,
  savePatient,
  setArchived,
  WeightPoint,
  weightHistory,
} from '../services/patientService';
import { addAttachment, deleteAttachment, listAttachments, openAttachment } from '../services/attachmentService';
import { pickAttachment, PickedFile } from '../lib/attachmentPicker';
import { Consultation } from '../models/consultation';
import { listForPatient } from '../services/consultationService';
import { formatMoneyWithCurrency } from '../lib/money';
import { PatientsStackParamList } from '../navigation/PatientsStack';

type Props = NativeStackScreenProps<PatientsStackParamList, 'PatientDetail'>;

type FormState = {
  numeroDossier: string;
  nom: string;
  prenom: string;
  sexe: string | null;
  dateNaissance: string;
  poids: string;
  telephone: string;
  telephone2: string;
  adresse: string;
  email: string;
  profession: string;
  groupeSanguin: string | null;
  assurance: string;
  personneContact: string;
  allergies: string;
  antecedents: string;
  photoPath: string | null;
  notes: string;
};

const EMPTY: FormState = {
  numeroDossier: '',
  nom: '',
  prenom: '',
  sexe: null,
  dateNaissance: '',
  poids: '',
  telephone: '',
  telephone2: '',
  adresse: '',
  email: '',
  profession: '',
  groupeSanguin: null,
  assurance: '',
  personneContact: '',
  allergies: '',
  antecedents: '',
  photoPath: null,
  notes: '',
};

function toForm(p: Patient): FormState {
  return {
    numeroDossier: p.numeroDossier ?? '',
    nom: p.nom,
    prenom: p.prenom ?? '',
    sexe: p.sexe,
    dateNaissance: p.dateNaissance ?? '',
    poids: p.poids != null ? String(p.poids) : '',
    telephone: p.telephone ?? '',
    telephone2: p.telephone2 ?? '',
    adresse: p.adresse ?? '',
    email: p.email ?? '',
    profession: p.profession ?? '',
    groupeSanguin: p.groupeSanguin,
    assurance: p.assurance ?? '',
    personneContact: p.personneContact ?? '',
    allergies: p.allergies ?? '',
    antecedents: p.antecedents ?? '',
    photoPath: p.photoPath,
    notes: p.notes ?? '',
  };
}

export default function PatientDetailScreen({ route, navigation }: Props) {
  const id = route.params?.id;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [archive, setArchive] = useState(false);
  const [weights, setWeights] = useState<WeightPoint[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [consultationFees, setConsultationFees] = useState<Record<number, string>>({});
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [canDelete, setCanDelete] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(!!id);

  const [pendingFile, setPendingFile] = useState<PickedFile | null>(null);
  const [pendingType, setPendingType] = useState<string>('autre');
  const [pendingNote, setPendingNote] = useState('');
  const [addingFile, setAddingFile] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const p = await getPatient(id);
      if (p) {
        setForm(toForm(p));
        setArchive(p.archive);
        setWeights(await weightHistory(id));
        setAttachments(await listAttachments(id));
        setCanDelete(!(await hasHistory(id)));
        const ks = await listForPatient(id);
        setConsultations(ks);
        const fees: Record<number, string> = {};
        for (const k of ks) fees[k.id] = await formatMoneyWithCurrency(k.honoraires);
        setConsultationFees(fees);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function changePhoto() {
    const picked = await pickAttachment({ allowPdf: false, title: 'Photo du patient' });
    if (!picked) return;
    try {
      const stored = await importPhoto(picked.uri);
      set('photoPath', stored);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    }
  }

  async function startAddAttachment() {
    const picked = await pickAttachment({ allowPdf: true, title: 'Ajouter un document' });
    if (!picked) return;
    setPendingFile(picked);
    setPendingType(picked.mimeType?.startsWith('image/') ? 'photo' : 'autre');
    setPendingNote('');
  }

  async function confirmAddAttachment() {
    if (!id || !pendingFile) return;
    setAddingFile(true);
    try {
      await addAttachment(id, null, pendingFile, pendingType, pendingNote);
      setPendingFile(null);
      setAttachments(await listAttachments(id));
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setAddingFile(false);
    }
  }

  async function onOpenAttachment(a: Attachment) {
    try {
      await openAttachment(a);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    }
  }

  function onDeleteAttachment(a: Attachment) {
    Alert.alert('Supprimer ce fichier ?', a.nom, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await deleteAttachment(a);
          if (id) setAttachments(await listAttachments(id));
        },
      },
    ]);
  }

  async function onSave() {
    setError(null);
    setBusy(true);
    try {
      const payload: NewPatient = {
        id,
        numeroDossier: form.numeroDossier.trim() || null,
        nom: form.nom,
        prenom: form.prenom.trim() || null,
        sexe: form.sexe,
        dateNaissance: form.dateNaissance.trim() || null,
        poids: form.poids.trim() ? Number(form.poids.replace(',', '.')) : null,
        telephone: form.telephone.trim() || null,
        telephone2: form.telephone2.trim() || null,
        adresse: form.adresse.trim() || null,
        email: form.email.trim() || null,
        profession: form.profession.trim() || null,
        groupeSanguin: form.groupeSanguin,
        assurance: form.assurance.trim() || null,
        personneContact: form.personneContact.trim() || null,
        allergies: form.allergies.trim() || null,
        antecedents: form.antecedents.trim() || null,
        photoPath: form.photoPath,
        notes: form.notes.trim() || null,
      };
      if (form.poids.trim() && Number.isNaN(payload.poids)) throw new Error('Poids invalide.');
      const savedId = await savePatient(payload);
      if (!id) navigation.replace('PatientDetail', { id: savedId });
      else {
        await load();
        Alert.alert('Enregistré', 'Les informations du patient ont été enregistrées.');
      }
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  async function onToggleArchive() {
    if (!id) return;
    const next = !archive;
    await setArchived(id, next);
    setArchive(next);
    Alert.alert(
      next ? 'Patient archivé' : 'Patient désarchivé',
      next
        ? "Ce patient est masqué de la liste par défaut, mais ses informations sont conservées. Pour le retrouver, activez « Patients archivés » dans la liste des patients."
        : 'Ce patient réapparaît maintenant dans la liste par défaut.',
    );
  }

  function onDelete() {
    if (!id) return;
    Alert.alert('Supprimer ce patient ?', 'Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePatient(id);
            navigation.goBack();
          } catch (e: any) {
            setError(e?.message ?? String(e));
          }
        },
      },
    ]);
  }

  const uri = photoUri({ photoPath: form.photoPath });

  return (
    <ScreenContainer>
      <ErrorBanner message={error} />

      <Card style={{ alignItems: 'center' }}>
        {uri ? (
          <Image source={{ uri }} style={styles.photo} />
        ) : (
          <View style={[styles.photo, styles.photoPlaceholder]}>
            <Text style={styles.photoPlaceholderIcon}>🧑</Text>
          </View>
        )}
        <Button title="📷 Changer la photo" onPress={changePhoto} style={{ marginTop: spacing.md }} />
        {id && archive ? <Pill text="Archivé" tone="warn" /> : null}
      </Card>

      <Card>
        <CardTitle>Identité</CardTitle>
        <TextField label="Nom" value={form.nom} onChangeText={(v) => set('nom', v)} />
        <TextField label="Prénom" value={form.prenom} onChangeText={(v) => set('prenom', v)} />
        <FormLabel>Sexe</FormLabel>
        <ChoiceRow options={SEXES as unknown as string[]} value={form.sexe} onChange={(v) => set('sexe', v)} />
        <TextField
          label="Date de naissance (AAAA-MM-JJ)"
          value={form.dateNaissance}
          onChangeText={(v) => set('dateNaissance', v)}
          placeholder="1990-05-20"
        />
        <TextField label="Poids (kg)" value={form.poids} onChangeText={(v) => set('poids', v)} keyboardType="decimal-pad" />
        <TextField label="N° de dossier" value={form.numeroDossier} onChangeText={(v) => set('numeroDossier', v)} />
      </Card>

      <Card>
        <CardTitle>Coordonnées</CardTitle>
        <TextField label="Téléphone" value={form.telephone} onChangeText={(v) => set('telephone', v)} keyboardType="phone-pad" />
        <TextField label="Téléphone 2" value={form.telephone2} onChangeText={(v) => set('telephone2', v)} keyboardType="phone-pad" />
        <TextField label="Adresse" value={form.adresse} onChangeText={(v) => set('adresse', v)} multiline />
        <TextField label="E-mail" value={form.email} onChangeText={(v) => set('email', v)} keyboardType="email-address" autoCapitalize="none" />
        <TextField label="Personne à contacter" value={form.personneContact} onChangeText={(v) => set('personneContact', v)} />
      </Card>

      <Card>
        <CardTitle>Informations médicales</CardTitle>
        <TextField label="Profession" value={form.profession} onChangeText={(v) => set('profession', v)} />
        <FormLabel>Groupe sanguin</FormLabel>
        <ChoiceRow options={GROUPES_SANGUINS as unknown as string[]} value={form.groupeSanguin} onChange={(v) => set('groupeSanguin', v)} />
        <TextField label="Assurance" value={form.assurance} onChangeText={(v) => set('assurance', v)} />
        <TextField label="Allergies" value={form.allergies} onChangeText={(v) => set('allergies', v)} multiline />
        <TextField label="Antécédents" value={form.antecedents} onChangeText={(v) => set('antecedents', v)} multiline />
        <TextField label="Notes" value={form.notes} onChangeText={(v) => set('notes', v)} multiline />
      </Card>

      {id && weights.length > 0 ? (
        <Card>
          <CardTitle>Historique du poids</CardTitle>
          {weights
            .slice()
            .reverse()
            .map((w, i) => (
              <View key={i} style={[styles.weightRow, i === weights.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={styles.weightDate}>{w.date}</Text>
                <Text style={styles.weightValue}>{w.poids} kg</Text>
              </View>
            ))}
        </Card>
      ) : null}

      {id ? (
        <Card>
          <CardTitle>Consultations</CardTitle>
          {consultations.map((k, i) => (
            <Pressable
              key={k.id}
              onPress={() => navigation.navigate('ConsultationEdit', { id: k.id, patientId: id })}
              style={[styles.consultRow, i === consultations.length - 1 && { borderBottomWidth: 0 }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.consultDate}>{k.dateHeure.slice(0, 16).replace('T', ' ')}</Text>
                <Text style={styles.consultMotif} numberOfLines={1}>
                  {k.motif || k.diagnostic || 'Consultation'}
                </Text>
              </View>
              <Text style={styles.consultFee}>{consultationFees[k.id] ?? ''}</Text>
            </Pressable>
          ))}
          {consultations.length === 0 ? <Text style={styles.emptyAttachments}>Aucune consultation pour l'instant.</Text> : null}
          <Button
            title="+ Nouvelle consultation"
            variant="primary"
            onPress={() => navigation.navigate('ConsultationEdit', { id: undefined, patientId: id })}
            style={{ marginTop: spacing.sm }}
          />
        </Card>
      ) : null}

      {id ? (
        <Card>
          <CardTitle>Pièces jointes</CardTitle>
          {attachments.map((a, i) => (
            <Pressable
              key={a.id}
              onPress={() => onOpenAttachment(a)}
              onLongPress={() => onDeleteAttachment(a)}
              style={[styles.attachmentRow, i === attachments.length - 1 && { borderBottomWidth: 0 }]}
            >
              <Text style={styles.attachmentIcon}>{isImageAttachment(a) ? '🖼️' : isPdfAttachment(a) ? '📄' : '📁'}</Text>
              <View style={{ flex: 1, marginLeft: spacing.sm }}>
                <Text style={styles.attachmentName} numberOfLines={1}>
                  {a.nom}
                </Text>
                <Text style={styles.attachmentDate}>{a.date}</Text>
              </View>
              <Pill text={a.type} />
            </Pressable>
          ))}
          {attachments.length === 0 ? <Text style={styles.emptyAttachments}>Aucun document pour l'instant.</Text> : null}

          {pendingFile ? (
            <View style={styles.pendingBox}>
              <Text style={styles.pendingName} numberOfLines={1}>
                {pendingFile.name}
              </Text>
              <FormLabel>Type de document</FormLabel>
              <ChoiceRow options={ATTACHMENT_TYPES as unknown as string[]} value={pendingType} onChange={(v) => setPendingType(v ?? 'autre')} />
              <TextField label="Note (optionnel)" value={pendingNote} onChangeText={setPendingNote} />
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <Button title="Ajouter ce fichier" variant="primary" onPress={confirmAddAttachment} loading={addingFile} style={{ flex: 1 }} />
                <Button title="Annuler" onPress={() => setPendingFile(null)} style={{ flex: 1 }} />
              </View>
            </View>
          ) : (
            <Button title="+ Ajouter un document" onPress={startAddAttachment} style={{ marginTop: spacing.sm }} />
          )}
          <Text style={styles.attachmentHint}>Appui long sur un fichier pour le supprimer.</Text>
        </Card>
      ) : null}

      <Button title="Enregistrer" variant="primary" onPress={onSave} loading={busy} disabled={!form.nom.trim() || loading} />

      {id ? (
        <View style={styles.actionsRow}>
          <Button title={archive ? 'Désarchiver' : 'Archiver'} onPress={onToggleArchive} style={{ flex: 1 }} />
          <Button title="Supprimer" variant="danger" onPress={onDelete} disabled={!canDelete} style={{ flex: 1 }} />
        </View>
      ) : null}
      {id && !canDelete ? (
        <Text style={styles.deleteHint}>Ce patient a un historique : il ne peut être qu'archivé, pas supprimé.</Text>
      ) : null}
    </ScreenContainer>
  );
}

function ChoiceRow({ options, value, onChange }: { options: string[]; value: string | null; onChange: (v: string | null) => void }) {
  return (
    <View style={styles.choiceRow}>
      {options.map((opt) => {
        const selected = value === opt;
        return (
          <Pressable
            key={opt}
            onPress={() => onChange(selected ? null : opt)}
            style={[styles.choice, selected && styles.choiceSelected]}
          >
            <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{opt}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  consultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  consultDate: { ...type.xs, color: colors.textTertiary, textTransform: 'none' },
  consultMotif: { ...type.sm, fontWeight: '600', color: colors.textPrimary, marginTop: 2 },
  consultFee: { ...type.sm, fontWeight: '700', color: colors.primary },
  photo: { width: 96, height: 96, borderRadius: 48, ...shadow.card },
  photoPlaceholder: { backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center' },
  photoPlaceholderIcon: { fontSize: 36 },
  weightRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  weightDate: { ...type.sm, color: colors.textSecondary },
  weightValue: { ...type.sm, color: colors.textPrimary, fontWeight: '600' },
  actionsRow: { flexDirection: 'row', gap: spacing.md, justifyContent: 'space-between', marginTop: spacing.md },
  deleteHint: { ...type.xs, color: colors.textTertiary, marginTop: spacing.sm, textAlign: 'center', textTransform: 'none' },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  choice: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  choiceSelected: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  choiceText: { ...type.sm, fontWeight: '600', color: colors.textPrimary },
  choiceTextSelected: { color: '#fff' },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  attachmentIcon: { fontSize: 22 },
  attachmentName: { ...type.sm, fontWeight: '600', color: colors.textPrimary },
  attachmentDate: { ...type.xs, color: colors.textTertiary, textTransform: 'none', marginTop: 2 },
  emptyAttachments: { ...type.sm, color: colors.textSecondary, paddingVertical: spacing.sm },
  attachmentHint: { ...type.xs, color: colors.textTertiary, textTransform: 'none', marginTop: spacing.sm, textAlign: 'center' },
  pendingBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSunken,
  },
  pendingName: { ...type.sm, fontWeight: '600', color: colors.textPrimary, marginBottom: spacing.sm },
});
