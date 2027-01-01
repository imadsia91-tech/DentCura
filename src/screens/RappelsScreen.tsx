import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, EmptyState, Pill, ScreenContainer } from '../components/ui';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { type } from '../theme/typography';
import { getSetting } from '../services/settingsService';
import { markSent, Outgoing, openWhatsApp, outgoing, unmarkSent } from '../services/messageService';

export default function RappelsScreen() {
  const [items, setItems] = useState<Outgoing[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const days = Number(await getSetting('rappel_suivi_jours', '7')) || 7;
      setItems(await outgoing(days));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function onSend(item: Outgoing) {
    if (!item.phone) {
      Alert.alert('Pas de numéro', "Ce patient n'a pas de téléphone enregistré.");
      return;
    }
    const opened = await openWhatsApp(item.phone, item.message);
    if (!opened) {
      Alert.alert('Impossible d\u2019ouvrir WhatsApp', 'Vérifiez que WhatsApp est installé sur ce téléphone.');
      return;
    }
    await markSent(item.key, 'whatsapp');
    await load();
  }

  async function onUndo(item: Outgoing) {
    await unmarkSent(item.key);
    await load();
  }

  return (
    <ScreenContainer scroll={false}>
      {loading ? null : items.length === 0 ? (
        <EmptyState icon="💬" title="Rien à rappeler" message="Aucun suivi ni rendez-vous à venir pour le moment." />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxxl }}>
          {items.map((item) => (
            <View key={item.key} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.name}>{item.patientNom}</Text>
                <Pill text={item.kind === 'rdv' ? 'rendez-vous' : 'suivi'} tone={item.kind === 'rdv' ? 'ok' : 'warn'} />
              </View>
              <Text style={styles.dateLine}>
                {item.due}
                {item.time ? ` à ${item.time}` : ''}
              </Text>
              <Text style={styles.message}>{item.message}</Text>
              {!item.phone ? <Text style={styles.noPhone}>Pas de numéro de téléphone enregistré.</Text> : null}
              {item.sent ? (
                <View style={styles.sentRow}>
                  <Pill text="envoyé" tone="ok" />
                  <Button title="Annuler" variant="link" onPress={() => onUndo(item)} />
                </View>
              ) : (
                <Button title="Envoyer sur WhatsApp" variant="primary" onPress={() => onSend(item)} disabled={!item.phone} style={{ marginTop: spacing.sm }} />
              )}
            </View>
          ))}
        </ScrollView>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs },
  name: { ...type.base, fontWeight: '700', color: colors.textPrimary },
  dateLine: { ...type.xs, color: colors.textTertiary, textTransform: 'none', marginBottom: spacing.sm },
  message: { ...type.sm, color: colors.textSecondary, textTransform: 'none', lineHeight: 20 },
  noPhone: { ...type.xs, color: colors.danger, textTransform: 'none', marginTop: spacing.sm },
  sentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
});
