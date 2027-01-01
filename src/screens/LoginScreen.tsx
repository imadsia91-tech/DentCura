import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, CardTitle, ErrorBanner, ScreenContainer, TextField } from '../components/ui';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { type } from '../theme/typography';
import { useAuth } from '../navigation/AuthContext';
import * as authService from '../services/authService';

export default function LoginScreen() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lockSeconds, setLockSeconds] = useState(0);
  const [showRecover, setShowRecover] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setLockSeconds(authService.lockSeconds()), 500);
    return () => clearInterval(t);
  }, []);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const result = await login(username, password);
      if (result === 'INVALID') setError('Identifiant ou mot de passe incorrect.');
      else if (result === 'LOCKED') setError('Trop de tentatives, réessayez dans quelques secondes.');
    } finally {
      setBusy(false);
    }
  }

  if (showRecover) {
    return <RecoverPanel onBack={() => setShowRecover(false)} />;
  }

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      <View style={styles.brandBlock}>
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkIcon}>🦷</Text>
        </View>
        <Text style={styles.brandTitle}>DentCura</Text>
        <Text style={styles.brandSubtitle}>Connexion au cabinet</Text>
      </View>

      <Card>
        <ErrorBanner message={error} />
        <TextField
          label="Nom d'utilisateur"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TextField label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry />
        <Button
          title={lockSeconds > 0 ? `Patientez ${lockSeconds}s` : 'Se connecter'}
          variant="primary"
          onPress={submit}
          loading={busy}
          disabled={lockSeconds > 0 || !username || !password}
          style={{ marginTop: spacing.xs }}
        />
        <Button title="Mot de passe oublié ?" variant="link" onPress={() => setShowRecover(true)} style={{ marginTop: spacing.sm, alignSelf: 'center' }} />
      </Card>

      <Text style={styles.hint}>Première utilisation : admin / admin123</Text>
    </ScreenContainer>
  );
}

function RecoverPanel({ onBack }: { onBack: () => void }) {
  const [code, setCode] = useState<string | null>(null);
  const [fileText, setFileText] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    authService.resetRequestCode().then(setCode);
  }, []);

  async function pickFile() {
    setError(null);
    const res = await DocumentPicker.getDocumentAsync({ type: ['text/plain', '*/*'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.length) return;
    try {
      const text = await new File(res.assets[0].uri).text();
      setFileText(text);
      setFileName(res.assets[0].name);
    } catch {
      setError('Impossible de lire ce fichier.');
    }
  }

  async function confirm() {
    if (!fileText) return;
    setError(null);
    setBusy(true);
    try {
      await authService.resetWithFile(fileText, newUsername, newPassword);
      setDone(true);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <ScreenContainer edges={['top', 'bottom']}>
        <Card style={{ marginTop: spacing.xxxl }}>
          <CardTitle>✅ Identifiants mis à jour</CardTitle>
          <Text style={styles.bodyText}>Vous pouvez maintenant vous connecter avec vos nouveaux identifiants.</Text>
          <Button title="Retour à la connexion" variant="primary" onPress={onBack} style={{ marginTop: spacing.sm }} />
        </Card>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      <Card style={{ marginTop: spacing.xxxl }}>
        <CardTitle>Mot de passe oublié</CardTitle>
        <Text style={styles.stepText}>1. Envoyez ce code au support :</Text>
        <Text style={styles.codeText}>{code ?? '…'}</Text>
        <Text style={styles.stepText}>2. Choisissez le fichier RESET.DAT reçu :</Text>
        <Button title={fileName ?? 'Choisir RESET.DAT…'} onPress={pickFile} style={{ marginBottom: spacing.lg }} />
        {fileText ? (
          <>
            <TextField label="Nouveau nom d'utilisateur" value={newUsername} onChangeText={setNewUsername} autoCapitalize="none" />
            <TextField label="Nouveau mot de passe" value={newPassword} onChangeText={setNewPassword} secureTextEntry />
          </>
        ) : null}
        <ErrorBanner message={error} />
        <Button
          title="Valider"
          variant="primary"
          onPress={confirm}
          loading={busy}
          disabled={!fileText || !newUsername || !newPassword}
          style={{ marginTop: spacing.xs }}
        />
        <Button title="Annuler" variant="link" onPress={onBack} style={{ marginTop: spacing.xs, alignSelf: 'center' }} />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  brandBlock: { marginTop: spacing.xxxl, marginBottom: spacing.xxl, alignItems: 'center' },
  brandMark: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  brandMarkIcon: { fontSize: 32 },
  brandTitle: { ...type.hero, color: colors.title },
  brandSubtitle: { ...type.sm, color: colors.textSecondary, marginTop: spacing.xs },
  hint: { ...type.xs, color: colors.textTertiary, textAlign: 'center', textTransform: 'none' },
  bodyText: { ...type.sm, color: colors.textPrimary, marginBottom: spacing.sm },
  stepText: { ...type.sm, color: colors.textSecondary, marginBottom: spacing.sm },
  codeText: {
    fontFamily: 'monospace',
    fontSize: 22,
    fontWeight: '700',
    color: colors.title,
    marginBottom: spacing.lg,
    letterSpacing: 1,
  },
});
