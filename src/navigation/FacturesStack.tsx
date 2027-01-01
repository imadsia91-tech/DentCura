import { DrawerToggleButton } from '@react-navigation/drawer';
import { createNativeStackNavigator, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import React from 'react';
import { colors } from '../theme/colors';
import FacturesListScreen from '../screens/FacturesListScreen';
import FactureDetailScreen from '../screens/FactureDetailScreen';
import PatientDebtScreen from '../screens/PatientDebtScreen';

export type FacturesStackParamList = {
  FacturesList: undefined;
  FactureDetail: { id: number };
  PatientDebt: { patientId: number; patientNom: string };
};

const Stack = createNativeStackNavigator<FacturesStackParamList>();

const screenOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.sideMenu },
  headerTintColor: '#ffffff',
  headerTitleStyle: { fontWeight: '700' },
  contentStyle: { backgroundColor: colors.background },
};

export default function FacturesStack() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="FacturesList"
        component={FacturesListScreen}
        options={{ title: 'Factures et dettes', headerLeft: () => <DrawerToggleButton tintColor="#ffffff" /> }}
      />
      <Stack.Screen name="FactureDetail" component={FactureDetailScreen} options={{ title: 'Facture' }} />
      <Stack.Screen name="PatientDebt" component={PatientDebtScreen} options={({ route }) => ({ title: route.params.patientNom })} />
    </Stack.Navigator>
  );
}
