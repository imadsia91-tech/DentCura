import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Button, Card, CardTitle, ErrorBanner, FormLabel, ScreenContainer, TextField } from '../components/ui';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { PAYMENT_MODES } from '../models/consultation';
import { editMoney, formatMoneyWithCurrency, parseMoney } from '../lib/money';
import { deleteConsultation, getConsultation, saveConsultation } from '../services/consultationService';
import { finishForPatient } from '../services/queueService';
import { PatientsStackParamList } from '../navigation/PatientsStack';

type Props = NativeStackScreenProps<PatientsStackParamList, 'ConsultationEdit'>;

const nowDate = () => new Date().toISOString().slice(0, 10);
const nowTime = () => new Date().toISOString().slice(11, 16);

type FormState = {
  date: string;
  heure: string;
  motif: string;
  symptomes: string;
  examenClinique: string;
  temperature: string;
  tension: string;
  pouls: string;
  spo2: string;
  glycemie: string;
  poids: string;
  taille: string;
  diagnostic: string;
  actes: string;
  notes: string;
  honoraires: string;
  modePaiement: string;
  dateSuivi: string;
};

const EMPTY: FormState = {
  date: nowDate(),
  heure: nowTime(),
  motif: '',
  symptomes: '',
  examenClinique: '',
  temperature: '',
  tension: '',
  pouls: '',
  spo2: '',
  glycemie: '',
  poids: '',
  taille: '',
  diagnostic: '',
  actes: '',
  notes: '',
  honoraires: '',
  modePaiement: 'espèces',
  dateSuivi: '',
};

function numOrNull(s: string): number | null {
  if (!s.trim()) return null;
  const n = Number(s.replace(',', '.'));
  return Number.isNaN(n) ? null : n;
}

