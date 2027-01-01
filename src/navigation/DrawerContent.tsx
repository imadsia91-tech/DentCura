import { DrawerContentComponentProps, DrawerContentScrollView } from '@react-navigation/drawer';
import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { type } from '../theme/typography';
import { useAuth } from './AuthContext';

const SECTIONS: { route: string; label: string; icon: string }[] = [
  { route: 'Dashboard', label: 'Tableau de bord', icon: '📊' },
  { route: 'SalleAttente', label: 'Salle d\u2019attente', icon: '🪑' },
  { route: 'RendezVous', label: 'Rendez-vous', icon: '🗓️' },
  { route: 'Patients', label: 'Patients', icon: '🧑‍⚕️' },
  { route: 'Laboratoire', label: 'Laboratoire', icon: '🦷' },
  { route: 'Factures', label: 'Factures et dettes', icon: '🧾' },
  { route: 'Tresorerie', label: 'Trésorerie', icon: '💰' },
  { route: 'Rappels', label: 'Rappels patients', icon: '💬' },
  { route: 'Parametres', label: 'Paramètres', icon: '⚙️' },
  { route: 'Guide', label: 'Guide', icon: '📘' },
];

export default function DrawerContent(props: DrawerContentComponentProps) {
  const { user, logout } = useAuth();
  const activeRoute = props.state.routeNames[props.state.index];

  function confirmLogout() {
    Alert.alert('Se déconnecter ?', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: logout },
    ]);
  }

  return (
    <View style={styles.container}>
      <DrawerContentScrollView {...props} contentContainerStyle={{ paddingTop: 0 }}>
        <View style={styles.brand}>
          <Text style={styles.brandIcon}>🦷</Text>
          <Text style={styles.brandTitle}>DentCura</Text>
        </View>
        {SECTIONS.map((s) => {
          const active = activeRoute === s.route;
          return (
            <Pressable
              key={s.route}
              onPress={() => props.navigation.navigate(s.route)}
              style={[styles.item, active && styles.itemActive]}
            >
              <Text style={styles.itemIcon}>{s.icon}</Text>
              <Text style={[styles.itemLabel, active && styles.itemLabelActive]}>{s.label}</Text>
            </Pressable>
          );
        })}
      </DrawerContentScrollView>
      <View style={styles.footer}>
        <Text style={styles.footerUser} numberOfLines={1}>
          {user}
        </Text>
        <Pressable onPress={confirmLogout}>
          <Text style={styles.footerLogout}>Déconnexion</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.sideMenu },
  brand: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.xl, gap: spacing.sm },
  brandIcon: { fontSize: 26 },
  brandTitle: { ...type.lg, color: '#fff', fontWeight: '700' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginHorizontal: spacing.sm,
    borderRadius: 8,
    gap: spacing.md,
  },
  itemActive: { backgroundColor: colors.primary },
  itemIcon: { fontSize: 18, width: 22, textAlign: 'center' },
  itemLabel: { ...type.sm, color: colors.onDarkMuted, fontWeight: '600' },
  itemLabelActive: { color: '#fff' },
  comingSoon: { marginTop: spacing.xl, paddingHorizontal: spacing.lg },
  comingSoonTitle: { ...type.xs, color: 'rgba(255,255,255,0.4)', marginBottom: spacing.sm },
  comingSoonItem: { ...type.sm, color: 'rgba(255,255,255,0.35)', textTransform: 'none', paddingVertical: 6 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  footerUser: { ...type.sm, color: colors.onDark, fontWeight: '600', flexShrink: 1 },
  footerLogout: { ...type.xs, color: '#fca5a5', textTransform: 'none', fontWeight: '600' },
});
