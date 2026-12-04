import { router } from 'expo-router';
import { ArrowLeft, Inbox } from 'lucide-react-native';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useApp } from '@/context/AppContext';
import { getCardShadow, Radii, Spacing, Typography } from '@/theme/tokens';

export function ScreenContainer({
  children,
  style,
  edges = ['top', 'left', 'right'],
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
}) {
  const { palette } = useApp();
  return (
    <SafeAreaView
      edges={edges}
      style={[{ flex: 1, backgroundColor: palette.background }, style]}>
      {children}
    </SafeAreaView>
  );
}

export function AppHeader({
  title,
  subtitle,
  showBack = true,
  rightElement,
  onBack,
}: {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  rightElement?: React.ReactNode;
  onBack?: () => void;
}) {
  const { palette } = useApp();
  return (
    <View style={[styles.header, { borderBottomColor: palette.borderSubtle }]}>
      <View style={styles.headerLeft}>
        {showBack && (
          <Pressable
            onPress={onBack ?? (() => router.back())}
            hitSlop={10}
            style={({ pressed }) => [
              styles.backBtn,
              { backgroundColor: palette.surfaceMuted },
              pressed && { opacity: 0.7 },
            ]}>
            <ArrowLeft size={20} color={palette.text} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[Typography.h2, { color: palette.text }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[Typography.caption, { color: palette.textSecondary }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {rightElement ? <View>{rightElement}</View> : null}
    </View>
  );
}

export function Card({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  onPress?: () => void;
}) {
  const { palette } = useApp();
  const cardStyle: ViewStyle = {
    backgroundColor: palette.surface,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    ...getCardShadow(palette),
  };

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [cardStyle, style, pressed && { opacity: 0.9, transform: [{ scale: 0.992 }] }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[cardStyle, style]}>{children}</View>;
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: React.ReactNode;
  style?: ViewStyle;
}) {
  const { palette } = useApp();

  const bg =
    variant === 'primary'
      ? palette.primary
      : variant === 'danger'
        ? palette.expense
        : variant === 'secondary'
          ? palette.surfaceMuted
          : 'transparent';
  const textColor =
    variant === 'primary'
      ? palette.primaryText
      : variant === 'danger'
        ? '#FFFFFF'
        : palette.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg },
        variant === 'ghost' && { borderWidth: 1, borderColor: palette.border },
        (disabled || loading) && { opacity: 0.55 },
        pressed && !disabled && !loading && { opacity: 0.85 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <>
          {icon}
          <Text style={[Typography.bodyBold, { color: textColor }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function FormField({
  label,
  error,
  hint,
  ...inputProps
}: TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
}) {
  const { palette } = useApp();
  return (
    <View style={styles.fieldWrap}>
      <Text style={[Typography.caption, { color: palette.textSecondary, marginBottom: 6 }]}>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={palette.textMuted}
        {...inputProps}
        style={[
          styles.input,
          {
            backgroundColor: palette.surfaceMuted,
            color: palette.text,
            borderColor: error ? palette.expense : palette.border,
          },
          inputProps.style,
        ]}
      />
      {error ? (
        <Text style={[Typography.micro, { color: palette.expense, marginTop: 4 }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={[Typography.micro, { color: palette.textMuted, marginTop: 4 }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function EmptyState({
  title,
  message,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  const { palette } = useApp();
  return (
    <View style={styles.emptyWrap}>
      <View style={[styles.emptyIconCircle, { backgroundColor: palette.primarySoft }]}>
        {icon ?? <Inbox size={28} color={palette.primaryDark} />}
      </View>
      <Text style={[Typography.h3, { color: palette.text, textAlign: 'center' }]}>
        {title}
      </Text>
      <Text
        style={[
          Typography.body,
          { color: palette.textSecondary, textAlign: 'center', maxWidth: 290 },
        ]}>
        {message}
      </Text>
      {actionLabel && onAction ? (
        <PrimaryButton
          title={actionLabel}
          onPress={onAction}
          style={{ marginTop: Spacing.sm, paddingHorizontal: Spacing.xl }}
        />
      ) : null}
    </View>
  );
}

export function LoadingView({ message = 'Loading...' }: { message?: string }) {
  const { palette } = useApp();
  return (
    <View style={styles.loadingWrap}>
      <ActivityIndicator size="large" color={palette.primary} />
      <Text style={[Typography.caption, { color: palette.textSecondary, marginTop: 10 }]}>
        {message}
      </Text>
    </View>
  );
}

export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { palette } = useApp();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.modalBackdrop, { backgroundColor: palette.overlay }]}>
        <View
          style={[
            styles.modalBox,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Text style={[Typography.h3, { color: palette.text }]}>{title}</Text>
          <Text
            style={[
              Typography.body,
              { color: palette.textSecondary, marginTop: Spacing.sm, marginBottom: Spacing.xl },
            ]}>
            {message}
          </Text>
          <View style={styles.modalActions}>
            <PrimaryButton
              title={cancelLabel}
              variant="secondary"
              onPress={onCancel}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title={confirmLabel}
              variant={destructive ? 'danger' : 'primary'}
              onPress={onConfirm}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    gap: Spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 13,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.lg,
  },
  fieldWrap: {
    marginBottom: Spacing.md,
  },
  input: {
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    fontSize: 15,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xxxl,
  },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalBox: {
    width: '100%',
    maxWidth: 400,
    borderRadius: Radii.xxl,
    padding: Spacing.xl,
    borderWidth: 1,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
});
