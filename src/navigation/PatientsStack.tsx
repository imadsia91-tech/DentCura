import { DrawerToggleButton } from '@react-navigation/drawer';
import { createNativeStackNavigator, NativeStackNavigationOptions } from '@react-navigation/native-stack';
import React from 'react';
import { colors } from '../theme/colors';
import PatientListScreen from '../screens/PatientListScreen';
import PatientDetailScreen from '../screens/PatientDetailScreen';
import ConsultationEditScreen from '../screens/ConsultationEditScreen';

export type PatientsStackParamList = {
  PatientList: undefined;
  PatientDetail: { id: number | undefined };
  ConsultationEdit: { id: number | undefined; patientId: number };
};

const Stack = createNativeStackNavigator<PatientsStackParamList>();

const screenOptions: NativeStackNavigationOptions = {
  headerStyle: { backgroundColor: colors.sideMenu },
  headerTintColor: '#ffffff',
  headerTitleStyle: { fontWeight: '700' },
  contentStyle: { backgroundColor: colors.background },
};

export default function PatientsStack() {
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="PatientList"
        component={PatientListScreen}
        options={{ title: 'Patients', headerLeft: () => <DrawerToggleButton tintColor="#ffffff" /> }}
      />
      <Stack.Screen
        name="PatientDetail"
        component={PatientDetailScreen}
        options={({ route }) => ({ title: route.params?.id ? 'Patient' : 'Nouveau patient' })}
      />
      <Stack.Screen
        name="ConsultationEdit"
        component={ConsultationEditScreen}
        options={({ route }) => ({ title: route.params?.id ? 'Consultation' : 'Nouvelle consultation' })}
      />
    </Stack.Navigator>
  );
}
