import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Avatar, Button, EmptyState, TextField } from '../components/ui';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { shadow } from '../theme/shadows';
import { type } from '../theme/typography';
import { fullName, Patient } from '../models/patient';
import { listPatients } from '../services/patientService';
import { PatientsStackParamList } from '../navigation/PatientsStack';

type Props = NativeStackScreenProps<PatientsStackParamList, 'PatientList'>;

export default function PatientListScreen({ navigation }: Props) {
  const [search, setSearch] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPatients(await listPatients(search, includeArchived));
    } finally {
      setLoading(false);
    }
  }, [search, includeArchived]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const goToNew = () => navigation.navigate('PatientDetail', { id: undefined });

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.header}>
        <TextField placeholder="Rechercher un patient…" value={search} onChangeText={setSearch} style={{ marginBottom: 0 }} />
      </View>
      <View style={styles.toolbar}>
        <Pressable onPress={() => setIncludeArchived((v) => !v)} style={styles.archiveToggle} hitSlop={8}>
          <Text style={[styles.archiveToggleText, includeArchived && styles.archiveToggleTextActive]}>
            {includeArchived ? '☑' : '☐'} Afficher les archivés
          </Text>
        </Pressable>
        <Button title="+ Nouveau" variant="primary" onPress={goToNew} />
      </View>
      <FlatList
        data={patients}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListEmptyComponent={
          !loading ? (
            <EmptyState
              icon="🧑‍⚕️"
              title="Aucun patient pour l'instant"
              message={search ? 'Aucun résultat pour cette recherche.' : 'Ajoutez votre premier patient pour commencer.'}
              actionTitle={!search ? '+ Nouveau patient' : undefined}
              onAction={!search ? goToNew : undefined}
            />
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => navigation.navigate('PatientDetail', { id: item.id })}
          >
            <Avatar name={fullName(item)} />
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text style={styles.name} numberOfLines={1}>
                {fullName(item)}
              </Text>
              {item.telephone ? <Text style={styles.sub}>{item.telephone}</Text> : null}
              {item.numeroDossier ? <Text style={styles.sub}>Dossier n° {item.numeroDossier}</Text> : null}
            </View>
            {item.archive ? <Text style={styles.archivedTag}>Archivé</Text> : null}
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { padding: spacing.lg, paddingBottom: spacing.sm },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  archiveToggle: { paddingVertical: spacing.sm },
  archiveToggleText: { ...type.sm, fontWeight: '600', color: colors.textSecondary },
  archiveToggleTextActive: { color: colors.primary },
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    ...shadow.card,
  },
  rowPressed: { backgroundColor: colors.surfaceSunken },
  name: { ...type.base, fontWeight: '600', color: colors.textPrimary },
  sub: { ...type.xs, color: colors.textSecondary, marginTop: 2, textTransform: 'none' },
  archivedTag: { ...type.xs, color: colors.pillWarnText, backgroundColor: colors.pillWarnBg, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, textTransform: 'none' },
});
