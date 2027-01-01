import { DrawerToggleButton } from '@react-navigation/drawer';
import { createNativeStackNavigator, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import React from 'react';
import { colors } from '../theme/colors';
import TresorerieListScreen from '../screens/TresorerieListScreen';
import TransactionEditScreen from '../screens/TransactionEditScreen';

export type TresorerieStackParamList = {
  TresorerieList: undefined;
  TransactionEdit: { id: number | undefined };
};

const Stack = createNativeStackNavigator<TresorerieStackParamList>();

const screenOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.sideMenu },
  headerTintColor: '#ffffff',
  headerTitleStyle: { fontWeight: '700' },
  contentStyle: { backgroundColor: colors.background },
};

export default function TresorerieStack() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="TresorerieList"
        component={TresorerieListScreen}
        options={{ title: 'Trésorerie', headerLeft: () => <DrawerToggleButton tintColor="#ffffff" /> }}
      />
      <Stack.Screen name="TransactionEdit" component={TransactionEditScreen} options={{ title: 'Nouvelle écriture' }} />
    </Stack.Navigator>
  );
}
