import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, CardTitle, ErrorBanner, FormLabel, ScreenContainer, TextField } from '../components/ui';
import PatientPickerModal from '../components/PatientPickerModal';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { STATUTS_LABO, TRAVAUX } from '../models/labo';
import { Patient, fullName } from '../models/patient';
import { editMoney, parseMoney } from '../lib/money';
import { deleteLabo, getLabo, saveLabo } from '../services/laboService';
import { LaboratoireStackParamList } from '../navigation/LaboratoireStack';

type Props = NativeStackScreenProps<LaboratoireStackParamList, 'LaboratoireEdit'>;

type FormState = {
  dent: string;
  travail: string;
  laboratoire: string;
  statut: string;
  datePrevue: string;
  prix: string;
  note: string;
};

const EMPTY: FormState = { dent: '', travail: '', laboratoire: '', statut: 'à envoyer', datePrevue: '', prix: '', note: '' };

export default function LaboratoireEditScreen({ route, navigation }: Props) {
  const id = route.params?.id;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const l = await getLabo(id);
    if (!l) return;
    setForm({
      dent: l.dent ?? '',
      travail: l.travail,
      laboratoire: l.laboratoire ?? '',
      statut: l.statut,
      datePrevue: l.datePrevue ?? '',
      prix: editMoney(l.prixLabo),
      note: l.note ?? '',
    });
    setPatient({ id: l.patientId, nom: l.patientNom } as Patient);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSave() {
    if (!patient) {
      setError('Choisissez un patient.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const savedId = await saveLabo({
        id,
        patientId: patient.id,
        dent: form.dent.trim() || null,
        travail: form.travail,
        laboratoire: form.laboratoire.trim() || null,
        statut: form.statut,
        dateEnvoi: null,
        datePrevue: form.datePrevue.trim() || null,
        dateReception: null,
        datePose: null,
        prixLabo: parseMoney(form.prix),
        note: form.note.trim() || null,
      });
      if (!id) navigation.replace('LaboratoireEdit', { id: savedId });
      else {
        await load();
        Alert.alert('Enregistré', 'La commande a été enregistrée.');
      }
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  function onDelete() {
    if (!id) return;
    Alert.alert('Supprimer cette commande ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await deleteLabo(id);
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
        <TextField label="Dent (optionnel)" value={form.dent} onChangeText={(v) => set('dent', v)} placeholder="ex. 26" />
      </Card>

      <Card>
        <CardTitle>Travail</CardTitle>
        <FormLabel>Type de travail</FormLabel>
        <ChoiceRow options={TRAVAUX} value={form.travail} onChange={(v) => set('travail', v ?? '')} />
        <TextField label="Laboratoire" value={form.laboratoire} onChangeText={(v) => set('laboratoire', v)} />
        <TextField label="Prix labo" value={form.prix} onChangeText={(v) => set('prix', v)} keyboardType="decimal-pad" />
        <TextField label="Note" value={form.note} onChangeText={(v) => set('note', v)} multiline />
      </Card>

      <Card>
        <CardTitle>Suivi</CardTitle>
        <FormLabel>Statut</FormLabel>
        <ChoiceRow options={STATUTS_LABO as unknown as string[]} value={form.statut} onChange={(v) => set('statut', v ?? 'à envoyer')} />
        <TextField label="Date prévue de réception (AAAA-MM-JJ)" value={form.datePrevue} onChangeText={(v) => set('datePrevue', v)} />
      </Card>

      <Button title="Enregistrer" variant="primary" onPress={onSave} loading={busy} disabled={!form.travail} />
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

function ChoiceRow({ options, value, onChange }: { options: string[]; value: string | null; onChange: (v: string | null) => void }) {
  return (
    <View style={styles.choiceRow}>
      {options.map((opt) => {
        const selected = value === opt;
        return (
          <Pressable key={opt} onPress={() => onChange(opt)} style={[styles.choice, selected && styles.choiceSelected]}>
            <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{opt}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  patientPick: { borderWidth: 1.5, borderColor: colors.border, borderRadius: 8, padding: spacing.md, backgroundColor: colors.surface, marginBottom: spacing.md },
  patientPickText: { color: colors.textPrimary, fontSize: 16 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  choice: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  choiceSelected: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  choiceText: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  choiceTextSelected: { color: '#fff' },
});
