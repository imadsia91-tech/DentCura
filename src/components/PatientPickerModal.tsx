import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, Text, View } from 'react-native';
import { Avatar, Button, TextField } from './ui';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { type } from '../theme/typography';
import { fullName, Patient } from '../models/patient';
import { listPatients } from '../services/patientService';

export default function PatientPickerModal({
  visible,
  onSelect,
  onClose,
}: {
  visible: boolean;
  onSelect: (p: Patient) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [patients, setPatients] = useState<Patient[]>([]);

  const load = useCallback(async () => {
    setPatients(await listPatients(search, false));
  }, [search]);

  useEffect(() => {
    if (visible) load();
  }, [visible, load]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: 48 }}>
        <View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.md }}>
          <Text style={{ ...type.lg, color: colors.title, marginBottom: spacing.md }}>Choisir un patient</Text>
          <TextField placeholder="Rechercher un patient…" value={search} onChangeText={setSearch} autoFocus style={{ marginBottom: 0 }} />
        </View>
        <FlatList
          data={patients}
          keyExtractor={(p) => String(p.id)}
          contentContainerStyle={{ padding: spacing.lg, paddingTop: 0 }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          ListEmptyComponent={<Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 40 }}>Aucun patient.</Text>}
          renderItem={({ item }) => (
            <Pressable
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: colors.surface,
                borderRadius: 10,
                padding: spacing.md,
              }}
              onPress={() => onSelect(item)}
            >
              <Avatar name={fullName(item)} size={36} />
              <View style={{ marginLeft: spacing.sm }}>
                <Text style={{ ...type.sm, fontWeight: '600', color: colors.textPrimary }}>{fullName(item)}</Text>
                {item.telephone ? <Text style={{ ...type.xs, color: colors.textSecondary, textTransform: 'none' }}>{item.telephone}</Text> : null}
              </View>
            </Pressable>
          )}
        />
        <View style={{ padding: spacing.lg }}>
          <Button title="Annuler" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
