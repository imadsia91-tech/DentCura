import { createDrawerNavigator } from '@react-navigation/drawer';
import React from 'react';
import { colors } from '../theme/colors';
import DashboardScreen from '../screens/DashboardScreen';
import SalleAttenteScreen from '../screens/SalleAttenteScreen';
import RappelsScreen from '../screens/RappelsScreen';
import ParametresScreen from '../screens/ParametresScreen';
import GuideScreen from '../screens/GuideScreen';
import PatientsStack from './PatientsStack';
import RendezVousStack from './RendezVousStack';
import LaboratoireStack from './LaboratoireStack';
import FacturesStack from './FacturesStack';
import TresorerieStack from './TresorerieStack';
import DrawerContent from './DrawerContent';

export type DrawerParamList = {
  Dashboard: undefined;
  Patients: undefined;
  SalleAttente: undefined;
  RendezVous: undefined;
  Laboratoire: undefined;
  Factures: undefined;
  Tresorerie: undefined;
  Rappels: undefined;
  Parametres: undefined;
  Guide: undefined;
};

const Drawer = createDrawerNavigator<DrawerParamList>();

export default function AppDrawer() {
  return (
    <Drawer.Navigator
      drawerContent={(props) => <DrawerContent {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: colors.sideMenu },
        headerTintColor: '#ffffff',
        headerTitleStyle: { fontWeight: '700' },
        drawerActiveBackgroundColor: colors.primary,
        drawerActiveTintColor: '#ffffff',
        drawerInactiveTintColor: colors.onDarkMuted,
      }}
    >
      <Drawer.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Tableau de bord' }} />
      <Drawer.Screen name="SalleAttente" component={SalleAttenteScreen} options={{ title: 'Salle d\u2019attente' }} />
      <Drawer.Screen name="RendezVous" component={RendezVousStack} options={{ headerShown: false }} />
      <Drawer.Screen name="Patients" component={PatientsStack} options={{ headerShown: false }} />
      <Drawer.Screen name="Laboratoire" component={LaboratoireStack} options={{ headerShown: false }} />
      <Drawer.Screen name="Factures" component={FacturesStack} options={{ headerShown: false }} />
      <Drawer.Screen name="Tresorerie" component={TresorerieStack} options={{ headerShown: false }} />
      <Drawer.Screen name="Rappels" component={RappelsScreen} options={{ title: 'Rappels patients' }} />
      <Drawer.Screen name="Parametres" component={ParametresScreen} options={{ title: 'Paramètres' }} />
      <Drawer.Screen name="Guide" component={GuideScreen} options={{ title: 'Guide' }} />
    </Drawer.Navigator>
  );
}
