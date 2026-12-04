import { Bell, BellOff, Plus, Trash2, X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import {
  AppHeader,
  Card,
  EmptyState,
  FormField,
  LoadingView,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { useApp } from '@/context/AppContext';
import { reminderRepository } from '@/database/repositories/reminderRepository';
import { settingsRepository } from '@/database/repositories/settingsRepository';
import { notificationService } from '@/services/notificationService';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import {
  NotificationSetting,
  NotificationSettingType,
  Reminder,
  ReminderFrequency,
  ReminderType,
} from '@/types';
import { formatCurrency } from '@/utils/currency';
import { formatDisplayDate, todayDateString } from '@/utils/date';
import { validateAmountInput, validateDate, validateRequiredText } from '@/utils/validation';

const SETTING_LABELS: Record<NotificationSettingType, { title: string; desc: string }> = {
  daily_expense_reminder: {
    title: 'Daily Expense Reminder',
    desc: "Remind me each day if I haven't logged expenses",
  },
  budget_alerts: {
    title: 'Budget Limit Alerts',
    desc: 'Notify when spending crosses configured budget thresholds',
  },
  recurring_payments: {
    title: 'Recurring Payment Reminders',
    desc: 'Alerts for scheduled repeating payments',
  },
  upcoming_bills: {
    title: 'Upcoming Bill Reminders',
    desc: 'Advance reminders for electricity, internet & utility bills',
  },
  subscriptions: {
    title: 'Subscription Renewals',
    desc: 'Alerts before recurring subscriptions renew',
  },
  savings_goals: {
    title: 'Savings Goal Alerts',
    desc: 'Celebrate when you reach a savings goal milestone',
  },
  weekly_summary: {
    title: 'Weekly Spending Summary',
    desc: 'Weekly digest of income, expenses & daily averages',
  },
  monthly_summary: {
    title: 'Monthly Financial Summary',
    desc: 'Monthly recap of spending, savings & budgets',
  },
};

const REMINDER_TYPES: { key: ReminderType; label: string }[] = [
  { key: 'upcoming_bill', label: 'Upcoming Bill' },
  { key: 'recurring_payment', label: 'Recurring Payment' },
  { key: 'subscription', label: 'Subscription' },
  { key: 'savings_goal', label: 'Savings Reminder' },
  { key: 'custom', label: 'Custom' },
];

const FREQUENCIES: ReminderFrequency[] = ['once', 'daily', 'weekly', 'monthly', 'yearly'];

export default function NotificationsScreen() {
  const { palette, settings, dataVersion, invalidateData } = useApp();
  const [permStatus, setPermStatus] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [notifSettings, setNotifSettings] = useState<NotificationSetting[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Reminder Modal
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [rType, setRType] = useState<ReminderType>('upcoming_bill');
  const [frequency, setFrequency] = useState<ReminderFrequency>('monthly');
  const [amountStr, setAmountStr] = useState('');
  const [dateStr, setDateStr] = useState(todayDateString());
  const [timeStr, setTimeStr] = useState('09:00');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | undefined>();

  useEffect(() => {
    let active = true;
    (async () => {
      const [perm, ns, rems] = await Promise.all([
        notificationService.getPermissionStatus(),
        settingsRepository.getNotificationSettings(),
        reminderRepository.getAll(),
      ]);
      if (!active) return;
      setPermStatus(perm);
      setNotifSettings(ns);
      setReminders(rems);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [dataVersion]);

  const handleRequestPermissions = async () => {
    const granted = await notificationService.requestPermissions();
    const status = await notificationService.getPermissionStatus();
    setPermStatus(status);
    if (granted) {
      await notificationService.syncSystemSchedules(notifSettings);
      Alert.alert('Notifications Enabled', 'PocketWallet can now deliver scheduled reminders.');
    } else {
      Alert.alert(
        'Permission Denied',
        'Notification permission is currently disabled. You can enable it in Android App Settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ],
      );
    }
  };

  const handleToggleSetting = async (item: NotificationSetting, nextVal: boolean) => {
    await settingsRepository.updateNotificationSetting(item.type, { enabled: nextVal });
    const updated = await settingsRepository.getNotificationSettings();
    setNotifSettings(updated);
    await notificationService.syncSystemSchedules(updated);
  };

  const handleUpdateTime = async (item: NotificationSetting, hhmm: string) => {
    await settingsRepository.updateNotificationSetting(item.type, { preferredTime: hhmm });
    const updated = await settingsRepository.getNotificationSettings();
    setNotifSettings(updated);
    await notificationService.syncSystemSchedules(updated);
  };

  const handleCreateReminder = async () => {
    const titleCheck = validateRequiredText(title, 'Reminder title', 1, 80);
    if (!titleCheck.valid) {
      setFormError(titleCheck.error);
      return;
    }
    const dateCheck = validateDate(dateStr);
    if (!dateCheck.valid) {
      setFormError(dateCheck.error);
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(timeStr.trim())) {
      setFormError('Time must be in HH:mm format (e.g. 09:00).');
      return;
    }

    let amountMinor: number | null = null;
    if (amountStr.trim()) {
      const amtCheck = validateAmountInput(amountStr, settings.currency, { allowZero: false });
      if (!amtCheck.valid) {
        setFormError(amtCheck.error);
        return;
      }
      amountMinor = amtCheck.amountMinor ?? null;
    }

    const created = await reminderRepository.create({
      title,
      type: rType,
      frequency,
      amountMinor,
      scheduledDate: dateStr.trim(),
      scheduledTime: timeStr.trim(),
      notes,
      isEnabled: true,
    });

    await notificationService.scheduleReminder(created);
    setShowModal(false);
    setTitle('');
    setAmountStr('');
    setNotes('');
    setFormError(undefined);
    invalidateData();
  };

  const handleToggleReminder = async (rem: Reminder, enabled: boolean) => {
    if (!enabled) {
      await notificationService.cancelNotification(rem.notificationId);
      await reminderRepository.update(rem.id, { isEnabled: false, notificationId: null });
    } else {
      const updated = await reminderRepository.update(rem.id, { isEnabled: true });
      await notificationService.scheduleReminder(updated);
    }
    invalidateData();
  };

  const handleDeleteReminder = async (rem: Reminder) => {
    await notificationService.cancelNotification(rem.notificationId);
    await reminderRepository.delete(rem.id);
    invalidateData();
  };

  return (
    <ScreenContainer>
      <AppHeader
        title="Notifications & Reminders"
        rightElement={
          <Pressable
            onPress={() => setShowModal(true)}
            style={[styles.addBtn, { backgroundColor: palette.primary }]}>
            <Plus size={16} color={palette.primaryText} />
            <Text style={[Typography.caption, { color: palette.primaryText }]}>Reminder</Text>
          </Pressable>
        }
      />

      {loading ? (
        <LoadingView />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Permission Banner */}
          <Card
            style={{
              backgroundColor:
                permStatus === 'granted' ? palette.primarySoft : palette.warningSoft,
            }}>
            <View style={styles.permRow}>
              {permStatus === 'granted' ? (
                <Bell size={22} color={palette.primaryDark} />
              ) : (
                <BellOff size={22} color={palette.warning} />
              )}
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    Typography.bodyBold,
                    { color: permStatus === 'granted' ? palette.primaryDark : palette.warning },
                  ]}>
                  {permStatus === 'granted'
                    ? 'Notifications Active'
                    : 'Notifications Permission Needed'}
                </Text>
                <Text
                  style={[
                    Typography.caption,
                    { color: permStatus === 'granted' ? palette.primaryDark : palette.textSecondary },
                  ]}>
                  {permStatus === 'granted'
                    ? 'Scheduled local alerts and reminders are enabled on this device.'
                    : 'Allow notifications to receive daily reminders, bill alerts, and budget warnings.'}
                </Text>
              </View>
            </View>
            {permStatus !== 'granted' && (
              <PrimaryButton
                title="Enable Notifications"
                onPress={handleRequestPermissions}
                style={{ marginTop: Spacing.md }}
              />
            )}
          </Card>

          {/* System Notification Types */}
          <View style={{ gap: Spacing.sm }}>
            <Text style={[Typography.h3, { color: palette.text }]}>
              Alert Preferences
            </Text>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              {notifSettings.map((ns, idx) => {
                const meta = SETTING_LABELS[ns.type];
                const isLast = idx === notifSettings.length - 1;
                return (
                  <View
                    key={ns.id}
                    style={[
                      styles.settingRow,
                      !isLast && { borderBottomWidth: 1, borderBottomColor: palette.borderSubtle },
                    ]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[Typography.bodyBold, { color: palette.text }]}>
                        {meta.title}
                      </Text>
                      <Text style={[Typography.micro, { color: palette.textSecondary }]}>
                        {meta.desc}
                      </Text>
                      {ns.enabled &&
                        (ns.type === 'daily_expense_reminder' ||
                          ns.type === 'weekly_summary' ||
                          ns.type === 'monthly_summary') && (
                          <View style={styles.timeChipsRow}>
                            {['09:00', '18:00', '20:30', '21:30'].map((tm) => (
                              <Pressable
                                key={tm}
                                onPress={() => handleUpdateTime(ns, tm)}
                                style={[
                                  styles.timePill,
                                  {
                                    backgroundColor:
                                      ns.preferredTime === tm
                                        ? palette.primarySoft
                                        : palette.surfaceMuted,
                                  },
                                ]}>
                                <Text
                                  style={[
                                    Typography.micro,
                                    {
                                      color:
                                        ns.preferredTime === tm
                                          ? palette.primaryDark
                                          : palette.textSecondary,
                                    },
                                  ]}>
                                  {tm}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        )}
                    </View>
                    <Switch
                      value={ns.enabled}
                      onValueChange={(v) => handleToggleSetting(ns, v)}
                      trackColor={{ true: palette.primary }}
                    />
                  </View>
                );
              })}
            </Card>
          </View>

          {/* Custom & Scheduled Reminders */}
          <View style={{ gap: Spacing.sm }}>
            <Text style={[Typography.h3, { color: palette.text }]}>
              Scheduled Bills, Subscriptions & Reminders
            </Text>
            {reminders.length === 0 ? (
              <EmptyState
                title="No custom reminders"
                message="Add upcoming bills, rent, subscriptions, or custom reminders."
                actionLabel="Add Reminder"
                onAction={() => setShowModal(true)}
              />
            ) : (
              reminders.map((rem) => (
                <Card key={rem.id}>
                  <View style={styles.remRow}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[Typography.bodyBold, { color: palette.text }]}>
                        {rem.title}
                      </Text>
                      <Text style={[Typography.micro, { color: palette.textSecondary }]}>
                        {rem.type.replace('_', ' ').toUpperCase()} • {rem.frequency.toUpperCase()} •{' '}
                        {formatDisplayDate(rem.scheduledDate, settings.dateFormat)} at{' '}
                        {rem.scheduledTime}
                      </Text>
                      {rem.amountMinor !== null ? (
                        <Text style={[Typography.caption, { color: palette.primary }]}>
                          Amount: {formatCurrency(rem.amountMinor, settings.currency)}
                        </Text>
                      ) : null}
                    </View>
                    <Switch
                      value={rem.isEnabled}
                      onValueChange={(v) => handleToggleReminder(rem, v)}
                      trackColor={{ true: palette.primary }}
                    />
                    <Pressable onPress={() => handleDeleteReminder(rem)} hitSlop={8}>
                      <Trash2 size={17} color={palette.expense} />
                    </Pressable>
                  </View>
                </Card>
              ))
            )}
          </View>
        </ScrollView>
      )}

      {/* Add Reminder Modal */}
      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <View style={[styles.modalOverlay, { backgroundColor: palette.overlay }]}>
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={styles.sheetHeader}>
              <Text style={[Typography.h2, { color: palette.text }]}>New Reminder</Text>
              <Pressable onPress={() => setShowModal(false)}>
                <X size={22} color={palette.textSecondary} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.md }}>
              <FormField
                label="Title"
                placeholder="e.g. Electricity Bill, Internet Renewal"
                value={title}
                onChangeText={(t) => {
                  setTitle(t);
                  setFormError(undefined);
                }}
              />

              <Text style={[Typography.caption, { color: palette.textSecondary }]}>Type</Text>
              <View style={styles.chipsWrap}>
                {REMINDER_TYPES.map((rt) => (
                  <Pressable
                    key={rt.key}
                    onPress={() => setRType(rt.key)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: rType === rt.key ? palette.primarySoft : palette.surfaceMuted,
                        borderColor: rType === rt.key ? palette.primary : palette.border,
                      },
                    ]}>
                    <Text style={[Typography.micro, { color: palette.text }]}>{rt.label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[Typography.caption, { color: palette.textSecondary }]}>Frequency</Text>
              <View style={styles.chipsWrap}>
                {FREQUENCIES.map((f) => (
                  <Pressable
                    key={f}
                    onPress={() => setFrequency(f)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: frequency === f ? palette.primarySoft : palette.surfaceMuted,
                        borderColor: frequency === f ? palette.primary : palette.border,
                      },
                    ]}>
                    <Text style={[Typography.micro, { color: palette.text }]}>
                      {f.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: Spacing.md }}>
                <View style={{ flex: 1.2 }}>
                  <FormField
                    label="Date (YYYY-MM-DD)"
                    value={dateStr}
                    onChangeText={setDateStr}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FormField
                    label="Time (HH:mm)"
                    value={timeStr}
                    onChangeText={setTimeStr}
                    placeholder="09:00"
                  />
                </View>
              </View>

              <FormField
                label="Amount (Optional)"
                keyboardType="decimal-pad"
                placeholder="1500"
                value={amountStr}
                onChangeText={setAmountStr}
              />

              <FormField
                label="Notes (Optional)"
                placeholder="Reminder message"
                value={notes}
                onChangeText={setNotes}
              />

              {formError ? (
                <Text style={[Typography.caption, { color: palette.expense }]}>{formError}</Text>
              ) : null}

              <PrimaryButton title="Save & Schedule" onPress={handleCreateReminder} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  timeChipsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  timePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  remRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    padding: Spacing.xl,
    maxHeight: '88%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
});
