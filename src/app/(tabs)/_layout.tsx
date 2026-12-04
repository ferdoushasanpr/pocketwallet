import { Tabs, router } from 'expo-router';
import {
  ArrowLeftRight,
  Home,
  LayoutGrid,
  PieChart,
  Plus,
  Wallet,
} from 'lucide-react-native';
import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '@/context/AppContext';

export default function TabsLayout() {
  const { palette } = useApp();
  const insets = useSafeAreaInsets();
  const tabBarHeight = 62 + Math.max(insets.bottom, 6);

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: palette.tabActive,
          tabBarInactiveTintColor: palette.tabInactive,
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '600',
            marginBottom: Platform.OS === 'android' ? 6 : 2,
          },
          tabBarStyle: {
            backgroundColor: palette.tabBarBg,
            borderTopColor: palette.tabBarBorder,
            borderTopWidth: 1,
            height: tabBarHeight,
            paddingTop: 6,
            paddingBottom: Math.max(insets.bottom, 6),
          },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => <Home size={size - 1} color={color} />,
          }}
        />
        <Tabs.Screen
          name="transactions"
          options={{
            title: 'Transactions',
            tabBarIcon: ({ color, size }) => (
              <ArrowLeftRight size={size - 1} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="accounts"
          options={{
            title: 'Accounts',
            tabBarIcon: ({ color, size }) => <Wallet size={size - 1} color={color} />,
          }}
        />
        <Tabs.Screen
          name="budgets"
          options={{
            title: 'Budgets',
            tabBarIcon: ({ color, size }) => <PieChart size={size - 1} color={color} />,
          }}
        />
        <Tabs.Screen
          name="more"
          options={{
            title: 'More',
            tabBarIcon: ({ color, size }) => (
              <LayoutGrid size={size - 1} color={color} />
            ),
          }}
        />
      </Tabs>

      {/* Prominent Add Transaction Floating Action Button */}
      <Pressable
        accessibilityLabel="Add Transaction"
        onPress={() => router.push('/transaction/add')}
        style={({ pressed }) => [
          styles.fab,
          {
            bottom: tabBarHeight + 14,
            backgroundColor: palette.primary,
            shadowColor: palette.shadowColor,
          },
          pressed && { transform: [{ scale: 0.94 }], opacity: 0.92 },
        ]}>
        <Plus size={26} color={palette.primaryText} strokeWidth={2.6} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },
});
