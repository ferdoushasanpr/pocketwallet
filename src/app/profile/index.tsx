import { Camera, Image as ImageIcon, User } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  Card,
  FormField,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { CURRENCIES } from '@/constants/currencies';
import { useApp } from '@/context/AppContext';
import { mediaService } from '@/services/mediaService';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { validateRequiredText } from '@/utils/validation';

export default function ProfileScreen() {
  const { palette, settings, updateMultipleSettings } = useApp();
  const [name, setName] = useState(settings.profileName);
  const [email, setEmail] = useState(settings.profileEmail);
  const [phone, setPhone] = useState(settings.profilePhone);
  const [bio, setBio] = useState(settings.profileBio);
  const [photoUri, setPhotoUri] = useState<string | null>(settings.profilePhotoUri);
  const [currency, setCurrency] = useState(settings.currency);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();

  const pickPhoto = async (mode: 'gallery' | 'camera') => {
    const res =
      mode === 'gallery'
        ? await mediaService.pickFromLibrary('profile')
        : await mediaService.captureWithCamera('profile');
    if (res.permissionDenied) {
      Alert.alert('Permission Required', 'Please grant camera/photos permission in Android settings.');
      return;
    }
    if (res.uri) setPhotoUri(res.uri);
  };

  const handleSave = async () => {
    const check = validateRequiredText(name, 'Name', 1, 60);
    if (!check.valid) {
      setNameError(check.error);
      return;
    }

    setSaving(true);
    try {
      await updateMultipleSettings({
        profile_name: name.trim(),
        profile_email: email.trim(),
        profile_phone: phone.trim(),
        profile_bio: bio.trim(),
        profile_photo_uri: photoUri ?? '',
        currency,
      });
      Alert.alert('Profile Updated', 'Your profile and currency preference have been saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <AppHeader title="Profile" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Card style={styles.photoCard}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatarPlaceholder, { backgroundColor: palette.primarySoft }]}>
              <User size={40} color={palette.primaryDark} />
            </View>
          )}
          <View style={styles.photoActions}>
            <PrimaryButton
              title="Choose Photo"
              variant="secondary"
              icon={<ImageIcon size={15} color={palette.text} />}
              onPress={() => pickPhoto('gallery')}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title="Camera"
              variant="secondary"
              icon={<Camera size={15} color={palette.text} />}
              onPress={() => pickPhoto('camera')}
              style={{ flex: 1 }}
            />
          </View>
          {photoUri && (
            <Pressable onPress={() => setPhotoUri(null)}>
              <Text style={[Typography.caption, { color: palette.expense }]}>Remove Photo</Text>
            </Pressable>
          )}
        </Card>

        <Card>
          <FormField
            label="Full Name"
            value={name}
            onChangeText={(t) => {
              setName(t);
              setNameError(undefined);
            }}
            error={nameError}
          />
          <FormField
            label="Email (Optional)"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />
          <FormField
            label="Phone (Optional)"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
          <FormField
            label="Bio / Financial Motto (Optional)"
            value={bio}
            onChangeText={setBio}
            placeholder="Saving smart every month"
          />
        </Card>

        <Card style={{ gap: Spacing.sm }}>
          <Text style={[Typography.caption, { color: palette.textSecondary }]}>
            Display Currency (Does not alter stored historical amounts)
          </Text>
          <View style={styles.currencyWrap}>
            {CURRENCIES.map((c) => {
              const selected = currency === c.code;
              return (
                <Pressable
                  key={c.code}
                  onPress={() => setCurrency(c.code)}
                  style={[
                    styles.currChip,
                    {
                      backgroundColor: selected ? palette.primarySoft : palette.surfaceMuted,
                      borderColor: selected ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text style={[Typography.caption, { color: selected ? palette.primaryDark : palette.text }]}>
                    {c.symbol} {c.code}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <PrimaryButton title="Save Profile" loading={saving} onPress={handleSave} />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  photoCard: {
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
  },
  avatarPlaceholder: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    width: '100%',
  },
  currencyWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  currChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
});
