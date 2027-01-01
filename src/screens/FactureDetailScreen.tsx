import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, CardTitle, ErrorBanner, Pill, ScreenContainer, TextField } from '../components/ui';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { type } from '../theme/typography';
import { Facture, reste, statut as statutOf } from '../models/facture';
import { formatMoney } from '../lib/money';
import { currency } from '../services/settingsService';
import { addPayment, deletePayment, getFacture } from '../services/factureService';
import { PAYMENT_MODES } from '../services/tresorerieService';
import { FacturesStackParamList } from '../navigation/FacturesStack';

type Props = NativeStackScreenProps<FacturesStackParamList, 'FactureDetail'>;

const STATUS_TONE: Record<string, 'ok' | 'warn'> = { payée: 'ok', partielle: 'warn', impayée: 'warn' };

export default function FactureDetailScreen({ route }: Props) {
  const { id } = route.params;
  const [facture, setFacture] = useState<Facture | null>(null);
  const [cur, setCur] = useState('DZD');
  const [showAdd, setShowAdd] = useState(false);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('espèces');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setFacture(await getFacture(id));
    setCur(await currency());
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const money = (c: number) => `${formatMoney(c)} ${cur}`;

  async function onAddPayment() {
    setError(null);
    setBusy(true);
    try {
      const n = Number(amount.replace(',', '.'));
      if (Number.isNaN(n) || n <= 0) throw new Error('Montant invalide.');
      await addPayment(id, Math.round(n * 100), mode, null, null);
      setShowAdd(false);
      setAmount('');
      await load();
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  function onDeletePayment(paymentId: number) {
    Alert.alert('Supprimer ce paiement ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await deletePayment(paymentId);
          await load();
        },
      },
    ]);
  }

  if (!facture) return <ScreenContainer><Text>Chargement…</Text></ScreenContainer>;

  const st = statutOf(facture);
  const left = reste(facture);

  return (
    <ScreenContainer>
      <ErrorBanner message={error} />

      <Card>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.numero}>{facture.numero}</Text>
            <Text style={styles.patientName}>{facture.patientNom}</Text>
            <Text style={styles.dateText}>{facture.date.slice(0, 16).replace('T', ' ')}</Text>
          </View>
          <Pill text={st} tone={STATUS_TONE[st] ?? 'ok'} />
        </View>
      </Card>

      <Card>
        <CardTitle>Détail</CardTitle>
        {facture.lignes.map((l, i) => (
          <View key={l.id} style={[styles.ligneRow, i === facture.lignes.length - 1 && { borderBottomWidth: 0 }]}>
            <Text style={styles.ligneDesc} numberOfLines={2}>
              {l.description}
              {l.quantite > 1 ? ` ×${l.quantite}` : ''}
            </Text>
            <Text style={styles.ligneTotal}>{money(l.total)}</Text>
          </View>
        ))}
        {facture.tvaTaux > 0 ? (
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>TVA ({facture.tvaTaux}%)</Text>
            <Text style={styles.totalValue}>{money(facture.montantTva)}</Text>
          </View>
        ) : null}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabelBold}>Total</Text>
          <Text style={styles.totalValueBold}>{money(facture.montantTotal)}</Text>
        </View>
      </Card>

      <Card>
        <CardTitle>Paiements</CardTitle>
        {facture.paiements.map((p, i) => (
          <View key={p.id} style={[styles.paiementRow, i === facture.paiements.length - 1 && { borderBottomWidth: 0 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.paiementDate}>
                {p.date.slice(0, 16).replace('T', ' ')} · {p.mode}
                {p.automatique ? ' · auto' : ''}
              </Text>
            </View>
            <Text style={styles.paiementAmount}>{money(p.montant)}</Text>
            {!p.automatique ? (
              <Text style={styles.deleteBtn} onPress={() => onDeletePayment(p.id)}>
                ✕
              </Text>
            ) : null}
          </View>
        ))}
        {left > 0 ? (
          showAdd ? (
            <View style={{ marginTop: spacing.sm }}>
              <TextField label="Montant" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={`Reste : ${money(left)}`} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md }}>
                {PAYMENT_MODES.map((m) => {
                  const selected = mode === m;
                  return (
                    <Pressable key={m} onPress={() => setMode(m)} style={[styles.modeChip, selected && styles.modeChipActive]}>
                      <Text style={[styles.modeChipText, selected && styles.modeChipTextActive]}>{m}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <Button title="Ajouter" variant="primary" onPress={onAddPayment} loading={busy} style={{ flex: 1 }} />
                <Button title="Annuler" onPress={() => setShowAdd(false)} style={{ flex: 1 }} />
              </View>
            </View>
          ) : (
            <Button title={`+ Paiement (reste ${money(left)})`} variant="primary" onPress={() => setShowAdd(true)} style={{ marginTop: spacing.sm }} />
          )
        ) : (
          <Text style={styles.paidFull}>Entièrement payée.</Text>
        )}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  numero: { ...type.xs, color: colors.textTertiary, textTransform: 'none' },
  patientName: { ...type.lg, color: colors.title, marginTop: 2 },
  dateText: { ...type.xs, color: colors.textSecondary, textTransform: 'none', marginTop: 2 },
  ligneRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  ligneDesc: { ...type.sm, color: colors.textPrimary, flex: 1, marginRight: spacing.sm },
  ligneTotal: { ...type.sm, fontWeight: '600', color: colors.textPrimary },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing.sm },
  totalLabel: { ...type.sm, color: colors.textSecondary },
  totalValue: { ...type.sm, color: colors.textSecondary },
  totalLabelBold: { ...type.base, fontWeight: '700', color: colors.textPrimary },
  totalValueBold: { ...type.base, fontWeight: '700', color: colors.primary },
  paiementRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  paiementDate: { ...type.xs, color: colors.textSecondary, textTransform: 'none' },
  paiementAmount: { ...type.sm, fontWeight: '700', color: colors.good },
  deleteBtn: { color: colors.danger, fontWeight: '700', marginLeft: spacing.sm, padding: spacing.xs },
  paidFull: { ...type.sm, color: colors.good, fontWeight: '600', marginTop: spacing.sm },
  modeChip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  modeChipActive: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  modeChipText: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  modeChipTextActive: { color: '#fff' },
});
