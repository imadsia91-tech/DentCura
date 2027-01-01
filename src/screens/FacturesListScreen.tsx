import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { EmptyState, Pill, TextField } from '../components/ui';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { shadow } from '../theme/shadows';
import { type } from '../theme/typography';
import { Facture, reste, statut as statutOf } from '../models/facture';
import { formatMoney } from '../lib/money';
import { currency } from '../services/settingsService';
import { DebtRow, debts, listFactures } from '../services/factureService';
import { FacturesStackParamList } from '../navigation/FacturesStack';

type Props = NativeStackScreenProps<FacturesStackParamList, 'FacturesList'>;

const STATUS_TONE: Record<string, 'ok' | 'warn'> = { payée: 'ok', partielle: 'warn', impayée: 'warn' };

export default function FacturesListScreen({ navigation }: Props) {
  const [tab, setTab] = useState<'factures' | 'dettes'>('factures');
  const [search, setSearch] = useState('');
  const [bills, setBills] = useState<Omit<Facture, 'lignes' | 'paiements'>[]>([]);
  const [debtList, setDebtList] = useState<DebtRow[]>([]);
  const [cur, setCur] = useState('DZD');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCur(await currency());
      if (tab === 'factures') setBills(await listFactures({ search }));
      else setDebtList(await debts());
    } finally {
      setLoading(false);
    }
  }, [tab, search]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const money = (c: number) => `${formatMoney(c)} ${cur}`;

  return (
    <View style={styles.container}>
      <View style={styles.tabs}>
        <Pressable onPress={() => setTab('factures')} style={[styles.tab, tab === 'factures' && styles.tabActive]}>
          <Text style={[styles.tabText, tab === 'factures' && styles.tabTextActive]}>Factures</Text>
        </Pressable>
        <Pressable onPress={() => setTab('dettes')} style={[styles.tab, tab === 'dettes' && styles.tabActive]}>
          <Text style={[styles.tabText, tab === 'dettes' && styles.tabTextActive]}>Dettes</Text>
        </Pressable>
      </View>

      {tab === 'factures' ? (
        <View style={styles.header}>
          <TextField placeholder="Rechercher un numéro ou un patient…" value={search} onChangeText={setSearch} style={{ marginBottom: 0 }} />
        </View>
      ) : null}

      {tab === 'factures' ? (
        <FlatList
          data={bills}
          keyExtractor={(f) => String(f.id)}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          ListEmptyComponent={!loading ? <EmptyState icon="🧾" title="Aucune facture" /> : undefined}
          renderItem={({ item }) => {
            const st = statutOf(item);
            return (
              <Pressable style={styles.row} onPress={() => navigation.navigate('FactureDetail', { id: item.id })}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.numero}>{item.numero}</Text>
                  <Text style={styles.patientName} numberOfLines={1}>
                    {item.patientNom}
                  </Text>
                  <Text style={styles.dateText}>{item.date.slice(0, 10)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.amount}>{money(item.montantTotal)}</Text>
                  <Pill text={st} tone={STATUS_TONE[st] ?? 'ok'} />
                </View>
              </Pressable>
            );
          }}
        />
      ) : (
        <FlatList
          data={debtList}
          keyExtractor={(d) => String(d.patientId)}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          ListEmptyComponent={!loading ? <EmptyState icon="✅" title="Aucune dette" message="Tous les patients sont à jour." /> : undefined}
          renderItem={({ item }) => (
            <Pressable style={styles.row} onPress={() => navigation.navigate('PatientDebt', { patientId: item.patientId, patientNom: item.patientNom })}>
              <View style={{ flex: 1 }}>
                <Text style={styles.patientName}>{item.patientNom}</Text>
                <Text style={styles.dateText}>
                  {item.count} facture{item.count > 1 ? 's' : ''} impayée{item.count > 1 ? 's' : ''} depuis le {item.oldest.slice(0, 10)}
                </Text>
              </View>
              <Text style={styles.debtAmount}>{money(item.due)}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  tabs: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.sm },
  tab: { flex: 1, borderRadius: radius.sm, paddingVertical: spacing.sm, alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  tabText: { ...type.sm, fontWeight: '700', color: colors.textPrimary },
  tabTextActive: { color: '#fff' },
  header: { padding: spacing.lg, paddingBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, ...shadow.card },
  numero: { ...type.xs, color: colors.textTertiary, textTransform: 'none' },
  patientName: { ...type.base, fontWeight: '600', color: colors.textPrimary, marginTop: 2 },
  dateText: { ...type.xs, color: colors.textSecondary, textTransform: 'none', marginTop: 2 },
  amount: { ...type.sm, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.xs },
  debtAmount: { ...type.base, fontWeight: '700', color: colors.bad },
});
