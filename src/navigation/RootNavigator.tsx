import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import React from 'react';
import { colors } from '../theme/colors';
import LoginScreen from '../screens/LoginScreen';
import SetCredentialsScreen from '../screens/SetCredentialsScreen';
import AppDrawer from './AppDrawer';
import { useAuth } from './AuthContext';

export type RootStackParamList = {
  Login: undefined;
  SetCredentials: undefined;
  App: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const screenOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.sideMenu },
  headerTintColor: '#ffffff',
  headerTitleStyle: { fontWeight: '700' },
  contentStyle: { backgroundColor: colors.background },
};

export default function RootNavigator() {
  const { user, mustSetCredentials } = useAuth();

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={screenOptions}>
        {!user ? (
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        ) : mustSetCredentials ? (
          <Stack.Screen name="SetCredentials" component={SetCredentialsScreen} options={{ title: 'DentCura' }} />
        ) : (
          <Stack.Screen name="App" component={AppDrawer} options={{ headerShown: false }} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
