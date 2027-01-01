import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Button, EmptyState, Pill } from '../components/ui';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { shadow } from '../theme/shadows';
import { type } from '../theme/typography';
import { isLate, Labo, STATUTS_LABO } from '../models/labo';
import { listLabo } from '../services/laboService';
import { LaboratoireStackParamList } from '../navigation/LaboratoireStack';

type Props = NativeStackScreenProps<LaboratoireStackParamList, 'LaboratoireList'>;

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function LaboratoireListScreen({ navigation }: Props) {
  const [statut, setStatut] = useState<string | null>(null);
  const [items, setItems] = useState<Labo[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await listLabo(statut, null));
    } finally {
      setLoading(false);
    }
  }, [statut]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const goToNew = () => navigation.navigate('LaboratoireEdit', { id: undefined });
  const t = todayIso();

  return (
    <View style={styles.container}>
      <View style={styles.filters}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[null, ...STATUTS_LABO]}
          keyExtractor={(s) => s ?? 'tous'}
          ItemSeparatorComponent={() => <View style={{ width: spacing.sm }} />}
          renderItem={({ item }) => {
            const active = statut === item;
            return (
              <Pressable onPress={() => setStatut(item)} style={[styles.filterChip, active && styles.filterChipActive]}>
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{item ?? 'Tous'}</Text>
              </Pressable>
            );
          }}
        />
      </View>
      <FlatList
        data={items}
        keyExtractor={(l) => String(l.id)}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListEmptyComponent={!loading ? <EmptyState icon="🦷" title="Aucune commande" actionTitle="+ Nouvelle commande" onAction={goToNew} /> : undefined}
        renderItem={({ item }) => {
          const late = isLate(item, t);
          return (
            <Pressable style={styles.row} onPress={() => navigation.navigate('LaboratoireEdit', { id: item.id })}>
              <View style={{ flex: 1 }}>
                <Text style={styles.nameText} numberOfLines={1}>
                  {item.patientNom}
                </Text>
                <Text style={styles.travailText} numberOfLines={1}>
                  {item.travail}
                  {item.dent ? ` — dent ${item.dent}` : ''}
                </Text>
                {item.datePrevue ? <Text style={styles.dateText}>prévu le {item.datePrevue}</Text> : null}
              </View>
              <Pill text={late ? 'en retard' : item.statut} tone={late ? 'warn' : item.statut === 'posé' ? 'ok' : 'warn'} />
            </Pressable>
          );
        }}
      />
      <View style={styles.footer}>
        <Button title="+ Nouvelle commande" variant="primary" onPress={goToNew} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  filters: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, marginBottom: spacing.sm },
  filterChip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  filterChipText: { ...type.sm, fontWeight: '600', color: colors.textPrimary, textTransform: 'none' },
  filterChipTextActive: { color: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, ...shadow.card },
  nameText: { ...type.base, fontWeight: '600', color: colors.textPrimary },
  travailText: { ...type.sm, color: colors.textSecondary, textTransform: 'none', marginTop: 2 },
  dateText: { ...type.xs, color: colors.textTertiary, textTransform: 'none', marginTop: 2 },
  footer: { padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
});
