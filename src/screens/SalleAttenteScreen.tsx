import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Button, Card, CardTitle, EmptyState, Pill, ScreenContainer, TextField } from '../components/ui';
import PatientPickerModal from '../components/PatientPickerModal';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { type } from '../theme/typography';
import { Patient, fullName } from '../models/patient';
import { QueueEntry, QUEUE_DONE, QUEUE_IN_PROGRESS, QUEUE_WAITING, QUEUE_ABSENT } from '../models/queue';
import { RendezVous } from '../models/rendezVous';
import {
  appointmentsToCheckIn,
  checkIn,
  removeFromQueue,
  setQueueStatus,
  setUrgent,
  todayQueue,
} from '../services/queueService';

const STATUS_PILL: Record<string, { text: string; tone: 'ok' | 'warn' }> = {
  [QUEUE_WAITING]: { text: 'en attente', tone: 'warn' },
  [QUEUE_IN_PROGRESS]: { text: 'en consultation', tone: 'ok' },
  [QUEUE_DONE]: { text: 'terminé', tone: 'ok' },
  [QUEUE_ABSENT]: { text: 'absent', tone: 'warn' },
};

export default function SalleAttenteScreen() {
  const [entries, setEntries] = useState<QueueEntry[]>([]);
  const [toCheckIn, setToCheckIn] = useState<RendezVous[]>([]);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pending, setPending] = useState<{ patient: Patient; rendezVousId: number | null } | null>(null);
  const [motif, setMotif] = useState('');
  const [urgent, setUrgentFlag] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setEntries(await todayQueue());
    setToCheckIn(await appointmentsToCheckIn());
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function startCheckIn(patient: Patient, rendezVousId: number | null) {
    setPending({ patient, rendezVousId });
    setMotif('');
    setUrgentFlag(false);
    setPickerVisible(false);
  }

  async function confirmCheckIn() {
    if (!pending) return;
    try {
      await checkIn(pending.patient.id, motif.trim() || null, urgent, pending.rendezVousId);
      setPending(null);
      await load();
    } catch (e: any) {
      setError(e?.message ?? String(e));
    }
  }

  async function changeStatus(entry: QueueEntry, statut: string) {
    await setQueueStatus(entry.id, statut);
    await load();
  }

  function onRemove(entry: QueueEntry) {
    Alert.alert('Retirer de la salle d\u2019attente ?', entry.patientNom, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Retirer', style: 'destructive', onPress: async () => {
        await removeFromQueue(entry.id);
        await load();
      } },
    ]);
  }

  return (
    <ScreenContainer>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {toCheckIn.length > 0 ? (
        <Card>
          <CardTitle>Rendez-vous à accueillir</CardTitle>
          {toCheckIn.map((r) => (
            <Pressable
              key={r.id}
              style={styles.apptRow}
              onPress={() =>
                startCheckIn(
                  {
                    id: r.patientId,
                    nom: r.patientNom,
                    prenom: null,
                    telephone: r.patientPhone,
                    numeroDossier: null,
                    sexe: null,
                    dateNaissance: null,
                    poids: null,
                    telephone2: null,
                    adresse: null,
                    email: null,
                    profession: null,
                    groupeSanguin: null,
                    assurance: null,
                    personneContact: null,
                    allergies: null,
                    antecedents: null,
                    photoPath: null,
                    notes: null,
                    archive: false,
                    createdAt: '',
                  },
                  r.id,
                )
              }
            >
              <Text style={styles.apptTime}>{r.dateHeure.slice(11, 16)}</Text>
              <Text style={styles.apptName}>{r.patientNom}</Text>
              <Text style={styles.apptCta}>Accueillir ›</Text>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {pending ? (
        <Card>
          <CardTitle>Accueillir {fullName(pending.patient)}</CardTitle>
          <TextField label="Motif de la visite" value={motif} onChangeText={setMotif} />
          <View style={styles.urgentRow}>
            <Text style={styles.urgentLabel}>Urgent</Text>
            <Switch value={urgent} onValueChange={setUrgentFlag} trackColor={{ true: colors.primary }} />
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <Button title="Confirmer" variant="primary" onPress={confirmCheckIn} style={{ flex: 1 }} />
            <Button title="Annuler" onPress={() => setPending(null)} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : (
        <Button title="+ Check-in (patient sans rendez-vous)" variant="primary" onPress={() => setPickerVisible(true)} style={{ marginBottom: spacing.lg }} />
      )}

      <Card>
        <CardTitle>Aujourd'hui ({entries.length})</CardTitle>
        {entries.length === 0 ? (
          <EmptyState icon="🪑" title="Salle d'attente vide" message="Personne n'est encore arrivé aujourd'hui." />
        ) : (
          entries.map((e, i) => {
            const pill = STATUS_PILL[e.statut] ?? { text: e.statut, tone: 'ok' as const };
            return (
              <View key={e.id} style={[styles.entryRow, i === entries.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                    {e.urgent ? <Text>🔴</Text> : null}
                    <Text style={styles.entryName} numberOfLines={1}>
                      {e.patientNom}
                    </Text>
                  </View>
                  {e.motif ? (
                    <Text style={styles.entryMotif} numberOfLines={1}>
                      {e.motif}
                    </Text>
                  ) : null}
                  <Text style={styles.entryTime}>arrivé {e.arrivee.slice(11, 16)}</Text>
                </View>
                <Pill text={pill.text} tone={pill.tone} />
                <View style={{ flexDirection: 'row', marginLeft: spacing.sm, gap: spacing.xs }}>
                  {e.statut === QUEUE_WAITING ? (
                    <Pressable onPress={() => changeStatus(e, QUEUE_IN_PROGRESS)} style={styles.actionBtn}>
                      <Text style={styles.actionBtnText}>Appeler</Text>
                    </Pressable>
                  ) : null}
                  {e.statut === QUEUE_IN_PROGRESS ? (
                    <Pressable onPress={() => changeStatus(e, QUEUE_DONE)} style={styles.actionBtn}>
                      <Text style={styles.actionBtnText}>Terminer</Text>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={() => onRemove(e)} style={styles.removeBtn}>
                    <Text style={styles.removeBtnText}>✕</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </Card>

      <PatientPickerModal visible={pickerVisible} onSelect={(p) => startCheckIn(p, null)} onClose={() => setPickerVisible(false)} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.danger, marginBottom: spacing.md },
  apptRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm },
  apptTime: { ...type.xs, fontWeight: '700', color: colors.primaryDark },
  apptName: { ...type.sm, color: colors.textPrimary, flex: 1 },
  apptCta: { ...type.xs, color: colors.primary, fontWeight: '600', textTransform: 'none' },
  urgentRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  urgentLabel: { ...type.sm, color: colors.textPrimary, fontWeight: '600' },
  entryRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  entryName: { ...type.sm, fontWeight: '700', color: colors.textPrimary },
  entryMotif: { ...type.xs, color: colors.textSecondary, textTransform: 'none', marginTop: 2 },
  entryTime: { ...type.xs, color: colors.textTertiary, textTransform: 'none', marginTop: 2 },
  actionBtn: { backgroundColor: colors.primaryTint, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  actionBtnText: { ...type.xs, color: colors.primaryDark, fontWeight: '700', textTransform: 'none' },
  removeBtn: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  removeBtnText: { color: colors.danger, fontWeight: '700' },
});
