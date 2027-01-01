import { DrawerToggleButton } from '@react-navigation/drawer';
import { createNativeStackNavigator, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import React from 'react';
import { colors } from '../theme/colors';
import RendezVousListScreen from '../screens/RendezVousListScreen';
import RendezVousEditScreen from '../screens/RendezVousEditScreen';

export type RendezVousStackParamList = {
  RendezVousList: undefined;
  RendezVousEdit: { id: number | undefined };
};

const Stack = createNativeStackNavigator<RendezVousStackParamList>();

const screenOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.sideMenu },
  headerTintColor: '#ffffff',
  headerTitleStyle: { fontWeight: '700' },
  contentStyle: { backgroundColor: colors.background },
};

export default function RendezVousStack() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="RendezVousList"
        component={RendezVousListScreen}
        options={{ title: 'Rendez-vous', headerLeft: () => <DrawerToggleButton tintColor="#ffffff" /> }}
      />
      <Stack.Screen
        name="RendezVousEdit"
        component={RendezVousEditScreen}
        options={({ route }) => ({ title: route.params?.id ? 'Rendez-vous' : 'Nouveau rendez-vous' })}
      />
    </Stack.Navigator>
  );
}
