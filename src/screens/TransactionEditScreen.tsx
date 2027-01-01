import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, CardTitle, ErrorBanner, FormLabel, ScreenContainer, TextField } from '../components/ui';
import PatientPickerModal from '../components/PatientPickerModal';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { Category } from '../models/transaction';
import { Patient, fullName } from '../models/patient';
import { parseMoney } from '../lib/money';
import { categories, PAYMENT_MODES, saveManual } from '../services/tresorerieService';
import { TresorerieStackParamList } from '../navigation/TresorerieStack';

type Props = NativeStackScreenProps<TresorerieStackParamList, 'TransactionEdit'>;

const nowDate = () => new Date().toISOString().slice(0, 10);
const nowTime = () => new Date().toISOString().slice(11, 16);

export default function TransactionEditScreen({ navigation }: Props) {
  const [type, setType] = useState<'revenu' | 'depense'>('depense');
  const [cats, setCats] = useState<Category[]>([]);
  const [categorieId, setCategorieId] = useState<number | null>(null);
  const [montant, setMontant] = useState('');
  const [date, setDate] = useState(nowDate());
  const [heure, setHeure] = useState(nowTime());
  const [mode, setMode] = useState('espèces');
  const [patient, setPatient] = useState<Patient | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadCats = useCallback(async () => {
    const list = await categories(type);
    setCats(list);
    if (!list.some((c) => c.id === categorieId)) setCategorieId(list[0]?.id ?? null);
  }, [type]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadCats();
  }, [loadCats]);

  useFocusEffect(
    useCallback(() => {
      loadCats();
    }, [loadCats]),
  );

  async function onSave() {
    if (!categorieId) {
      setError('Choisissez une catégorie.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await saveManual({
        type,
        montant: parseMoney(montant),
        date: `${date} ${heure}:00`,
        categorieId,
        modePaiement: mode,
        patientId: patient?.id ?? null,
        note: note.trim() || null,
      });
      navigation.goBack();
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenContainer>
      <ErrorBanner message={error} />

      <Card>
        <CardTitle>Type</CardTitle>
        <View style={styles.choiceRow}>
          {(['depense', 'revenu'] as const).map((t) => {
            const selected = type === t;
            return (
              <Pressable key={t} onPress={() => setType(t)} style={[styles.choice, selected && styles.choiceSelected]}>
                <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{t === 'depense' ? 'Dépense' : 'Revenu'}</Text>
              </Pressable>
            );
          })}
        </View>
        <FormLabel>Catégorie</FormLabel>
        <View style={styles.choiceRow}>
          {cats.map((c) => {
            const selected = categorieId === c.id;
            return (
              <Pressable key={c.id} onPress={() => setCategorieId(c.id)} style={[styles.choice, selected && styles.choiceSelected]}>
                <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{c.nom}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <CardTitle>Montant et date</CardTitle>
        <TextField label="Montant" value={montant} onChangeText={setMontant} keyboardType="decimal-pad" placeholder="0" />
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <TextField label="Date (AAAA-MM-JJ)" value={date} onChangeText={setDate} style={{ flex: 1 }} />
          <TextField label="Heure (HH:MM)" value={heure} onChangeText={setHeure} style={{ flex: 1 }} />
        </View>
        <FormLabel>Mode de paiement</FormLabel>
        <View style={styles.choiceRow}>
          {PAYMENT_MODES.map((m) => {
            const selected = mode === m;
            return (
              <Pressable key={m} onPress={() => setMode(m)} style={[styles.choice, selected && styles.choiceSelected]}>
                <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{m}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <CardTitle>Détails (optionnel)</CardTitle>
        <Pressable onPress={() => setPickerVisible(true)} style={styles.patientPick}>
          <Text style={styles.patientPickText}>{patient ? fullName(patient) : 'Lier à un patient…'}</Text>
        </Pressable>
        {patient ? <Button title="Retirer le patient" variant="link" onPress={() => setPatient(null)} /> : null}
        <TextField label="Note" value={note} onChangeText={setNote} multiline />
      </Card>

      <Button title="Enregistrer" variant="primary" onPress={onSave} loading={busy} disabled={!categorieId || !montant.trim()} />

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
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  choice: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  choiceSelected: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  choiceText: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  choiceTextSelected: { color: '#fff' },
  patientPick: { borderWidth: 1.5, borderColor: colors.border, borderRadius: 8, padding: spacing.md, backgroundColor: colors.surface, marginBottom: spacing.sm },
  patientPickText: { color: colors.textPrimary, fontSize: 16 },
});
