import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, CardTitle, ErrorBanner, FormLabel, ScreenContainer, TextField } from '../components/ui';
import PatientPickerModal from '../components/PatientPickerModal';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { RDV_STATUTS } from '../models/rendezVous';
import { Patient, fullName } from '../models/patient';
import {
  deleteRendezVous,
  getRendezVous,
  overlaps,
  saveRendezVous,
  setStatus,
} from '../services/rendezVousService';
import { RendezVousStackParamList } from '../navigation/RendezVousStack';

type Props = NativeStackScreenProps<RendezVousStackParamList, 'RendezVousEdit'>;

const nowDate = () => new Date().toISOString().slice(0, 10);
const nowTime = () => new Date().toISOString().slice(11, 16);

type FormState = {
  date: string;
  heure: string;
  duree: string;
  motif: string;
  notes: string;
  statut: string;
};

const EMPTY: FormState = { date: nowDate(), heure: nowTime(), duree: '30', motif: '', notes: '', statut: 'planifié' };

export default function RendezVousEditScreen({ route, navigation }: Props) {
  const id = route.params?.id;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const r = await getRendezVous(id);
    if (!r) return;
    setForm({
      date: r.dateHeure.slice(0, 10),
      heure: r.dateHeure.slice(11, 16),
      duree: String(r.dureeMin),
      motif: r.motif ?? '',
      notes: r.notes ?? '',
      statut: r.statut,
    });
    setPatient({
      id: r.patientId,
      nom: r.patientNom,
      prenom: null,
      telephone: r.patientPhone,
      numeroDossier: null,
      sexe: null,
      dateNaissance: null,
      poids: null,
      telephone2: null,
      adresse: null,
      email: null,
      profession: null,
      groupeSanguin: null,
      assurance: null,
      personneContact: null,
      allergies: null,
      antecedents: null,
      photoPath: null,
      notes: null,
      archive: false,
      createdAt: '',
    });
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function doSave() {
    if (!patient) {
      setError('Choisissez un patient.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const dateHeure = `${form.date} ${form.heure}:00`;
      const dureeMin = Math.round(Number(form.duree)) || 30;
      const overlapping = await overlaps(dateHeure, dureeMin, id ?? 0);
      if (overlapping.length > 0) {
        const names = overlapping.map((o) => o.patientNom).join(', ');
        Alert.alert('Chevauchement', `Ce créneau chevauche un autre rendez-vous (${names}). Continuer quand même ?`, [
          { text: 'Annuler', style: 'cancel', onPress: () => setBusy(false) },
          { text: 'Continuer', onPress: () => doPersist(dateHeure, dureeMin) },
        ]);
        return;
      }
      await doPersist(dateHeure, dureeMin);
    } catch (e: any) {
      setError(e?.message ?? String(e));
      setBusy(false);
    }
  }

  async function doPersist(dateHeure: string, dureeMin: number) {
    try {
      const savedId = await saveRendezVous({
        id,
        patientId: patient!.id,
        dateHeure,
        dureeMin,
        motif: form.motif.trim() || null,
        notes: form.notes.trim() || null,
        statut: form.statut,
      });
      if (!id) navigation.replace('RendezVousEdit', { id: savedId });
      else {
        await load();
        Alert.alert('Enregistré', 'Le rendez-vous a été enregistré.');
      }
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  function onDelete() {
    if (!id) return;
    Alert.alert('Supprimer ce rendez-vous ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await deleteRendezVous(id);
          navigation.goBack();
        },
      },
    ]);
  }

  return (
    <ScreenContainer>
      <ErrorBanner message={error} />

      <Card>
        <CardTitle>Patient</CardTitle>
        <Pressable onPress={() => setPickerVisible(true)} style={styles.patientPick}>
          <Text style={styles.patientPickText}>{patient ? fullName(patient) : 'Choisir un patient…'}</Text>
        </Pressable>
      </Card>

      <Card>
        <CardTitle>Date et durée</CardTitle>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <TextField label="Date (AAAA-MM-JJ)" value={form.date} onChangeText={(v) => set('date', v)} style={{ flex: 1 }} />
          <TextField label="Heure (HH:MM)" value={form.heure} onChangeText={(v) => set('heure', v)} style={{ flex: 1 }} />
        </View>
        <TextField label="Durée (minutes)" value={form.duree} onChangeText={(v) => set('duree', v)} keyboardType="number-pad" />
        <TextField label="Motif" value={form.motif} onChangeText={(v) => set('motif', v)} />
        <TextField label="Notes" value={form.notes} onChangeText={(v) => set('notes', v)} multiline />
      </Card>

      {id ? (
        <Card>
          <CardTitle>Statut</CardTitle>
          <View style={styles.choiceRow}>
            {RDV_STATUTS.map((s) => {
              const selected = form.statut === s;
              return (
                <Pressable
                  key={s}
                  onPress={async () => {
                    set('statut', s);
                    await setStatus(id, s);
                  }}
                  style={[styles.choice, selected && styles.choiceSelected]}
                >
                  <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{s}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ) : null}

      <Button title="Enregistrer" variant="primary" onPress={doSave} loading={busy} disabled={!patient} />
      {id ? <Button title="Supprimer" variant="danger" onPress={onDelete} style={{ marginTop: spacing.md }} /> : null}

      <PatientPickerModal
        visible={pickerVisible}
        onSelect={(p) => {
          setPatient(p);
          setPickerVisible(false);
        }}
        onClose={() => setPickerVisible(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  patientPick: { borderWidth: 1.5, borderColor: colors.border, borderRadius: 8, padding: spacing.md, backgroundColor: colors.surface },
  patientPickText: { color: colors.textPrimary, fontSize: 16 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  choice: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  choiceSelected: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  choiceText: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  choiceTextSelected: { color: '#fff' },
});
