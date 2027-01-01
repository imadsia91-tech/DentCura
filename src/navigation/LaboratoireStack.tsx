import { DrawerToggleButton } from '@react-navigation/drawer';
import { createNativeStackNavigator, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import React from 'react';
import { colors } from '../theme/colors';
import LaboratoireListScreen from '../screens/LaboratoireListScreen';
import LaboratoireEditScreen from '../screens/LaboratoireEditScreen';

export type LaboratoireStackParamList = {
  LaboratoireList: undefined;
  LaboratoireEdit: { id: number | undefined };
};

const Stack = createNativeStackNavigator<LaboratoireStackParamList>();

const screenOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.sideMenu },
  headerTintColor: '#ffffff',
  headerTitleStyle: { fontWeight: '700' },
  contentStyle: { backgroundColor: colors.background },
};

export default function LaboratoireStack() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="LaboratoireList"
        component={LaboratoireListScreen}
        options={{ title: 'Laboratoire', headerLeft: () => <DrawerToggleButton tintColor="#ffffff" /> }}
      />
      <Stack.Screen
        name="LaboratoireEdit"
        component={LaboratoireEditScreen}
        options={({ route }) => ({ title: route.params?.id ? 'Commande' : 'Nouvelle commande' })}
      />
    </Stack.Navigator>
  );
}
