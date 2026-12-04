import { router } from 'expo-router';
import {
  BarChart3,
  Bell,
  CalendarDays,
  ChevronRight,
  DatabaseBackup,
  FileSpreadsheet,
  PiggyBank,
  Settings,
  Shield,
  Tags,
  User,
} from 'lucide-react-native';
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, ScreenContainer } from '@/components/common/Primitives';
import { useApp } from '@/context/AppContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';

interface MenuItem {
  title: string;
  subtitle: string;
  route: string;
  color: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}

export default function MoreScreen() {
  const { palette, settings } = useApp();

  const sections: { title: string; items: MenuItem[] }[] = [
    {
      title: 'Financial Tools',
      items: [
        {
          title: 'Reports & Analytics',
          subtitle: 'Charts, weekly insights & spending predictions',
          route: '/reports',
          color: palette.primary,
          icon: BarChart3,
        },
        {
          title: 'Savings Goals',
          subtitle: 'Emergency funds, targets & contribution history',
          route: '/savings',
          color: '#10B981',
          icon: PiggyBank,
        },
        {
          title: 'Financial Calendar',
          subtitle: 'Monthly & weekly daily activity tracker',
          route: '/calendar',
          color: '#0EA5E9',
          icon: CalendarDays,
        },
        {
          title: 'Categories',
          subtitle: 'Manage expense & income categories',
          route: '/categories',
          color: '#8B5CF6',
          icon: Tags,
        },
      ],
    },
    {
      title: 'Account & Preferences',
      items: [
        {
          title: 'Notifications & Reminders',
          subtitle: 'Daily alerts, bills, subscriptions & summaries',
          route: '/notifications',
          color: '#F59E0B',
          icon: Bell,
        },
        {
          title: 'Profile',
          subtitle: 'Personal info, photo & currency',
          route: '/profile',
          color: '#EC4899',
          icon: User,
        },
        {
          title: 'Settings',
          subtitle: 'Theme, currency, date format & week start',
          route: '/settings',
          color: '#64748B',
          icon: Settings,
        },
      ],
    },
    {
      title: 'Data & Security',
      items: [
        {
          title: 'Privacy & Security',
          subtitle: settings.pinEnabled ? 'PIN Lock enabled' : 'Configure PIN & biometrics',
          route: '/settings/security',
          color: '#16A34A',
          icon: Shield,
        },
        {
          title: 'Backup & Restore',
          subtitle: 'Create verified backups or restore data',
          route: '/settings/backup',
          color: '#2563EB',
          icon: DatabaseBackup,
        },
        {
          title: 'Export Data (CSV & PDF)',
          subtitle: 'Share statements and formatted reports',
          route: '/settings/export',
          color: '#E11D48',
          icon: FileSpreadsheet,
        },
      ],
    },
  ];

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[Typography.h1, { color: palette.text }]}>More</Text>

        {/* Profile Banner */}
        <Card onPress={() => router.push('/profile')}>
          <View style={styles.profileBanner}>
            {settings.profilePhotoUri ? (
              <Image source={{ uri: settings.profilePhotoUri }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatarPlaceholder, { backgroundColor: palette.primarySoft }]}>
                <User size={24} color={palette.primaryDark} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={[Typography.h3, { color: palette.text }]} numberOfLines={1}>
                {settings.profileName || 'PocketWallet User'}
              </Text>
              <Text style={[Typography.caption, { color: palette.textSecondary }]} numberOfLines={1}>
                {settings.profileEmail || `Currency: ${settings.currency} • Offline Mode`}
              </Text>
            </View>
            <ChevronRight size={20} color={palette.textMuted} />
          </View>
        </Card>

        {sections.map((sec) => (
          <View key={sec.title} style={{ gap: Spacing.sm }}>
            <Text style={[Typography.caption, { color: palette.textSecondary, marginLeft: 4 }]}>
              {sec.title}
            </Text>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              {sec.items.map((item, idx) => {
                const IconComp = item.icon;
                const isLast = idx === sec.items.length - 1;
                return (
                  <Pressable
                    key={item.route}
                    onPress={() => router.push(item.route as never)}
                    style={({ pressed }) => [
                      styles.menuRow,
                      !isLast && { borderBottomWidth: 1, borderBottomColor: palette.borderSubtle },
                      pressed && { backgroundColor: palette.surfaceMuted },
                    ]}>
                    <View style={[styles.iconBox, { backgroundColor: `${item.color}1C` }]}>
                      <IconComp size={19} color={item.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[Typography.bodyBold, { color: palette.text }]}>
                        {item.title}
                      </Text>
                      <Text style={[Typography.micro, { color: palette.textSecondary }]}>
                        {item.subtitle}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={palette.textMuted} />
                  </Pressable>
                );
              })}
            </Card>
          </View>
        ))}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: Spacing.lg,
    paddingBottom: 100,
    gap: Spacing.lg,
  },
  profileBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  avatarPlaceholder: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
