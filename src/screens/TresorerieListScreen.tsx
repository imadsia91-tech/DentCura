import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, CardTitle, StatCard, StatGrid, TextField } from '../components/ui';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { type } from '../theme/typography';
import { formatMoney } from '../lib/money';
import { currency } from '../services/settingsService';
import { Transaction } from '../models/transaction';
import { cashBalance, closeDay, closureOf, dayCash, deleteManual, journal, summary } from '../services/tresorerieService';
import { TresorerieStackParamList } from '../navigation/TresorerieStack';

type Props = NativeStackScreenProps<TresorerieStackParamList, 'TresorerieList'>;

const iso = (d: Date) => d.toISOString().slice(0, 10);
const today = () => iso(new Date());

export default function TresorerieListScreen({ navigation }: Props) {
  const [cur, setCur] = useState('DZD');
  const [cash, setCash] = useState(0);
  const [todaySum, setTodaySum] = useState({ revenus: 0, depenses: 0 });
  const [monthSum, setMonthSum] = useState({ revenus: 0, depenses: 0 });
  const [items, setItems] = useState<Transaction[]>([]);
  const [closed, setClosed] = useState(false);
  const [showClose, setShowClose] = useState(false);
  const [counted, setCounted] = useState('');

  const load = useCallback(async () => {
    const c = await currency();
    setCur(c);
    setCash(await cashBalance());
    setTodaySum(await summary(today(), today()));
    const first = new Date();
    first.setDate(1);
    setMonthSum(await summary(iso(first), today()));
    setItems(await journal({ from: iso(new Date(Date.now() - 30 * 86_400_000)), to: today() }));
    setClosed((await closureOf(today())) != null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const money = (c: number) => `${formatMoney(c)} ${cur}`;

  async function onCloseDay() {
    const amount = Number(counted.replace(',', '.'));
    if (Number.isNaN(amount)) return;
    await closeDay(today(), Math.round(amount * 100), null);
    setShowClose(false);
    setCounted('');
    await load();
    Alert.alert('Caisse clôturée', "La clôture du jour a été enregistrée.");
  }

  function onDeleteEntry(t: Transaction) {
    Alert.alert('Supprimer cette écriture ?', `${t.categorie} · ${money(t.montant)}`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteManual(t.id);
            await load();
          } catch (e: any) {
            Alert.alert('Impossible', e?.message ?? String(e));
          }
        },
      },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}>
      <StatGrid>
        <StatCard value={money(cash)} label="Espèces en caisse" />
        <StatCard value={money(todaySum.revenus - todaySum.depenses)} label="Net aujourd'hui" tone={todaySum.revenus >= todaySum.depenses ? 'good' : 'bad'} />
        <StatCard value={money(monthSum.revenus)} label="Recettes du mois" tone="good" />
        <StatCard value={money(monthSum.depenses)} label="Dépenses du mois" tone="bad" />
      </StatGrid>

      <Card>
        <CardTitle>Clôture du jour</CardTitle>
        {closed ? (
          <Text style={styles.closedText}>La caisse d'aujourd'hui est déjà clôturée.</Text>
        ) : showClose ? (
          <View>
            <TextField label="Montant compté en caisse" value={counted} onChangeText={setCounted} keyboardType="decimal-pad" />
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <Button title="Valider" variant="primary" onPress={onCloseDay} style={{ flex: 1 }} />
              <Button title="Annuler" onPress={() => setShowClose(false)} style={{ flex: 1 }} />
            </View>
          </View>
        ) : (
          <Button title="Clôturer la caisse" onPress={() => setShowClose(true)} />
        )}
      </Card>

      <Card>
        <View style={styles.journalHeader}>
          <CardTitle>Journal (30 derniers jours)</CardTitle>
          <Button title="+ Écriture" variant="primary" onPress={() => navigation.navigate('TransactionEdit', { id: undefined })} />
        </View>
        {items.length === 0 ? <Text style={styles.emptyText}>Aucune écriture.</Text> : null}
        {items.map((t, i) => (
          <View key={t.id} style={[styles.row, i === items.length - 1 && { borderBottomWidth: 0 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowCategorie} numberOfLines={1}>
                {t.categorie}
                {t.patientNom ? ` — ${t.patientNom}` : ''}
              </Text>
              <Text style={styles.rowDate}>
                {t.date.slice(0, 16).replace('T', ' ')} · {t.modePaiement}
                {t.automatique ? ' · auto' : ''}
              </Text>
              {t.note ? (
                <Text style={styles.rowNote} numberOfLines={1}>
                  {t.note}
                </Text>
              ) : null}
            </View>
            <Text style={[styles.rowAmount, t.type === 'depense' && styles.rowAmountExpense]}>
              {t.type === 'depense' ? '-' : '+'}
              {money(t.montant)}
            </Text>
            {!t.automatique ? (
              <Text style={styles.deleteBtn} onPress={() => onDeleteEntry(t)}>
                ✕
              </Text>
            ) : null}
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  closedText: { ...type.sm, color: colors.textSecondary },
  journalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  emptyText: { ...type.sm, color: colors.textSecondary },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowCategorie: { ...type.sm, fontWeight: '600', color: colors.textPrimary },
  rowDate: { ...type.xs, color: colors.textTertiary, textTransform: 'none', marginTop: 2 },
  rowNote: { ...type.xs, color: colors.textSecondary, textTransform: 'none', marginTop: 2 },
  rowAmount: { ...type.sm, fontWeight: '700', color: colors.good },
  rowAmountExpense: { color: colors.bad },
  deleteBtn: { color: colors.danger, fontWeight: '700', marginLeft: spacing.sm, padding: spacing.xs },
});
