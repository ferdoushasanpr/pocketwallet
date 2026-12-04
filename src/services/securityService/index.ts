import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { settingsRepository } from '@/database/repositories/settingsRepository';
import { validatePin } from '@/utils/validation';

const PIN_STORAGE_KEY = 'pocketwallet_pin_credential_v1';

interface StoredPinCredential {
  salt: string;
  hash: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPinWithSalt(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}:pocketwallet`,
  );
}

export interface BiometricCapability {
  isSupported: boolean;
  isEnrolled: boolean;
  label: string;
}

export const securityService = {
  async hasPinConfigured(): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    const raw = await SecureStore.getItemAsync(PIN_STORAGE_KEY);
    return Boolean(raw);
  },

  async setPin(pin: string): Promise<void> {
    const check = validatePin(pin);
    if (!check.valid) {
      throw new Error(check.error ?? 'Invalid PIN.');
    }
    if (Platform.OS === 'web') {
      throw new Error('SecureStore PIN lock is only available on mobile devices.');
    }

    const saltBytes = await Crypto.getRandomBytesAsync(16);
    const salt = bytesToHex(saltBytes);
    const hash = await hashPinWithSalt(pin, salt);
    const payload: StoredPinCredential = { salt, hash };

    await SecureStore.setItemAsync(PIN_STORAGE_KEY, JSON.stringify(payload), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    await settingsRepository.setSetting('pin_enabled', 'true');
  },

  async verifyPin(pin: string): Promise<boolean> {
    if (Platform.OS === 'web') return true;
    const raw = await SecureStore.getItemAsync(PIN_STORAGE_KEY);
    if (!raw) return false;
    try {
      const parsed = JSON.parse(raw) as StoredPinCredential;
      if (!parsed.salt || !parsed.hash) return false;
      const candidateHash = await hashPinWithSalt(pin, parsed.salt);
      return candidateHash === parsed.hash;
    } catch {
      return false;
    }
  },

  async removePin(): Promise<void> {
    if (Platform.OS !== 'web') {
      await SecureStore.deleteItemAsync(PIN_STORAGE_KEY);
    }
    await settingsRepository.setMultipleSettings({
      pin_enabled: 'false',
      biometric_enabled: 'false',
    });
  },

  async getBiometricCapability(): Promise<BiometricCapability> {
    if (Platform.OS === 'web') {
      return { isSupported: false, isEnrolled: false, label: 'Not supported on web' };
    }
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      if (!hasHardware) {
        return {
          isSupported: false,
          isEnrolled: false,
          label: 'No biometric hardware detected on this device',
        };
      }

      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();

      let label = 'Biometric Unlock';
      if (
        types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT) &&
        types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
      ) {
        label = 'Fingerprint or Face Unlock';
      } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
        label = 'Fingerprint';
      } else if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
        label = 'Face Recognition';
      }

      return {
        isSupported: true,
        isEnrolled,
        label: isEnrolled ? label : `${label} (not enrolled in device settings)`,
      };
    } catch {
      return {
        isSupported: false,
        isEnrolled: false,
        label: 'Biometric authentication unavailable',
      };
    }
  },

  async authenticateWithBiometrics(
    promptMessage = 'Unlock PocketWallet',
  ): Promise<{ success: boolean; error?: string }> {
    const cap = await this.getBiometricCapability();
    if (!cap.isSupported || !cap.isEnrolled) {
      return { success: false, error: cap.label };
    }
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage,
        cancelLabel: 'Use PIN',
        disableDeviceFallback: true,
      });
      if (result.success) {
        return { success: true };
      }
      return {
        success: false,
        error: result.error === 'user_cancel' ? 'Cancelled' : 'Authentication failed',
      };
    } catch {
      return { success: false, error: 'Biometric authentication failed.' };
    }
  },
};
