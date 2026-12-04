import { router } from 'expo-router';
import { Bell, ChevronRight, DatabaseBackup, FileSpreadsheet, Shield } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  AppHeader,
  Card,
  ScreenContainer,
} from '@/components/common/Primitives';
import { CURRENCIES } from '@/constants/currencies';
import { useApp } from '@/context/AppContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { DateFormatPreference, FirstDayOfWeek, ThemePreference } from '@/types';

const THEMES: { key: ThemePreference; label: string }[] = [
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
  { key: 'system', label: 'System' },
];

const DATE_FORMATS: DateFormatPreference[] = [
  'DD/MM/YYYY',
  'MM/DD/YYYY',
  'YYYY-MM-DD',
  'DD MMM YYYY',
];

const WEEK_STARTS: { value: FirstDayOfWeek; label: string }[] = [
  { value: 6, label: 'Saturday' },
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
];

export default function SettingsScreen() {
  const { palette, settings, updateSetting } = useApp();

  return (
    <ScreenContainer>
      <AppHeader title="Settings" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Appearance */}
        <Card style={{ gap: Spacing.md }}>
          <Text style={[Typography.h3, { color: palette.text }]}>Appearance</Text>
          <View style={[styles.segBar, { backgroundColor: palette.surfaceMuted }]}>
            {THEMES.map((t) => {
              const active = settings.theme === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => updateSetting('theme', t.key)}
                  style={[styles.segBtn, active && { backgroundColor: palette.primary }]}>
                  <Text
                    style={[
                      Typography.caption,
                      { color: active ? palette.primaryText : palette.textSecondary },
                    ]}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {/* Financial Preferences */}
        <Card style={{ gap: Spacing.md }}>
          <Text style={[Typography.h3, { color: palette.text }]}>Financial Preferences</Text>

          <Text style={[Typography.caption, { color: palette.textSecondary }]}>
            Default Currency (updates display formatting without altering historical records)
          </Text>
          <View style={styles.wrapRow}>
            {CURRENCIES.map((c) => {
              const active = settings.currency === c.code;
              return (
                <Pressable
                  key={c.code}
                  onPress={() => updateSetting('currency', c.code)}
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
                    {c.symbol} {c.code}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[Typography.caption, { color: palette.textSecondary, marginTop: 4 }]}>
            Date Format
          </Text>
          <View style={styles.wrapRow}>
            {DATE_FORMATS.map((fmt) => {
              const active = settings.dateFormat === fmt;
              return (
                <Pressable
                  key={fmt}
                  onPress={() => updateSetting('date_format', fmt)}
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
                    {fmt}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[Typography.caption, { color: palette.textSecondary, marginTop: 4 }]}>
            First Day of Week
          </Text>
          <View style={styles.wrapRow}>
            {WEEK_STARTS.map((ws) => {
              const active = settings.firstDayOfWeek === ws.value;
              return (
                <Pressable
                  key={ws.value}
                  onPress={() => updateSetting('first_day_of_week', String(ws.value))}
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
                    {ws.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {/* Sub-modules */}
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {[
            {
              title: 'Notifications & Reminders',
              sub: 'Schedules, budget alerts & bill reminders',
              route: '/notifications',
              icon: Bell,
              color: '#F59E0B',
            },
            {
              title: 'Privacy & Security',
              sub: 'PIN Lock & Biometric Authentication',
              route: '/settings/security',
              icon: Shield,
              color: '#16A34A',
            },
            {
              title: 'Backup & Restore',
              sub: 'Local database backup & integrity check',
              route: '/settings/backup',
              icon: DatabaseBackup,
              color: '#2563EB',
            },
            {
              title: 'Export Data (CSV & PDF)',
              sub: 'Share formatted financial statements',
              route: '/settings/export',
              icon: FileSpreadsheet,
              color: '#E11D48',
            },
          ].map((item, idx, arr) => {
            const IconComp = item.icon;
            return (
              <Pressable
                key={item.route}
                onPress={() => router.push(item.route as never)}
                style={[
                  styles.navRow,
                  idx < arr.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: palette.borderSubtle,
                  },
                ]}>
                <View style={[styles.iconBox, { backgroundColor: `${item.color}1C` }]}>
                  <IconComp size={18} color={item.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[Typography.bodyBold, { color: palette.text }]}>{item.title}</Text>
                  <Text style={[Typography.micro, { color: palette.textSecondary }]}>
                    {item.sub}
                  </Text>
                </View>
                <ChevronRight size={18} color={palette.textMuted} />
              </Pressable>
            );
          })}
        </Card>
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
  segBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radii.lg,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: Radii.md,
  },
  wrapRow: {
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
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
