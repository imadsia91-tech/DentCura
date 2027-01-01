import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, CardTitle, ErrorBanner, ScreenContainer, TextField } from '../components/ui';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { type } from '../theme/typography';
import { Facture, reste } from '../models/facture';
import { formatMoney } from '../lib/money';
import { currency } from '../services/settingsService';
import { patientDebt, payPatient, unpaidOf } from '../services/factureService';
import { PAYMENT_MODES } from '../services/tresorerieService';
import { FacturesStackParamList } from '../navigation/FacturesStack';

type Props = NativeStackScreenProps<FacturesStackParamList, 'PatientDebt'>;

export default function PatientDebtScreen({ route, navigation }: Props) {
  const { patientId, patientNom } = route.params;
  const [bills, setBills] = useState<Omit<Facture, 'lignes' | 'paiements'>[]>([]);
  const [debt, setDebt] = useState(0);
  const [cur, setCur] = useState('DZD');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('espèces');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBills(await unpaidOf(patientId));
    setDebt(await patientDebt(patientId));
    setCur(await currency());
  }, [patientId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const money = (c: number) => `${formatMoney(c)} ${cur}`;

  async function onPay() {
    setError(null);
    setBusy(true);
    try {
      const n = Number(amount.replace(',', '.'));
      if (Number.isNaN(n) || n <= 0) throw new Error('Montant invalide.');
      await payPatient(patientId, Math.round(n * 100), mode, null);
      setAmount('');
      await load();
      if ((await patientDebt(patientId)) === 0) navigation.goBack();
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenContainer>
      <ErrorBanner message={error} />
      <Card style={{ alignItems: 'center' }}>
        <Text style={styles.name}>{patientNom}</Text>
        <Text style={styles.debt}>{money(debt)}</Text>
        <Text style={styles.debtLabel}>restant dû</Text>
      </Card>

      <Card>
        <CardTitle>Factures impayées</CardTitle>
        {bills.map((f, i) => (
          <Pressable
            key={f.id}
            onPress={() => navigation.navigate('FactureDetail', { id: f.id })}
            style={[styles.row, i === bills.length - 1 && { borderBottomWidth: 0 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.numero}>{f.numero}</Text>
              <Text style={styles.dateText}>{f.date.slice(0, 10)}</Text>
            </View>
            <Text style={styles.reste}>{money(reste(f))}</Text>
          </Pressable>
        ))}
      </Card>

      <Card>
        <CardTitle>Encaisser un paiement</CardTitle>
        <Text style={styles.hint}>Le montant est réparti sur les factures les plus anciennes en premier.</Text>
        <TextField label="Montant" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <View style={styles.modeRow}>
          {PAYMENT_MODES.map((m) => {
            const selected = mode === m;
            return (
              <Pressable key={m} onPress={() => setMode(m)} style={[styles.modeChip, selected && styles.modeChipActive]}>
                <Text style={[styles.modeChipText, selected && styles.modeChipTextActive]}>{m}</Text>
              </Pressable>
            );
          })}
        </View>
        <Button title="Encaisser" variant="primary" onPress={onPay} loading={busy} disabled={!amount.trim()} />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  name: { ...type.lg, color: colors.title },
  debt: { fontSize: 30, fontWeight: '700', color: colors.bad, marginTop: spacing.sm },
  debtLabel: { ...type.xs, color: colors.textSecondary, textTransform: 'none' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  numero: { ...type.sm, fontWeight: '600', color: colors.textPrimary },
  dateText: { ...type.xs, color: colors.textTertiary, textTransform: 'none', marginTop: 2 },
  reste: { ...type.sm, fontWeight: '700', color: colors.bad },
  hint: { ...type.xs, color: colors.textSecondary, textTransform: 'none', marginBottom: spacing.md },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  modeChip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  modeChipActive: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  modeChipText: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  modeChipTextActive: { color: '#fff' },
});
