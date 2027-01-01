import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { initDatabase } from './src/db/client';
import { AuthProvider } from './src/navigation/AuthContext';
import RootNavigator from './src/navigation/RootNavigator';
import { colors } from './src/theme/colors';

export default function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    initDatabase()
      .then(() => setReady(true))
      .catch((e) => setError(e?.message ?? String(e)));
  }, []);

  if (error) {
    return (
      <GestureHandlerRootView style={styles.flex}>
        <SafeAreaProvider>
          <SafeAreaView style={styles.center} edges={['top', 'bottom']}>
            <Text style={styles.errorTitle}>Impossible d'ouvrir la base de données</Text>
            <Text style={styles.errorText}>{error}</Text>
          </SafeAreaView>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  if (!ready) {
    return (
      <GestureHandlerRootView style={styles.flex}>
        <SafeAreaProvider>
          <SafeAreaView style={styles.center} edges={['top', 'bottom']}>
            <ActivityIndicator size="large" color={colors.primary} />
          </SafeAreaView>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: 24 },
  errorTitle: { fontWeight: 'bold', fontSize: 16, color: colors.danger, marginBottom: 8, textAlign: 'center' },
  errorText: { color: colors.text, textAlign: 'center' },
});
