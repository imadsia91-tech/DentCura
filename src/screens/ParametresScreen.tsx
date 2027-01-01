import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, CardTitle, ErrorBanner, FormLabel, ScreenContainer, TextField } from '../components/ui';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { type } from '../theme/typography';
import { editMoney, parseMoney } from '../lib/money';
import { getSetting, setSetting } from '../services/settingsService';
import { deleteTarif, listTarifs, saveTarif, Tarif } from '../services/tarifService';

const KEYS = [
  'clinic_name',
  'doctor_name',
  'doctor_specialty',
  'doctor_order_number',
  'clinic_phone',
  'currency',
  'tva_taux',
  'country_code',
  'rappel_suivi_jours',
  'msg_rdv',
  'msg_suivi',
  'msg_dette',
] as const;

type Settings = Record<(typeof KEYS)[number], string>;

export default function ParametresScreen() {
  const [settings, setSettings] = useState<Settings>({} as Settings);
  const [tarifs, setTarifs] = useState<Tarif[]>([]);
  const [newTarifName, setNewTarifName] = useState('');
  const [newTarifPrice, setNewTarifPrice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const out: Partial<Settings> = {};
    for (const k of KEYS) out[k] = await getSetting(k, '');
    setSettings(out as Settings);
    setTarifs(await listTarifs(true));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  function set(key: (typeof KEYS)[number], value: string) {
    setSettings((s) => ({ ...s, [key]: value }));
  }

  async function saveSection(keys: (typeof KEYS)[number][]) {
    setError(null);
    setBusy(true);
    try {
      for (const k of keys) await setSetting(k, settings[k] ?? '');
      Alert.alert('Enregistré', 'Les paramètres ont été mis à jour.');
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  async function onAddTarif() {
    setError(null);
    try {
      await saveTarif({ nom: newTarifName, prix: parseMoney(newTarifPrice), actif: true });
      setNewTarifName('');
      setNewTarifPrice('');
      setTarifs(await listTarifs(true));
    } catch (e: any) {
      setError(e?.message ?? String(e));
    }
  }

  async function onTarifPriceChange(t: Tarif, text: string) {
    setTarifs((list) => list.map((x) => (x.id === t.id ? { ...x, prix: parseMoney(text) } : x)));
  }

  async function onTarifPriceBlur(t: Tarif) {
    try {
      await saveTarif(t);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    }
  }

  async function onToggleTarifActive(t: Tarif) {
    await saveTarif({ ...t, actif: !t.actif });
    setTarifs(await listTarifs(true));
  }

  function onDeleteTarif(t: Tarif) {
    Alert.alert('Supprimer cet acte ?', t.nom, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await deleteTarif(t.id);
          setTarifs(await listTarifs(true));
        },
      },
    ]);
  }

  return (
    <ScreenContainer>
      <ErrorBanner message={error} />

      <Card>
        <CardTitle>Cabinet</CardTitle>
        <TextField label="Nom du cabinet" value={settings.clinic_name ?? ''} onChangeText={(v) => set('clinic_name', v)} />
        <TextField label="Nom du praticien" value={settings.doctor_name ?? ''} onChangeText={(v) => set('doctor_name', v)} />
        <TextField label="Spécialité" value={settings.doctor_specialty ?? ''} onChangeText={(v) => set('doctor_specialty', v)} />
        <TextField label="Numéro d'ordre" value={settings.doctor_order_number ?? ''} onChangeText={(v) => set('doctor_order_number', v)} />
        <TextField label="Téléphone du cabinet" value={settings.clinic_phone ?? ''} onChangeText={(v) => set('clinic_phone', v)} keyboardType="phone-pad" />
        <Button
          title="Enregistrer"
          variant="primary"
          onPress={() => saveSection(['clinic_name', 'doctor_name', 'doctor_specialty', 'doctor_order_number', 'clinic_phone'])}
          loading={busy}
        />
      </Card>

      <Card>
        <CardTitle>Facturation</CardTitle>
        <TextField label="Devise" value={settings.currency ?? ''} onChangeText={(v) => set('currency', v)} />
        <TextField label="Taux de TVA (%)" value={settings.tva_taux ?? ''} onChangeText={(v) => set('tva_taux', v)} keyboardType="number-pad" />
        <Button title="Enregistrer" variant="primary" onPress={() => saveSection(['currency', 'tva_taux'])} loading={busy} />
      </Card>

      <Card>
        <CardTitle>Rappels WhatsApp</CardTitle>
        <TextField label="Indicatif pays (sans +)" value={settings.country_code ?? ''} onChangeText={(v) => set('country_code', v)} keyboardType="number-pad" />
        <TextField label="Jours avant un suivi pour le rappeler" value={settings.rappel_suivi_jours ?? ''} onChangeText={(v) => set('rappel_suivi_jours', v)} keyboardType="number-pad" />
        <TextField
          label="Message de rendez-vous ({patient}, {date}, {heure}, {clinique}, {telephone_clinique})"
          value={settings.msg_rdv ?? ''}
          onChangeText={(v) => set('msg_rdv', v)}
          multiline
        />
        <TextField label="Message de suivi ({patient}, {date}, {clinique}, {telephone_clinique})" value={settings.msg_suivi ?? ''} onChangeText={(v) => set('msg_suivi', v)} multiline />
        <TextField label="Message de dette ({patient}, {montant}, {clinique}, {telephone_clinique})" value={settings.msg_dette ?? ''} onChangeText={(v) => set('msg_dette', v)} multiline />
        <Button
          title="Enregistrer"
          variant="primary"
          onPress={() => saveSection(['country_code', 'rappel_suivi_jours', 'msg_rdv', 'msg_suivi', 'msg_dette'])}
          loading={busy}
        />
      </Card>

      <Card>
        <CardTitle>Tarif des actes</CardTitle>
        {tarifs.map((t, i) => (
          <View key={t.id} style={[styles.tarifRow, i === tarifs.length - 1 && { borderBottomWidth: 0 }]}>
            <Pressable onPress={() => onToggleTarifActive(t)} style={{ flex: 1 }}>
              <Text style={[styles.tarifName, !t.actif && styles.tarifNameInactive]} numberOfLines={1}>
                {t.nom}
                {!t.actif ? ' (inactif)' : ''}
              </Text>
            </Pressable>
            <TextField
              value={editMoney(t.prix)}
              onChangeText={(v) => onTarifPriceChange(t, v)}
              onBlur={() => onTarifPriceBlur(t)}
              keyboardType="decimal-pad"
              style={styles.tarifPriceInput}
            />
            <Text style={styles.deleteBtn} onPress={() => onDeleteTarif(t)}>
              ✕
            </Text>
          </View>
        ))}
        <View style={styles.newTarifRow}>
          <TextField placeholder="Nouvel acte" value={newTarifName} onChangeText={setNewTarifName} style={{ flex: 1, marginBottom: 0 }} />
          <TextField placeholder="Prix" value={newTarifPrice} onChangeText={setNewTarifPrice} keyboardType="decimal-pad" style={styles.tarifPriceInput} />
        </View>
        <Button title="+ Ajouter l'acte" onPress={onAddTarif} disabled={!newTarifName.trim()} style={{ marginTop: spacing.sm }} />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  tarifRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm },
  tarifName: { ...type.sm, color: colors.textPrimary },
  tarifNameInactive: { color: colors.textTertiary, textDecorationLine: 'line-through' },
  tarifPriceInput: { width: 90, marginBottom: 0 },
  deleteBtn: { color: colors.danger, fontWeight: '700', padding: spacing.xs },
  newTarifRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, alignItems: 'flex-start' },
});
