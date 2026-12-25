import { router } from "expo-router";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Plus,
  User,
  Wallet,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { TransactionRow } from "@/components/cards/TransactionRow";
import { InteractiveBarChart } from "@/components/charts/InteractiveBarChart";
import { InteractiveLineChart } from "@/components/charts/InteractiveLineChart";
import { InteractivePieChart } from "@/components/charts/InteractivePieChart";
import {
  Card,
  EmptyState,
  LoadingView,
  ScreenContainer,
} from "@/components/common/Primitives";
import { useApp } from "@/context/AppContext";
import {
  analyticsService,
  DashboardPeriod,
  DashboardSummary,
} from "@/services/analyticsService";
import { Radii, Spacing, Typography } from "@/theme/tokens";
import { formatCurrency } from "@/utils/currency";

const PERIODS: { key: DashboardPeriod; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "week", label: "This Week" },
  { key: "last_30_days", label: "Last 30 Days" },
  { key: "month", label: "This Month" },
  { key: "year", label: "This Year" },
  { key: "all", label: "All Time" },
];

export default function HomeScreen() {
  const { palette, settings, dataVersion } = useApp();
  const [period, setPeriod] = useState<DashboardPeriod>("last_30_days");
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await analyticsService.getDashboardSummary(
          period,
          settings.firstDayOfWeek,
        );
        if (!active) return;
        setSummary(data);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [period, settings.firstDayOfWeek, dataVersion]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const data = await analyticsService.getDashboardSummary(
        period,
        settings.firstDayOfWeek,
      );
      setSummary(data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  if (loading && !summary) {
    return (
      <ScreenContainer>
        <LoadingView message="Loading your financial dashboard..." />
      </ScreenContainer>
    );
  }

  const data = summary!;

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={palette.primary}
          />
        }
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.push("/profile")}
            style={styles.profileRow}
          >
            {settings.profilePhotoUri ? (
              <Image
                source={{ uri: settings.profilePhotoUri }}
                style={styles.avatar}
              />
            ) : (
              <View
                style={[
                  styles.avatarPlaceholder,
                  { backgroundColor: palette.primarySoft },
                ]}
              >
                <User size={20} color={palette.primaryDark} />
              </View>
            )}
            <View>
              <Text
                style={[Typography.caption, { color: palette.textSecondary }]}
              >
                PocketWallet
              </Text>
              <Text
                style={[Typography.h3, { color: palette.text }]}
                numberOfLines={1}
              >
                {settings.profileName || "Welcome Back"}
              </Text>
            </View>
          </Pressable>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push("/transfer")}
              style={[
                styles.iconBtn,
                { backgroundColor: palette.surfaceMuted },
              ]}
            >
              <ArrowLeftRight size={19} color={palette.text} />
            </Pressable>
            <Pressable
              onPress={() => router.push("/notifications")}
              style={[
                styles.iconBtn,
                { backgroundColor: palette.surfaceMuted },
              ]}
            >
              <Bell size={19} color={palette.text} />
            </Pressable>
          </View>
        </View>

        {/* Period Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.periodRow}
        >
          {PERIODS.map((p) => {
            const active = period === p.key;
            return (
              <Pressable
                key={p.key}
                onPress={() => setPeriod(p.key)}
                style={[
                  styles.periodChip,
                  {
                    backgroundColor: active ? palette.primary : palette.surface,
                    borderColor: active ? palette.primary : palette.border,
                  },
                ]}
              >
                <Text
                  style={[
                    Typography.caption,
                    {
                      color: active
                        ? palette.primaryText
                        : palette.textSecondary,
                    },
                  ]}
                >
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Total Balance Hero Card */}
        <Pressable
          onPress={() => router.push("/(tabs)/accounts")}
          style={({ pressed }) => [
            styles.heroCard,
            { backgroundColor: palette.primaryDark },
            pressed && { opacity: 0.94 },
          ]}
        >
          <View style={styles.heroTopRow}>
            <View style={styles.heroLabelRow}>
              <Wallet size={16} color="#ECFCCB" />
              <Text style={[Typography.caption, { color: "#ECFCCB" }]}>
                Total Balance
              </Text>
            </View>
            <View style={styles.heroTapBadge}>
              <Text style={[Typography.micro, { color: "#ECFCCB" }]}>
                Accounts →
              </Text>
            </View>
          </View>

          <Text style={[Typography.hero, { color: "#FFFFFF", marginTop: 6 }]}>
            {formatCurrency(data.totalBalanceMinor, settings.currency)}
          </Text>

          <View style={styles.heroMetaRow}>
            <View style={styles.heroMetaPill}>
              <Text style={[Typography.micro, { color: "#D9F99D" }]}>
                Today Spent
              </Text>
              <Text style={[Typography.bodyBold, { color: "#FFFFFF" }]}>
                {formatCurrency(data.todaySpendingMinor, settings.currency)}
              </Text>
            </View>
            <View style={styles.heroMetaDivider} />
            <View style={styles.heroMetaPill}>
              <Text style={[Typography.micro, { color: "#D9F99D" }]}>
                This Month
              </Text>
              <Text style={[Typography.bodyBold, { color: "#FFFFFF" }]}>
                {formatCurrency(data.monthSpendingMinor, settings.currency)}
              </Text>
            </View>
            <View style={styles.heroMetaDivider} />
            <Pressable
              onPress={() => router.push("/(tabs)/budgets")}
              style={styles.heroMetaPill}
            >
              <Text style={[Typography.micro, { color: "#D9F99D" }]}>
                Rem. Budget
              </Text>
              <Text style={[Typography.bodyBold, { color: "#FFFFFF" }]}>
                {data.remainingBudgetMinor !== null
                  ? formatCurrency(
                      data.remainingBudgetMinor,
                      settings.currency,
                      {
                        compact: true,
                      },
                    )
                  : "Not set"}
              </Text>
            </Pressable>
          </View>
        </Pressable>

        {/* Income vs Expenses Interactive KPI Pair */}
        <View style={styles.kpiPair}>
          <Card
            onPress={() => router.push("/(tabs)/transactions?type=income")}
            style={{ flex: 1 }}
          >
            <View style={styles.kpiHeader}>
              <View
                style={[
                  styles.kpiIcon,
                  { backgroundColor: palette.incomeSoft },
                ]}
              >
                <ArrowDownLeft size={17} color={palette.income} />
              </View>
              <Text
                style={[Typography.caption, { color: palette.textSecondary }]}
              >
                Income
              </Text>
            </View>
            <Text
              style={[Typography.h3, { color: palette.income, marginTop: 8 }]}
              numberOfLines={1}
            >
              {formatCurrency(data.periodIncomeMinor, settings.currency)}
            </Text>
          </Card>

          <Card
            onPress={() => router.push("/(tabs)/transactions?type=expense")}
            style={{ flex: 1 }}
          >
            <View style={styles.kpiHeader}>
              <View
                style={[
                  styles.kpiIcon,
                  { backgroundColor: palette.expenseSoft },
                ]}
              >
                <ArrowUpRight size={17} color={palette.expense} />
              </View>
              <Text
                style={[Typography.caption, { color: palette.textSecondary }]}
              >
                Expenses
              </Text>
            </View>
            <Text
              style={[Typography.h3, { color: palette.expense, marginTop: 8 }]}
              numberOfLines={1}
            >
              {formatCurrency(data.periodExpenseMinor, settings.currency)}
            </Text>
          </Card>
        </View>

        {/* Quick Actions Strip */}
        <View style={styles.quickActions}>
          <Pressable
            onPress={() => router.push("/transaction/add?type=expense")}
            style={[
              styles.quickBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            <Plus size={16} color={palette.expense} />
            <Text style={[Typography.micro, { color: palette.text }]}>
              Add Expense
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/transaction/add?type=income")}
            style={[
              styles.quickBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            <Plus size={16} color={palette.income} />
            <Text style={[Typography.micro, { color: palette.text }]}>
              Add Income
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/transfer")}
            style={[
              styles.quickBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            <ArrowLeftRight size={16} color={palette.primary} />
            <Text style={[Typography.micro, { color: palette.text }]}>
              Transfer
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/reports")}
            style={[
              styles.quickBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            <BarChart3 size={16} color={palette.info} />
            <Text style={[Typography.micro, { color: palette.text }]}>
              Reports
            </Text>
          </Pressable>
        </View>

        {/* Expense Breakdown Pie Chart */}
        <Card>
          <View style={styles.sectionHeader}>
            <Text style={[Typography.h3, { color: palette.text }]}>
              Expense by Category
            </Text>
            <Pressable onPress={() => router.push("/categories")}>
              <Text style={[Typography.caption, { color: palette.primary }]}>
                Categories
              </Text>
            </Pressable>
          </View>
          <InteractivePieChart
            data={data.categoryBreakdown}
            currency={settings.currency}
            onSelectCategory={(cat) =>
              router.push(`/categories/${cat.categoryId}`)
            }
          />
        </Card>

        {/* Income vs Expense Bar Chart */}
        <Card>
          <View style={styles.sectionHeader}>
            <Text style={[Typography.h3, { color: palette.text }]}>
              Income vs Expenses (6M)
            </Text>
            <Pressable onPress={() => router.push("/reports")}>
              <Text style={[Typography.caption, { color: palette.primary }]}>
                Full Report
              </Text>
            </Pressable>
          </View>
          <InteractiveBarChart
            data={data.monthlySeries}
            currency={settings.currency}
          />
        </Card>

        {/* Spending Trend Line Chart */}
        <Card>
          <View style={styles.sectionHeader}>
            <Text style={[Typography.h3, { color: palette.text }]}>
              {period === "last_30_days"
                ? "Last 30 Days Spending Trend"
                : "Monthly Spending Trend"}
            </Text>
            <Text
              style={[Typography.caption, { color: palette.textSecondary }]}
            >
              Daily
            </Text>
          </View>
          <InteractiveLineChart
            data={data.spendingTrend.map((pt) => ({
              label: pt.label,
              amountMinor: pt.amountMinor,
              subtitle: pt.date,
            }))}
            currency={settings.currency}
          />
        </Card>

        {/* Recent Activity */}
        <Card>
          <View style={styles.sectionHeader}>
            <Text style={[Typography.h3, { color: palette.text }]}>
              Recent Activity
            </Text>
            <Pressable onPress={() => router.push("/(tabs)/transactions")}>
              <Text style={[Typography.caption, { color: palette.primary }]}>
                See All
              </Text>
            </Pressable>
          </View>

          {data.recentTransactions.length === 0 ? (
            <EmptyState
              title="No transactions yet"
              message="Tap the + button to record your first expense or income."
              actionLabel="Record Transaction"
              onAction={() => router.push("/transaction/add")}
            />
          ) : (
            <View>
              {data.recentTransactions.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  transaction={tx}
                  onPress={() => router.push(`/transaction/${tx.id}`)}
                />
              ))}
            </View>
          )}
        </Card>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 96,
    gap: Spacing.lg,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    flex: 1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  avatarPlaceholder: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  headerActions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
  periodRow: {
    gap: Spacing.sm,
    paddingVertical: 2,
  },
  periodChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  heroCard: {
    borderRadius: Radii.xxl,
    padding: Spacing.xl,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heroLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroTapBadge: {
    backgroundColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  heroMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.18)",
  },
  heroMetaPill: {
    flex: 1,
    gap: 2,
  },
  heroMetaDivider: {
    width: 1,
    height: 28,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginHorizontal: Spacing.sm,
  },
  kpiPair: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  kpiHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  kpiIcon: {
    width: 30,
    height: 30,
    borderRadius: Radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActions: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  quickBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.md,
  },
});
