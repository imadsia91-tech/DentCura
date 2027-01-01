import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { radius, spacing } from '../theme/spacing';
import { shadow } from '../theme/shadows';
import { type } from '../theme/typography';

/**
 * `edges` says which sides need to reserve space for the status bar / notch / gesture bar.
 * - A screen with a navigation header already gets the top edge handled by that header — pass
 *   only `['bottom']` (the default) for those.
 * - A screen with `headerShown: false` (just Login, today) has nothing reserving the top, so it
 *   needs `['top', 'bottom']` or content renders under the status bar on Android 15+, which turns
 *   on edge-to-edge display by default.
 */
export function ScreenContainer({
  children,
  scroll = true,
  edges = ['bottom'],
}: {
  children: React.ReactNode;
  scroll?: boolean;
  edges?: Edge[];
}) {
  const content = scroll ? (
    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={styles.flexContent}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.screen} edges={edges}>
      <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: any }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function CardTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.cardTitle}>{children}</Text>;
}

type ButtonVariant = 'primary' | 'default' | 'danger' | 'link';

export function Button({
  title,
  onPress,
  variant = 'default',
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  style?: any;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      hitSlop={4}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'danger' && styles.buttonDanger,
        variant === 'link' && styles.buttonLink,
        isDisabled && styles.buttonDisabled,
        pressed && !isDisabled && (variant === 'primary' ? styles.buttonPrimaryPressed : styles.buttonPressed),
        style,
      ]}
    >
      {variant === 'primary' ? <View style={styles.buttonInnerHighlight} pointerEvents="none" /> : null}
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? '#fff' : colors.primary} />
      ) : (
        <Text
          style={[
            styles.buttonText,
            variant === 'primary' && styles.buttonTextPrimary,
            variant === 'danger' && styles.buttonTextDanger,
            variant === 'link' && styles.buttonTextLink,
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function FormLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.formLabel}>{children}</Text>;
}

export function TextField(props: TextInputProps & { label?: string; error?: string }) {
  const { label, error, style, onFocus, onBlur, ...rest } = props;
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.fieldGroup}>
      {label ? <FormLabel>{label}</FormLabel> : null}
      <TextInput
        placeholderTextColor={colors.textTertiary}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[styles.input, focused && styles.inputFocused, !!error && styles.inputError, style]}
        {...rest}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function Pill({ text, tone = 'ok' }: { text: string; tone?: 'ok' | 'warn' }) {
  return (
    <View style={[styles.pill, tone === 'ok' ? styles.pillOk : styles.pillWarn]}>
      <Text style={tone === 'ok' ? styles.pillOkText : styles.pillWarnText}>{text}</Text>
    </View>
  );
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.errorBanner}>
      <Text style={styles.errorBannerText}>{message}</Text>
    </View>
  );
}

/** A small initials avatar, colored consistently per name (not random each render). */
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || '?';
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  const bg = colors.avatarPalette[hash % colors.avatarPalette.length];
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.38 }]}>{initials}</Text>
    </View>
  );
}

type StatTone = 'neutral' | 'good' | 'bad';

/** One dashboard stat card: a big value and its label, same shape as the desktop app's counters. */
export function StatCard({ value, label, tone = 'neutral' }: { value: string; label: string; tone?: StatTone }) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, tone === 'good' && styles.statValueGood, tone === 'bad' && styles.statValueBad]}>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/** A responsive 2-column grid for StatCards (wraps as needed). */
export function StatGrid({ children }: { children: React.ReactNode }) {
  return <View style={styles.statGrid}>{children}</View>;
}

/** An empty state that guides rather than just says "nothing here" — icon, heading, helper, CTA. */
export function EmptyState({
  icon = '🦷',
  title,
  message,
  actionTitle,
  onAction,
}: {
  icon?: string;
  title: string;
  message?: string;
  actionTitle?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>{icon}</Text>
      <Text style={styles.emptyTitle}>{title}</Text>
      {message ? <Text style={styles.emptyMessage}>{message}</Text> : null}
      {actionTitle && onAction ? (
        <Button title={actionTitle} variant="primary" onPress={onAction} style={{ marginTop: spacing.lg, minWidth: 200 }} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  flexContent: { flex: 1, padding: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    ...shadow.card,
  },
  cardTitle: { ...type.lg, color: colors.title, marginBottom: spacing.md },
  button: {
    backgroundColor: colors.primaryTint,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    minHeight: 48,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  buttonPrimary: { backgroundColor: colors.primary, borderColor: colors.primaryDark, ...shadow.raised },
  buttonDanger: { backgroundColor: colors.dangerBg, borderColor: '#f3c6c2' },
  buttonLink: { backgroundColor: 'transparent', borderWidth: 0, minHeight: undefined, paddingHorizontal: 0, paddingVertical: spacing.sm },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { backgroundColor: colors.surfaceSunken },
  buttonPrimaryPressed: { backgroundColor: colors.primaryDark },
  buttonInnerHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  buttonText: { ...type.sm, fontWeight: '600', color: colors.textPrimary },
  buttonTextPrimary: { color: '#fff' },
  buttonTextDanger: { color: colors.dangerText },
  buttonTextLink: { color: colors.primary, textDecorationLine: 'underline', fontWeight: '600' },
  formLabel: { ...type.xs, color: colors.textSecondary, marginBottom: spacing.sm, textTransform: 'uppercase' },
  fieldGroup: { marginBottom: spacing.lg },
  input: {
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 48,
    ...type.base,
    color: colors.textPrimary,
  },
  inputFocused: { borderColor: colors.primary },
  inputError: { borderColor: colors.danger },
  errorText: { ...type.xs, color: colors.danger, marginTop: spacing.xs, textTransform: 'none' },
  errorBanner: { backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.lg },
  errorBannerText: { ...type.sm, color: colors.dangerText },
  pill: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, alignSelf: 'flex-start' },
  pillOk: { backgroundColor: colors.pillOkBg },
  pillWarn: { backgroundColor: colors.pillWarnBg },
  pillOkText: { ...type.xs, color: colors.pillOkText, textTransform: 'none' },
  pillWarnText: { ...type.xs, color: colors.pillWarnText, textTransform: 'none' },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '700' },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.md },
  statCard: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    ...shadow.card,
  },
  statValue: { fontSize: 26, fontWeight: '700', color: colors.textPrimary },
  statValueGood: { color: colors.good },
  statValueBad: { color: colors.bad },
  statLabel: { ...type.xs, color: colors.textSecondary, textTransform: 'none', marginTop: spacing.xs },
  emptyState: { alignItems: 'center', paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl },
  emptyIcon: { fontSize: 40, marginBottom: spacing.md },
  emptyTitle: { ...type.lg, color: colors.title, marginBottom: spacing.xs, textAlign: 'center' },
  emptyMessage: { ...type.sm, color: colors.textSecondary, textAlign: 'center' },
});
