import {
  Check,
  ChevronRight,
  Fingerprint,
  ShieldCheck,
  Sparkles,
  User,
  Wallet,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, FormField, PrimaryButton } from '@/components/common/Primitives';
import { CURRENCIES } from '@/constants/currencies';
import { ACCOUNT_PRESETS } from '@/constants/defaults';
import { useApp } from '@/context/AppContext';
import { accountRepository } from '@/database/repositories/accountRepository';
import { mediaService } from '@/services/mediaService';
import { BiometricCapability, securityService } from '@/services/securityService';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { validatePin } from '@/utils/validation';

type Step = 'welcome' | 'profile' | 'currency' | 'accounts' | 'security';

export function OnboardingFlow() {
  const { palette, settings, updateMultipleSettings, invalidateData } = useApp();
  const [step, setStep] = useState<Step>('welcome');

  // Profile state
  const [name, setName] = useState(settings.profileName || '');
  const [email, setEmail] = useState(settings.profileEmail || '');
  const [photoUri, setPhotoUri] = useState<string | null>(settings.profilePhotoUri);
  const [nameError, setNameError] = useState<string | undefined>();

  // Currency
  const [currency, setCurrency] = useState(settings.currency || 'BDT');

  // Quick account presets to add (besides default Cash Wallet)
  const [selectedPresets, setSelectedPresets] = useState<string[]>(['bkash']);

  // Security
  const [enablePin, setEnablePin] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | undefined>();
  const [enableBiometric, setEnableBiometric] = useState(false);
  const [bioCap, setBioCap] = useState<BiometricCapability | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    securityService.getBiometricCapability().then(setBioCap);
  }, []);

  const handlePickPhoto = async () => {
    const res = await mediaService.pickFromLibrary('profile');
    if (res.uri) setPhotoUri(res.uri);
  };

  const togglePreset = (key: string) => {
    setSelectedPresets((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleFinish = async () => {
    if (enablePin) {
      const check = validatePin(pin);
      if (!check.valid) {
        setPinError(check.error);
        return;
      }
      if (pin !== confirmPin) {
        setPinError('PIN confirmation does not match.');
        return;
      }
    }

    setSaving(true);
    setPinError(undefined);
    try {
      if (enablePin) {
        await securityService.setPin(pin);
      }

      // Create selected quick mobile-banking / bank accounts
      const existingAccounts = await accountRepository.getAll(true);
      const existingNames = new Set(existingAccounts.map((a) => a.name.toLowerCase()));
      for (const presetKey of selectedPresets) {
        const preset = ACCOUNT_PRESETS.find((p) => p.key === presetKey);
        if (!preset || existingNames.has(preset.name.toLowerCase())) continue;
        await accountRepository.create({
          name: preset.name,
          type: preset.type,
          provider: preset.provider,
          icon: preset.icon,
          color: preset.color,
          openingBalanceMinor: 0,
          currency,
        });
      }

      // Update default Cash Wallet currency to chosen currency
      const cashAcc = existingAccounts.find((a) => a.id === 'acc_default_cash');
      if (cashAcc) {
        await accountRepository.update(cashAcc.id, {});
      }

      await updateMultipleSettings({
        profile_name: name.trim() || 'PocketWallet User',
        profile_email: email.trim(),
        profile_photo_uri: photoUri ?? '',
        currency,
        biometric_enabled:
          enablePin && enableBiometric && bioCap?.isSupported && bioCap?.isEnrolled
            ? 'true'
            : 'false',
        onboarding_completed: 'true',
      });
      invalidateData();
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'Failed to complete setup.');
    } finally {
      setSaving(false);
    }
  };

  const stepIndex = ['welcome', 'profile', 'currency', 'accounts', 'security'].indexOf(step);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.background }]}>
      {step !== 'welcome' && (
        <View style={styles.progressRow}>
          {[1, 2, 3, 4].map((idx) => (
            <View
              key={idx}
              style={[
                styles.progressDot,
                {
                  backgroundColor:
                    stepIndex >= idx ? palette.primary : palette.surfaceMuted,
                },
              ]}
            />
          ))}
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {step === 'welcome' && (
          <View style={styles.welcomeWrap}>
            <View style={[styles.heroIcon, { backgroundColor: palette.primarySoft }]}>
              <Wallet size={48} color={palette.primaryDark} />
            </View>
            <Text style={[Typography.hero, { color: palette.text, textAlign: 'center' }]}>
              PocketWallet
            </Text>
            <Text
              style={[
                Typography.body,
                { color: palette.textSecondary, textAlign: 'center', maxWidth: 320 },
              ]}>
              Private, offline-first personal finance, expense tracking, smart budgets, and
              savings goals built for everyday clarity.
            </Text>

            <View style={styles.featureList}>
              {[
                '100% local SQLite ledger — works anywhere offline',
                'Track Cash, Bank, bKash, Nagad, Rocket & transfers',
                'Interactive charts, budgets, calendar & PDF/CSV export',
                'PIN & biometric security stored on your device',
              ].map((feat) => (
                <View key={feat} style={styles.featureItem}>
                  <View style={[styles.checkCircle, { backgroundColor: palette.primarySoft }]}>
                    <Check size={14} color={palette.primaryDark} />
                  </View>
                  <Text style={[Typography.body, { color: palette.text, flex: 1 }]}>
                    {feat}
                  </Text>
                </View>
              ))}
            </View>

            <PrimaryButton
              title="Get Started"
              onPress={() => setStep('profile')}
              icon={<ChevronRight size={18} color={palette.primaryText} />}
              style={{ width: '100%', marginTop: Spacing.lg }}
            />
          </View>
        )}

        {step === 'profile' && (
          <View style={styles.stepWrap}>
            <Text style={[Typography.h1, { color: palette.text }]}>Your Profile</Text>
            <Text style={[Typography.body, { color: palette.textSecondary }]}>
              Personalize your offline financial workspace.
            </Text>

            <Pressable onPress={handlePickPhoto} style={styles.avatarPicker}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.avatarImg} />
              ) : (
                <View style={[styles.avatarPlaceholder, { backgroundColor: palette.primarySoft }]}>
                  <User size={34} color={palette.primaryDark} />
                </View>
              )}
              <Text style={[Typography.caption, { color: palette.primary }]}>
                {photoUri ? 'Change Profile Photo' : 'Add Profile Photo (Optional)'}
              </Text>
            </Pressable>

            <FormField
              label="Full Name"
              placeholder="e.g. Arafat Rahman"
              value={name}
              onChangeText={(t) => {
                setName(t);
                setNameError(undefined);
              }}
              error={nameError}
            />
            <FormField
              label="Email (Optional)"
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />

            <View style={styles.navRow}>
              <PrimaryButton
                title="Back"
                variant="secondary"
                onPress={() => setStep('welcome')}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Continue"
                onPress={() => {
                  if (!name.trim()) {
                    setNameError('Please enter your name (or tap Continue again to use default).');
                    setName('My Wallet');
                    return;
                  }
                  setStep('currency');
                }}
                style={{ flex: 2 }}
              />
            </View>
          </View>
        )}

        {step === 'currency' && (
          <View style={styles.stepWrap}>
            <Text style={[Typography.h1, { color: palette.text }]}>Primary Currency</Text>
            <Text style={[Typography.body, { color: palette.textSecondary }]}>
              Select the currency you use daily. You can change this later in Settings.
            </Text>

            <View style={styles.currencyGrid}>
              {CURRENCIES.map((c) => {
                const selected = currency === c.code;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => setCurrency(c.code)}
                    style={[
                      styles.currencyTile,
                      {
                        backgroundColor: selected ? palette.primarySoft : palette.surface,
                        borderColor: selected ? palette.primary : palette.border,
                      },
                    ]}>
                    <Text style={[Typography.h2, { color: selected ? palette.primaryDark : palette.text }]}>
                      {c.symbol}
                    </Text>
                    <Text style={[Typography.bodyBold, { color: palette.text }]}>{c.code}</Text>
                    <Text
                      style={[Typography.micro, { color: palette.textSecondary }]}
                      numberOfLines={1}>
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.navRow}>
              <PrimaryButton
                title="Back"
                variant="secondary"
                onPress={() => setStep('profile')}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Continue"
                onPress={() => setStep('accounts')}
                style={{ flex: 2 }}
              />
            </View>
          </View>
        )}

        {step === 'accounts' && (
          <View style={styles.stepWrap}>
            <Text style={[Typography.h1, { color: palette.text }]}>Quick Accounts</Text>
            <Text style={[Typography.body, { color: palette.textSecondary }]}>
              Cash Wallet is ready. Select any extra accounts you want created now (you can edit or add more anytime).
            </Text>

            <View style={{ gap: Spacing.sm }}>
              {ACCOUNT_PRESETS.filter((p) => p.key !== 'cash' && p.key !== 'custom').map((p) => {
                const selected = selectedPresets.includes(p.key);
                return (
                  <Pressable
                    key={p.key}
                    onPress={() => togglePreset(p.key)}
                    style={[
                      styles.presetRow,
                      {
                        backgroundColor: selected ? palette.primarySoft : palette.surface,
                        borderColor: selected ? palette.primary : palette.border,
                      },
                    ]}>
                    <View style={[styles.presetDot, { backgroundColor: p.color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[Typography.bodyBold, { color: palette.text }]}>{p.name}</Text>
                      <Text style={[Typography.micro, { color: palette.textSecondary }]}>
                        {p.type.replace('_', ' ').toUpperCase()}
                      </Text>
                    </View>
                    {selected && <Check size={18} color={palette.primaryDark} />}
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.navRow}>
              <PrimaryButton
                title="Back"
                variant="secondary"
                onPress={() => setStep('currency')}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Continue"
                onPress={() => setStep('security')}
                style={{ flex: 2 }}
              />
            </View>
          </View>
        )}

        {step === 'security' && (
          <View style={styles.stepWrap}>
            <View style={styles.securityHeader}>
              <ShieldCheck size={28} color={palette.primary} />
              <Text style={[Typography.h1, { color: palette.text }]}>App Security</Text>
            </View>
            <Text style={[Typography.body, { color: palette.textSecondary }]}>
              Protect your financial records with a 4–6 digit PIN and optional biometrics.
            </Text>

            <Card>
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[Typography.bodyBold, { color: palette.text }]}>
                    Enable PIN Lock
                  </Text>
                  <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                    Stored encrypted with a salted SHA-256 hash
                  </Text>
                </View>
                <Switch
                  value={enablePin}
                  onValueChange={(v) => {
                    setEnablePin(v);
                    setPinError(undefined);
                  }}
                  trackColor={{ true: palette.primary }}
                />
              </View>

              {enablePin && (
                <View style={{ marginTop: Spacing.md }}>
                  <FormField
                    label="Enter 4–6 Digit PIN"
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                    value={pin}
                    onChangeText={(t) => {
                      setPin(t.replace(/\D/g, ''));
                      setPinError(undefined);
                    }}
                    placeholder="••••"
                  />
                  <FormField
                    label="Confirm PIN"
                    keyboardType="number-pad"
                    secureTextEntry
                    maxLength={6}
                    value={confirmPin}
                    onChangeText={(t) => {
                      setConfirmPin(t.replace(/\D/g, ''));
                      setPinError(undefined);
                    }}
                    placeholder="••••"
                    error={pinError}
                  />
                </View>
              )}
            </Card>

            {enablePin && (
              <Card>
                <View style={styles.switchRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <Fingerprint size={22} color={palette.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={[Typography.bodyBold, { color: palette.text }]}>
                        Biometric Unlock
                      </Text>
                      <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                        {bioCap?.label ?? 'Checking device support...'}
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={enableBiometric}
                    disabled={!bioCap?.isSupported || !bioCap?.isEnrolled}
                    onValueChange={setEnableBiometric}
                    trackColor={{ true: palette.primary }}
                  />
                </View>
              </Card>
            )}

            <View style={styles.navRow}>
              <PrimaryButton
                title="Back"
                variant="secondary"
                onPress={() => setStep('accounts')}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title={enablePin ? 'Save & Launch' : 'Finish Setup'}
                loading={saving}
                onPress={handleFinish}
                icon={<Sparkles size={16} color={palette.primaryText} />}
                style={{ flex: 2 }}
              />
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  progressRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
  },
  progressDot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  scroll: {
    flexGrow: 1,
    padding: Spacing.xl,
    justifyContent: 'center',
  },
  welcomeWrap: {
    alignItems: 'center',
    gap: Spacing.lg,
  },
  heroIcon: {
    width: 92,
    height: 92,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureList: {
    width: '100%',
    gap: Spacing.md,
    marginTop: Spacing.md,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  checkCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepWrap: {
    gap: Spacing.lg,
  },
  avatarPicker: {
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatarImg: {
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  avatarPlaceholder: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  currencyTile: {
    width: '48%',
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
    gap: 2,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
  },
  presetDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  securityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  navRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.md,
  },
});
