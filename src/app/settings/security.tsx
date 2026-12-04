import { Fingerprint, Lock, ShieldCheck } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import {
  AppHeader,
  Card,
  ConfirmModal,
  FormField,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { useApp } from '@/context/AppContext';
import { BiometricCapability, securityService } from '@/services/securityService';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { validatePin } from '@/utils/validation';

const AUTO_LOCK_OPTIONS = [
  { seconds: 0, label: 'Immediately' },
  { seconds: 30, label: '30 sec' },
  { seconds: 120, label: '2 min' },
  { seconds: 300, label: '5 min' },
];

export default function SecuritySettingsScreen() {
  const { palette, settings, updateSetting, refreshSettings, lockApp } = useApp();
  const [bioCap, setBioCap] = useState<BiometricCapability | null>(null);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | undefined>();
  const [savingPin, setSavingPin] = useState(false);
  const [confirmDisablePin, setConfirmDisablePin] = useState(false);

  useEffect(() => {
    securityService.getBiometricCapability().then(setBioCap);
  }, []);

  const handleSavePin = async () => {
    const check = validatePin(newPin);
    if (!check.valid) {
      setPinError(check.error);
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('PIN confirmation does not match.');
      return;
    }

    setSavingPin(true);
    setPinError(undefined);
    try {
      await securityService.setPin(newPin);
      await refreshSettings();
      setNewPin('');
      setConfirmPin('');
      Alert.alert('PIN Saved', 'Your PIN lock is now active and stored securely.');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Failed to save PIN.');
    } finally {
      setSavingPin(false);
    }
  };

  const handleDisablePin = async () => {
    setConfirmDisablePin(false);
    await securityService.removePin();
    await refreshSettings();
  };

  const handleToggleBiometric = async (nextVal: boolean) => {
    if (!settings.pinEnabled) {
      Alert.alert('PIN Required', 'Please set up a PIN first before enabling biometric unlock.');
      return;
    }
    if (nextVal) {
      const res = await securityService.authenticateWithBiometrics(
        'Confirm biometrics to enable',
      );
      if (!res.success) {
        Alert.alert('Biometrics Unavailable', res.error ?? 'Could not verify biometrics.');
        return;
      }
    }
    await updateSetting('biometric_enabled', nextVal ? 'true' : 'false');
  };

  return (
    <ScreenContainer>
      <AppHeader title="Privacy & Security" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Card style={{ backgroundColor: palette.primarySoft }}>
          <View style={styles.row}>
            <ShieldCheck size={22} color={palette.primaryDark} />
            <View style={{ flex: 1 }}>
              <Text style={[Typography.bodyBold, { color: palette.primaryDark }]}>
                100% Local Financial Privacy
              </Text>
              <Text style={[Typography.caption, { color: palette.primaryDark }]}>
                PocketWallet stores all accounts, transactions, and PIN credentials exclusively on
                your device. Nothing is sent to external servers.
              </Text>
            </View>
          </View>
        </Card>

        <Card style={{ gap: Spacing.md }}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <Lock size={20} color={palette.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[Typography.bodyBold, { color: palette.text }]}>
                  PIN Lock
                </Text>
                <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                  {settings.pinEnabled
                    ? 'Active (Salted SHA-256 in SecureStore)'
                    : 'Not configured'}
                </Text>
              </View>
            </View>
            {settings.pinEnabled && (
              <Pressable
                onPress={() => setConfirmDisablePin(true)}
                style={[styles.disablePill, { backgroundColor: palette.expenseSoft }]}>
                <Text style={[Typography.micro, { color: palette.expense }]}>Disable</Text>
              </Pressable>
            )}
          </View>

          <FormField
            label={settings.pinEnabled ? 'Change PIN (4–6 digits)' : 'Set New PIN (4–6 digits)'}
            placeholder="••••"
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            value={newPin}
            onChangeText={(t) => {
              setNewPin(t.replace(/\D/g, ''));
              setPinError(undefined);
            }}
          />
          <FormField
            label="Confirm PIN"
            placeholder="••••"
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            value={confirmPin}
            onChangeText={(t) => {
              setConfirmPin(t.replace(/\D/g, ''));
              setPinError(undefined);
            }}
            error={pinError}
          />
          <PrimaryButton
            title={settings.pinEnabled ? 'Update PIN' : 'Enable PIN Lock'}
            loading={savingPin}
            onPress={handleSavePin}
          />
        </Card>

        <Card style={{ gap: Spacing.md }}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <Fingerprint size={22} color={palette.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[Typography.bodyBold, { color: palette.text }]}>
                  Biometric Authentication
                </Text>
                <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                  {bioCap?.label ?? 'Checking hardware...'}
                </Text>
              </View>
            </View>
            <Switch
              value={settings.biometricEnabled}
              disabled={!settings.pinEnabled || !bioCap?.isSupported || !bioCap?.isEnrolled}
              onValueChange={handleToggleBiometric}
              trackColor={{ true: palette.primary }}
            />
          </View>

          {settings.pinEnabled && (
            <>
              <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                Auto-Lock After Backgrounding
              </Text>
              <View style={styles.chipsWrap}>
                {AUTO_LOCK_OPTIONS.map((opt) => {
                  const active = settings.autoLockSeconds === opt.seconds;
                  return (
                    <Pressable
                      key={opt.seconds}
                      onPress={() => updateSetting('auto_lock_seconds', String(opt.seconds))}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primarySoft : palette.surfaceMuted,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}>
                      <Text
                        style={[
                          Typography.caption,
                          { color: active ? palette.primaryDark : palette.text },
                        ]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <PrimaryButton
                title="Lock App Now"
                variant="secondary"
                onPress={lockApp}
              />
            </>
          )}
        </Card>
      </ScrollView>

      <ConfirmModal
        visible={confirmDisablePin}
        title="Disable PIN Lock?"
        message="This will remove your PIN and biometric protection from PocketWallet."
        confirmLabel="Disable"
        destructive
        onConfirm={handleDisablePin}
        onCancel={() => setConfirmDisablePin(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  disablePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
});
