import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, ErrorBanner, ScreenContainer, TextField } from '../components/ui';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { type } from '../theme/typography';
import { useAuth } from '../navigation/AuthContext';

export default function SetCredentialsScreen() {
  const { setCredentials } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    if (password !== confirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setBusy(true);
    try {
      await setCredentials(username, password);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenContainer>
      <View style={styles.intro}>
        <Text style={styles.title}>Choisissez vos identifiants</Text>
        <Text style={styles.subtitle}>Première connexion : remplacez le compte admin par défaut par le vôtre.</Text>
      </View>
      <Card>
        <ErrorBanner message={error} />
        <TextField label="Nom d'utilisateur" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
        <TextField label="Mot de passe (6 caractères minimum)" value={password} onChangeText={setPassword} secureTextEntry />
        <TextField label="Confirmer le mot de passe" value={confirm} onChangeText={setConfirm} secureTextEntry />
        <Button
          title="Valider"
          variant="primary"
          onPress={submit}
          loading={busy}
          disabled={!username || !password || !confirm}
          style={{ marginTop: spacing.xs }}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: spacing.xl, marginBottom: spacing.lg },
  title: { ...type.lg, color: colors.title },
  subtitle: { ...type.sm, color: colors.textSecondary, marginTop: spacing.xs },
});