export default function ConsultationEditScreen({ route, navigation }: Props) {
  const id = route.params?.id;
  const patientId = route.params.patientId;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [billedAmount, setBilledAmount] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const k = await getConsultation(id);
    if (!k) return;
    setForm({
      date: k.dateHeure.slice(0, 10),
      heure: k.dateHeure.slice(11, 16),
      motif: k.motif ?? '',
      symptomes: k.symptomes ?? '',
      examenClinique: k.examenClinique ?? '',
      temperature: k.temperature != null ? String(k.temperature) : '',
      tension: k.tension ?? '',
      pouls: k.pouls != null ? String(k.pouls) : '',
      spo2: k.spo2 != null ? String(k.spo2) : '',
      glycemie: k.glycemie != null ? String(k.glycemie) : '',
      poids: k.poids != null ? String(k.poids) : '',
      taille: k.taille != null ? String(k.taille) : '',
      diagnostic: k.diagnostic ?? '',
      actes: k.actes ?? '',
      notes: k.notes ?? '',
      honoraires: editMoney(k.honoraires),
      modePaiement: k.modePaiement,
      dateSuivi: k.dateSuivi ?? '',
    });
    setBilledAmount(await formatMoneyWithCurrency(k.honoraires));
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
    setError(null);
    setBusy(true);
    try {
      const savedId = await saveConsultation({
        id,
        patientId,
        dateHeure: `${form.date} ${form.heure}:00`,
        motif: form.motif.trim() || null,
        symptomes: form.symptomes.trim() || null,
        examenClinique: form.examenClinique.trim() || null,
        temperature: numOrNull(form.temperature),
        tension: form.tension.trim() || null,
        pouls: form.pouls.trim() ? Math.round(Number(form.pouls)) : null,
        spo2: form.spo2.trim() ? Math.round(Number(form.spo2)) : null,
        glycemie: numOrNull(form.glycemie),
        poids: numOrNull(form.poids),
        taille: numOrNull(form.taille),
        diagnostic: form.diagnostic.trim() || null,
        actes: form.actes.trim() || null,
        notes: form.notes.trim() || null,
        honoraires: parseMoney(form.honoraires),
        dateSuivi: form.dateSuivi.trim() || null,
        modePaiement: form.modePaiement,
      });
      await finishForPatient(patientId);
      if (!id) navigation.replace('ConsultationEdit', { id: savedId, patientId });
      else {
        await load();
        Alert.alert('Enregistré', 'La consultation a été enregistrée.');
      }
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  function onDelete() {
    if (!id) return;
    Alert.alert('Supprimer cette consultation ?', 'La facture associée sera aussi supprimée. Cette action est définitive.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteConsultation(id);
            navigation.goBack();
          } catch (e: any) {
            setError(e?.message ?? String(e));
          }
        },
      },
    ]);
  }

  return (
    <ScreenContainer>
      <ErrorBanner message={error} />

      <Card>
        <CardTitle>Date</CardTitle>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <TextField label="Date (AAAA-MM-JJ)" value={form.date} onChangeText={(v) => set('date', v)} style={{ flex: 1 }} />
          <TextField label="Heure (HH:MM)" value={form.heure} onChangeText={(v) => set('heure', v)} style={{ flex: 1 }} />
        </View>
        <TextField label="Motif" value={form.motif} onChangeText={(v) => set('motif', v)} />
      </Card>

      <Card>
        <CardTitle>Examen</CardTitle>
        <TextField label="Symptômes" value={form.symptomes} onChangeText={(v) => set('symptomes', v)} multiline />
        <TextField label="Examen clinique" value={form.examenClinique} onChangeText={(v) => set('examenClinique', v)} multiline />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <TextField label="Température (°C)" value={form.temperature} onChangeText={(v) => set('temperature', v)} keyboardType="decimal-pad" style={{ flex: 1 }} />
          <TextField label="Tension" value={form.tension} onChangeText={(v) => set('tension', v)} placeholder="12/8" style={{ flex: 1 }} />
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <TextField label="Pouls (bpm)" value={form.pouls} onChangeText={(v) => set('pouls', v)} keyboardType="number-pad" style={{ flex: 1 }} />
          <TextField label="SpO2 (%)" value={form.spo2} onChangeText={(v) => set('spo2', v)} keyboardType="number-pad" style={{ flex: 1 }} />
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <TextField label="Glycémie" value={form.glycemie} onChangeText={(v) => set('glycemie', v)} keyboardType="decimal-pad" style={{ flex: 1 }} />
          <TextField label="Poids (kg)" value={form.poids} onChangeText={(v) => set('poids', v)} keyboardType="decimal-pad" style={{ flex: 1 }} />
          <TextField label="Taille (cm)" value={form.taille} onChangeText={(v) => set('taille', v)} keyboardType="decimal-pad" style={{ flex: 1 }} />
        </View>
      </Card>

      <Card>
        <CardTitle>Diagnostic et actes</CardTitle>
        <TextField label="Diagnostic" value={form.diagnostic} onChangeText={(v) => set('diagnostic', v)} multiline />
        <TextField label="Actes réalisés" value={form.actes} onChangeText={(v) => set('actes', v)} multiline />
        <TextField label="Notes" value={form.notes} onChangeText={(v) => set('notes', v)} multiline />
        <TextField label="Date de suivi (AAAA-MM-JJ, optionnel)" value={form.dateSuivi} onChangeText={(v) => set('dateSuivi', v)} />
      </Card>

      <Card>
        <CardTitle>Facturation</CardTitle>
        <TextField label="Honoraires" value={form.honoraires} onChangeText={(v) => set('honoraires', v)} keyboardType="decimal-pad" placeholder="0" />
        <FormLabel>Mode de paiement</FormLabel>
        <ChoiceRow options={PAYMENT_MODES as unknown as string[]} value={form.modePaiement} onChange={(v) => set('modePaiement', v ?? 'espèces')} />
        {billedAmount ? <Text style={styles.billedHint}>Facturé et encaissé pour {billedAmount}.</Text> : null}
      </Card>

      <Button title="Enregistrer" variant="primary" onPress={onSave} loading={busy} />
      {id ? <Button title="Supprimer cette consultation" variant="danger" onPress={onDelete} style={{ marginTop: spacing.md }} /> : null}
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
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  choice: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  choiceSelected: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  choiceText: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  choiceTextSelected: { color: '#fff' },
  billedHint: { fontSize: 12, color: colors.textSecondary, marginTop: spacing.xs },
});
