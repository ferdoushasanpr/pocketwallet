import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  type NotificationTriggerInput,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';

import { reminderRepository } from '@/database/repositories/reminderRepository';
import { NotificationSetting, Reminder } from '@/types';
import { parseLocalDate } from '@/utils/date';

const ANDROID_CHANNEL_ID = 'pocketwallet-reminders';

const SYSTEM_TAG_PREFIX = 'pw_sys_';

export function configureNotificationsHandler(): void {
  if (Platform.OS === 'web') return;
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

function parseTimeString(hhmm: string): { hour: number; minute: number } {
  const [hRaw, mRaw] = hhmm.split(':');
  const hour = Math.min(23, Math.max(0, parseInt(hRaw ?? '9', 10) || 0));
  const minute = Math.min(59, Math.max(0, parseInt(mRaw ?? '0', 10) || 0));
  return { hour, minute };
}

export const notificationService = {
  async ensureChannel(): Promise<void> {
    if (Platform.OS !== 'android') return;
    await setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'PocketWallet Reminders & Alerts',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 150, 200],
      lightColor: '#65A30D',
    });
  },

  async getPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
    if (Platform.OS === 'web') return 'denied';
    const perms = await getPermissionsAsync();
    if (perms.granted) return 'granted';
    return perms.canAskAgain ? 'undetermined' : 'denied';
  },

  async requestPermissions(): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    await this.ensureChannel();
    const existing = await getPermissionsAsync();
    if (existing.granted) return true;
    const requested = await requestPermissionsAsync();
    return requested.granted;
  },

  async sendImmediateAlert(
    title: string,
    body: string,
    data?: Record<string, string>,
  ): Promise<string | null> {
    if (Platform.OS === 'web') return null;
    const status = await this.getPermissionStatus();
    if (status !== 'granted') return null;
    await this.ensureChannel();

    return scheduleNotificationAsync({
      content: {
        title,
        body,
        data: data ?? {},
        sound: true,
      },
      trigger: null,
    });
  },

  async scheduleReminder(reminder: Reminder): Promise<string | null> {
    if (Platform.OS === 'web' || !reminder.isEnabled) return null;
    const status = await this.getPermissionStatus();
    if (status !== 'granted') return null;
    await this.ensureChannel();

    if (reminder.notificationId) {
      await this.cancelNotification(reminder.notificationId);
    }

    const { hour, minute } = parseTimeString(reminder.scheduledTime);
    const dt = parseLocalDate(reminder.scheduledDate);
    let trigger: NotificationTriggerInput;

    switch (reminder.frequency) {
      case 'daily':
        trigger = {
          type: SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: ANDROID_CHANNEL_ID,
        };
        break;
      case 'weekly': {
        // Expo weekday: 1=Sunday .. 7=Saturday
        const jsDay = reminder.dayOfWeek ?? dt.getDay();
        trigger = {
          type: SchedulableTriggerInputTypes.WEEKLY,
          weekday: jsDay + 1,
          hour,
          minute,
          channelId: ANDROID_CHANNEL_ID,
        };
        break;
      }
      case 'monthly': {
        const day = reminder.dayOfMonth ?? dt.getDate();
        trigger = {
          type: SchedulableTriggerInputTypes.MONTHLY,
          day: Math.min(28, Math.max(1, day)),
          hour,
          minute,
          channelId: ANDROID_CHANNEL_ID,
        };
        break;
      }
      case 'yearly':
        trigger = {
          type: SchedulableTriggerInputTypes.YEARLY,
          month: dt.getMonth() + 1,
          day: dt.getDate(),
          hour,
          minute,
          channelId: ANDROID_CHANNEL_ID,
        };
        break;
      case 'once':
      default: {
        const target = new Date(
          dt.getFullYear(),
          dt.getMonth(),
          dt.getDate(),
          hour,
          minute,
          0,
          0,
        );
        if (target.getTime() <= Date.now()) {
          return null;
        }
        trigger = {
          type: SchedulableTriggerInputTypes.DATE,
          date: target,
          channelId: ANDROID_CHANNEL_ID,
        };
        break;
      }
    }

    const id = await scheduleNotificationAsync({
      content: {
        title: reminder.title,
        body: reminder.notes || 'PocketWallet scheduled financial reminder.',
        data: { reminderId: reminder.id, type: reminder.type },
        sound: true,
      },
      trigger,
    });

    await reminderRepository.update(reminder.id, { notificationId: id });
    return id;
  },

  async cancelNotification(notificationId: string | null): Promise<void> {
    if (Platform.OS === 'web' || !notificationId) return;
    try {
      await cancelScheduledNotificationAsync(notificationId);
    } catch {
      // Ignore if already fired or missing
    }
  },

  async syncSystemSchedules(settings: NotificationSetting[]): Promise<void> {
    if (Platform.OS === 'web') return;
    const status = await this.getPermissionStatus();
    if (status !== 'granted') return;
    await this.ensureChannel();

    // Cancel existing system scheduled notifications before rescheduling
    const allScheduled = await getAllScheduledNotificationsAsync();
    for (const req of allScheduled) {
      const tag = req.content.data?.systemTag;
      if (typeof tag === 'string' && tag.startsWith(SYSTEM_TAG_PREFIX)) {
        await cancelScheduledNotificationAsync(req.identifier);
      }
    }

    const byType = new Map(settings.map((s) => [s.type, s]));

    const daily = byType.get('daily_expense_reminder');
    if (daily?.enabled) {
      const { hour, minute } = parseTimeString(daily.preferredTime);
      await scheduleNotificationAsync({
        content: {
          title: 'Daily Expense Check-in',
          body: "Don't forget to record today's expenses in PocketWallet.",
          data: { systemTag: `${SYSTEM_TAG_PREFIX}daily` },
          sound: true,
        },
        trigger: {
          type: SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
          channelId: ANDROID_CHANNEL_ID,
        },
      });
    }

    const weekly = byType.get('weekly_summary');
    if (weekly?.enabled) {
      const { hour, minute } = parseTimeString(weekly.preferredTime);
      await scheduleNotificationAsync({
        content: {
          title: 'Weekly Spending Summary',
          body: 'Tap to review your weekly income, expenses, and daily averages.',
          data: { systemTag: `${SYSTEM_TAG_PREFIX}weekly` },
          sound: true,
        },
        trigger: {
          type: SchedulableTriggerInputTypes.WEEKLY,
          weekday: 1, // Sunday evening summary
          hour,
          minute,
          channelId: ANDROID_CHANNEL_ID,
        },
      });
    }

    const monthly = byType.get('monthly_summary');
    if (monthly?.enabled) {
      const { hour, minute } = parseTimeString(monthly.preferredTime);
      await scheduleNotificationAsync({
        content: {
          title: 'Monthly Financial Summary',
          body: 'Your monthly spending report and budget review are ready in PocketWallet.',
          data: { systemTag: `${SYSTEM_TAG_PREFIX}monthly` },
          sound: true,
        },
        trigger: {
          type: SchedulableTriggerInputTypes.MONTHLY,
          day: 1,
          hour,
          minute,
          channelId: ANDROID_CHANNEL_ID,
        },
      });
    }
  },
};
