import { Delete, Fingerprint, Lock } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useApp } from '@/context/AppContext';
import { BiometricCapability, securityService } from '@/services/securityService';
import { Radii, Spacing, Typography } from '@/theme/tokens';

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'];

export function LockScreen() {
  const { palette, settings, unlockApp } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [bioCap, setBioCap] = useState<BiometricCapability | null>(null);
  const shakeX = useSharedValue(0);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const triggerShake = useCallback(() => {
    shakeX.set(
      withSequence(
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 50 }),
        withTiming(-8, { duration: 50 }),
        withTiming(8, { duration: 50 }),
        withTiming(0, { duration: 50 }),
      ),
    );
  }, [shakeX]);

  const tryBiometric = useCallback(async () => {
    const res = await securityService.authenticateWithBiometrics('Unlock PocketWallet');
    if (res.success) {
      unlockApp();
    } else if (res.error && res.error !== 'Cancelled') {
      setError(res.error);
    }
  }, [unlockApp]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const cap = await securityService.getBiometricCapability();
      if (!mounted) return;
      setBioCap(cap);
      if (settings.biometricEnabled && cap.isSupported && cap.isEnrolled) {
        tryBiometric();
      }
    })();
    return () => {
      mounted = false;
    };
  }, [settings.biometricEnabled, tryBiometric]);

  const verifyEnteredPin = async (candidate: string) => {
    const ok = await securityService.verifyPin(candidate);
    if (ok) {
      setError(null);
      setPin('');
      unlockApp();
    } else {
      triggerShake();
      setError('Incorrect PIN. Please try again.');
      setPin('');
    }
  };

  const handleDigit = (digit: string) => {
    if (pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    setError(null);
    if (next.length >= 4) {
      // Auto-verify at 4 or 6 digits; check immediately at 4, and if wrong only shake on 4+ submit or let 6-digit users keep typing?
      // Better: verify automatically when it matches stored hash!
      securityService.verifyPin(next).then((matched) => {
        if (matched) {
          setPin('');
          unlockApp();
        } else if (next.length === 6) {
          verifyEnteredPin(next);
        }
      });
    }
  };

  const canUseBiometric =
    settings.biometricEnabled && Boolean(bioCap?.isSupported && bioCap?.isEnrolled);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: palette.background }]}>
      <View style={styles.top}>
        <View style={[styles.lockCircle, { backgroundColor: palette.primarySoft }]}>
          <Lock size={28} color={palette.primaryDark} />
        </View>
        <Text style={[Typography.h1, { color: palette.text }]}>PocketWallet</Text>
        <Text style={[Typography.body, { color: palette.textSecondary }]}>
          {settings.profileName
            ? `Welcome back, ${settings.profileName}`
            : 'Enter your PIN to unlock'}
        </Text>

        <Animated.View style={[styles.dotsRow, shakeStyle]}>
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const filled = idx < pin.length;
            return (
              <View
                key={idx}
                style={[
                  styles.dot,
                  {
                    backgroundColor: filled ? palette.primary : palette.surfaceMuted,
                    borderColor: filled ? palette.primary : palette.border,
                  },
                ]}
              />
            );
          })}
        </Animated.View>

        {error ? (
          <Text style={[Typography.caption, { color: palette.expense }]}>{error}</Text>
        ) : (
          <Text style={[Typography.micro, { color: palette.textMuted }]}>
            Enter 4–6 digit PIN
          </Text>
        )}
      </View>

      <View style={styles.pad}>
        {KEYPAD.map((item) => {
          if (item === 'bio') {
            return (
              <Pressable
                key={item}
                disabled={!canUseBiometric}
                onPress={tryBiometric}
                style={({ pressed }) => [
                  styles.key,
                  { opacity: canUseBiometric ? (pressed ? 0.6 : 1) : 0.2 },
                ]}>
                <Fingerprint size={26} color={palette.primary} />
              </Pressable>
            );
          }

          if (item === 'del') {
            return (
              <Pressable
                key={item}
                onPress={() => setPin((p) => p.slice(0, -1))}
                style={({ pressed }) => [styles.key, pressed && { opacity: 0.6 }]}>
                <Delete size={24} color={palette.textSecondary} />
              </Pressable>
            );
          }

          return (
            <Pressable
              key={item}
              onPress={() => handleDigit(item)}
              style={({ pressed }) => [
                styles.key,
                {
                  backgroundColor: pressed ? palette.primarySoft : palette.surface,
                  borderColor: palette.borderSubtle,
                  borderWidth: 1,
                },
              ]}>
              <Text style={[Typography.h2, { color: palette.text }]}>{item}</Text>
            </Pressable>
          );
        })}
      </View>

      {pin.length >= 4 && (
        <Pressable
          onPress={() => verifyEnteredPin(pin)}
          style={[styles.unlockBtn, { backgroundColor: palette.primary }]}>
          <Text style={[Typography.bodyBold, { color: palette.primaryText }]}>Unlock</Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  top: {
    alignItems: 'center',
    marginTop: Spacing.xxxl,
    gap: Spacing.sm,
  },
  lockCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginVertical: Spacing.lg,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
  },
  pad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.md,
    maxWidth: 300,
    alignSelf: 'center',
  },
  key: {
    width: 78,
    height: 64,
    borderRadius: Radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockBtn: {
    alignSelf: 'center',
    paddingVertical: 12,
    paddingHorizontal: Spacing.xxxl,
    borderRadius: Radii.pill,
  },
});
