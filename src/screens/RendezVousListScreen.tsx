import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Button, EmptyState, Pill, TextField } from '../components/ui';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { shadow } from '../theme/shadows';
import { type } from '../theme/typography';
import { effectiveStatus, RDV_STATUTS, RendezVous } from '../models/rendezVous';
import { search as searchRdv } from '../services/rendezVousService';
import { RendezVousStackParamList } from '../navigation/RendezVousStack';

type Props = NativeStackScreenProps<RendezVousStackParamList, 'RendezVousList'>;

const STATUS_TONE: Record<string, 'ok' | 'warn'> = { planifié: 'ok', terminé: 'ok', manqué: 'warn', annulé: 'warn' };

export default function RendezVousListScreen({ navigation }: Props) {
  const [text, setText] = useState('');
  const [statut, setStatut] = useState<string | null>(null);
  const [items, setItems] = useState<RendezVous[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await searchRdv(text, statut));
    } finally {
      setLoading(false);
    }
  }, [text, statut]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const goToNew = () => navigation.navigate('RendezVousEdit', { id: undefined });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TextField placeholder="Rechercher…" value={text} onChangeText={setText} style={{ marginBottom: 0 }} />
      </View>
      <View style={styles.filters}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[null, ...RDV_STATUTS]}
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
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListEmptyComponent={!loading ? <EmptyState icon="🗓️" title="Aucun rendez-vous" actionTitle="+ Nouveau" onAction={goToNew} /> : undefined}
        renderItem={({ item }) => {
          const st = effectiveStatus(item);
          return (
            <Pressable style={styles.row} onPress={() => navigation.navigate('RendezVousEdit', { id: item.id })}>
              <View style={{ flex: 1 }}>
                <Text style={styles.dateText}>{item.dateHeure.slice(0, 16).replace('T', ' ')}</Text>
                <Text style={styles.nameText} numberOfLines={1}>
                  {item.patientNom}
                </Text>
                {item.motif ? (
                  <Text style={styles.motifText} numberOfLines={1}>
                    {item.motif}
                  </Text>
                ) : null}
              </View>
              <Pill text={st} tone={STATUS_TONE[st] ?? 'ok'} />
            </Pressable>
          );
        }}
      />
      <View style={styles.footer}>
        <Button title="+ Nouveau rendez-vous" variant="primary" onPress={goToNew} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { padding: spacing.lg, paddingBottom: spacing.sm },
  filters: { paddingHorizontal: spacing.lg, marginBottom: spacing.sm },
  filterChip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primaryDark },
  filterChipText: { ...type.sm, fontWeight: '600', color: colors.textPrimary, textTransform: 'none' },
  filterChipTextActive: { color: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, ...shadow.card },
  dateText: { ...type.xs, color: colors.textTertiary, textTransform: 'none' },
  nameText: { ...type.base, fontWeight: '600', color: colors.textPrimary, marginTop: 2 },
  motifText: { ...type.sm, color: colors.textSecondary, textTransform: 'none', marginTop: 2 },
  footer: { padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surface },
});
