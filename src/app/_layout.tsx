import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LockScreen } from '@/components/auth/LockScreen';
import { OnboardingFlow } from '@/components/auth/OnboardingFlow';
import { LoadingView } from '@/components/common/Primitives';
import { AppProvider, useApp } from '@/context/AppContext';
import { Typography } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { ready, initError, settings, isLocked, isDark, palette } = useApp();

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  if (!ready) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <LoadingView message="Initializing PocketWallet..." />
      </View>
    );
  }

  if (initError) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background, padding: 24 }]}>
        <Text style={[Typography.h2, { color: palette.expense }]}>Database Error</Text>
        <Text style={[Typography.body, { color: palette.textSecondary, marginTop: 8, textAlign: 'center' }]}>
          {initError}
        </Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {!settings.onboardingCompleted ? (
        <OnboardingFlow />
      ) : isLocked ? (
        <LockScreen />
      ) : (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: palette.background },
            animation: 'slide_from_right',
          }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="transaction/add" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="transaction/edit/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="transaction/[id]" />
          <Stack.Screen name="transfer/index" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="account/form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="account/[id]" />
          <Stack.Screen name="budget/form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="budget/[id]" />
          <Stack.Screen name="savings/index" />
          <Stack.Screen name="savings/form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="savings/[id]" />
          <Stack.Screen name="reports/index" />
          <Stack.Screen name="calendar/index" />
          <Stack.Screen name="categories/index" />
          <Stack.Screen name="categories/[id]" />
          <Stack.Screen name="notifications/index" />
          <Stack.Screen name="profile/index" />
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/security" />
          <Stack.Screen name="settings/backup" />
          <Stack.Screen name="settings/export" />
        </Stack>
      )}
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          <RootNavigator />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
