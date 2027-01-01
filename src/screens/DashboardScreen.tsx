import React, { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, CardTitle, Pill, ScreenContainer, StatCard, StatGrid } from '../components/ui';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { type } from '../theme/typography';
import { formatMoney } from '../lib/money';
import { currency } from '../services/settingsService';
import {
  AgendaAppointment,
  appointmentsBetween,
  consultationsToday,
  FollowUp,
  followUpsInRange,
  lateLaboCount,
  monthSummary,
  openLaboCount,
  patientCount,
  pendingSoinsCount,
  pendingSoinsTotal,
  todaySummary,
  totalDebt,
  upcomingFollowUps,
  waitingCount,
} from '../services/dashboardService';

const DAY_LABELS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];

function isoAdd(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function frLabel(iso: string): string {
  const d = new Date(iso + 'T00:00:00');
  return `${DAY_LABELS[d.getDay()]} ${d.getDate()}`;
}

export default function DashboardScreen() {
  const [loading, setLoading] = useState(true);
  const [cur, setCur] = useState('DZD');
  const [patients, setPatients] = useState(0);
  const [consultToday, setConsultToday] = useState(0);
  const [waiting, setWaiting] = useState(0);
  const [revToday, setRevToday] = useState(0);
  const [month, setMonth] = useState({ revenus: 0, depenses: 0, net: 0 });
  const [debt, setDebt] = useState(0);
  const [soinsCount, setSoinsCount] = useState(0);
  const [soinsTotal, setSoinsTotal] = useState(0);
  const [laboOpen, setLaboOpen] = useState(0);
  const [laboLate, setLaboLate] = useState(0);
  const [week, setWeek] = useState<{ iso: string; appts: AgendaAppointment[]; followUps: FollowUp[] }[]>([]);
  const [reminders, setReminders] = useState<FollowUp[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const from = isoAdd(0);
      const to = isoAdd(6);
      const [c, p, ct, w, day, m, d, sc, st, lo, ll, appts, fups, rem] = await Promise.all([
        currency(),
        patientCount(),
        consultationsToday(),
        waitingCount(),
        todaySummary(),
        monthSummary(),
        totalDebt(),
        pendingSoinsCount(),
        pendingSoinsTotal(),
        openLaboCount(),
        lateLaboCount(),
        appointmentsBetween(from, to),
        followUpsInRange(from, to),
        upcomingFollowUps(),
      ]);
      setCur(c);
      setPatients(p);
      setConsultToday(ct);
      setWaiting(w);
      setRevToday(day.revenus);
      setMonth(m);
      setDebt(d);
      setSoinsCount(sc);
      setSoinsTotal(st);
      setLaboOpen(lo);
      setLaboLate(ll);
      setReminders(rem);

      const days = Array.from({ length: 7 }, (_, i) => isoAdd(i));
      setWeek(
        days.map((iso) => ({
          iso,
          appts: appts.filter((a) => a.dateHeure.slice(0, 10) === iso),
          followUps: fups.filter((f) => f.due === iso),
        })),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const money = (c: number) => `${formatMoney(c)} ${cur}`;

  return (
    <ScreenContainer>
      {loading ? <ActivityIndicator style={{ marginVertical: spacing.lg }} color={colors.primary} /> : null}

        <StatGrid>
          <StatCard value={String(patients)} label="Patients" />
          <StatCard value={String(consultToday)} label="Consultations aujourd'hui" />
          <StatCard value={String(waiting)} label="En salle d'attente" />
          <StatCard value={money(revToday)} label="Recettes aujourd'hui" />
        </StatGrid>
        <StatGrid>
          <StatCard value={money(month.revenus)} label="Recettes du mois" tone="good" />
          <StatCard value={money(month.depenses)} label="Dépenses du mois" tone="bad" />
          <StatCard value={money(month.net)} label="Bénéfice net du mois" tone={month.net >= 0 ? 'good' : 'bad'} />
          <StatCard value={money(debt)} label="Dettes des patients" tone={debt > 0 ? 'bad' : 'good'} />
        </StatGrid>
        <StatGrid>
          <StatCard value={String(soinsCount)} label="Soins à réaliser (tous patients)" />
          <StatCard value={money(soinsTotal)} label="Valeur des soins à réaliser" />
          <StatCard value={String(laboOpen)} label="Travaux au laboratoire" />
          <StatCard value={String(laboLate)} label="Travaux en retard" tone={laboLate > 0 ? 'bad' : 'good'} />
        </StatGrid>

        <Card>
          <CardTitle>Agenda — 7 prochains jours</CardTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {week.map((d) => {
              const isToday = d.iso === isoAdd(0);
              const empty = d.appts.length === 0 && d.followUps.length === 0;
              return (
                <View key={d.iso} style={[styles.dayCard, isToday && styles.dayCardToday]}>
                  <Text style={[styles.dayLabel, isToday && styles.dayLabelToday]}>{frLabel(d.iso)}</Text>
                  {d.appts.map((a) => (
                    <View key={a.id} style={styles.agendaItem}>
                      <Text style={styles.agendaItemText} numberOfLines={1}>
                        {a.dateHeure.slice(11, 16)} {a.patientNom}
                      </Text>
                      {a.motif ? (
                        <Text style={styles.agendaItemMuted} numberOfLines={1}>
                          {a.motif}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                  {d.followUps.map((f) => (
                    <View key={f.consultationId} style={styles.agendaDashed}>
                      <Text style={styles.agendaItemMuted} numberOfLines={2}>
                        {f.label} : {f.patientNom}
                      </Text>
                    </View>
                  ))}
                  {empty ? <Text style={styles.agendaQuiet}>Journée calme</Text> : null}
                </View>
              );
            })}
          </ScrollView>
        </Card>

        <Card>
          <CardTitle>Suivis à traiter ({reminders.length})</CardTitle>
          {reminders.length === 0 ? (
            <Text style={styles.quietText}>Aucun suivi à signaler.</Text>
          ) : (
            reminders.slice(0, 10).map((r, i) => (
              <View key={r.consultationId} style={[styles.reminderRow, i === Math.min(reminders.length, 10) - 1 && { borderBottomWidth: 0 }]}>
                <Pill text={r.overdue ? 'en retard' : 'à venir'} tone={r.overdue ? 'warn' : 'ok'} />
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <Text style={styles.reminderName} numberOfLines={1}>
                    {r.patientNom}
                  </Text>
                  <Text style={styles.reminderWhat} numberOfLines={1}>
                    {r.label} · {r.due}
                  </Text>
                </View>
              </View>
            ))
          )}
          {reminders.length > 10 ? (
            <Text style={styles.quietText}>… et {reminders.length - 10} autre(s).</Text>
          ) : null}
        </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  dayCard: {
    width: 108,
    minHeight: 120,
    backgroundColor: colors.surfaceSunken,
    borderRadius: 10,
    padding: spacing.sm,
    marginRight: spacing.sm,
  },
  dayCardToday: { backgroundColor: colors.primaryTint, borderWidth: 1.5, borderColor: colors.primary },
  dayLabel: { ...type.xs, color: colors.textSecondary, marginBottom: spacing.xs, textTransform: 'uppercase' },
  dayLabelToday: { color: colors.primaryDark },
  agendaItem: { marginBottom: spacing.xs },
  agendaItemText: { fontSize: 11, fontWeight: '700', color: colors.textPrimary },
  agendaItemMuted: { fontSize: 11, color: colors.textSecondary },
  agendaDashed: { borderLeftWidth: 2, borderLeftColor: colors.borderStrong, paddingLeft: 4, marginBottom: spacing.xs },
  agendaQuiet: { ...type.xs, color: colors.textTertiary, textTransform: 'none' },
  quietText: { ...type.sm, color: colors.textSecondary },
  reminderRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  reminderName: { ...type.sm, fontWeight: '600', color: colors.textPrimary },
  reminderWhat: { ...type.xs, color: colors.textSecondary, textTransform: 'none', marginTop: 2 },
});
