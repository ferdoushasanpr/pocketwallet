# PocketWallet — Android Personal Expense & Finance Tracker

PocketWallet is an offline-first, single-user Android personal finance and expense management application built with **React Native**, **TypeScript**, **Expo SDK 58**, **Expo Router**, and **SQLite** (`expo-sqlite`).

All financial data stays local on the device with integer minor-unit monetary arithmetic, interactive SVG analytics, automated budget threshold alerts, savings goals, financial calendar, weekly calculation, spending predictions, PIN & biometric security, encrypted/checksum-verified backups, and CSV/PDF exports.

---

## Features

- **Onboarding & Local Security**: Welcome wizard, profile photo & info, primary currency setup, quick account presets, salted SHA-256 PIN lock stored in `expo-secure-store`, and `expo-local-authentication` biometric unlock (fingerprint/face) with graceful hardware fallback.
- **Dashboard (Home)**: Dynamic Total Balance, Income, Expenses, Remaining Budget, Today's & Monthly spending, period filters (`Today`, `This Week`, `This Month`, `This Year`, `All Time`), interactive Category Pie Chart, 6-Month Income vs Expense Bar Chart, Monthly Spending Trend Line Chart, and Recent Activity with drill-down navigation.
- **Accounts & Money Transfers**: Cash, Bank, Mobile Banking (`bKash`, `Nagad`, `Rocket`), and Custom accounts. Opening & live computed balances, last 30 days & full activity timelines, safe deletion safeguards, and atomic account-to-account transfers excluded from income/expenses.
- **Expenses & Income**: Full CRUD, receipt photo capture/attachment (`expo-image-picker`), payment methods, income sources, search, multi-criteria filtering (date range, category, account, amount range, payment method), and sorting.
- **Categories**: 10 default expense categories + 7 default income categories seeded on setup, custom icon/color creation, category spending reports, and safe deletion with transaction reassignment migration.
- **Budgets**: Monthly, weekly, yearly, and overall/category-specific budgets, progress bars, carry-forward of unused balance, and deduplicated threshold alerts (`50%`, `75%`, `90%`, `100%`).
- **Savings Goals**: Multiple goals + Emergency Fund flag, add/withdraw contributions with optional linked account (without double-counting or treating transfers to goals as expenses), contribution history, and completion notifications.
- **Reports, Weekly Calculation & Predictions**: Daily, weekly, monthly, yearly, category-wise, and custom date-range reports; dedicated Weekly Calculation (actual weekly totals vs 7-day daily averages, configurable week start); transparent statistical Spending Predictions with insufficient-data protection.
- **Financial Calendar**: Monthly and weekly views respecting configurable week start and date formats, activity indicators, and selected-date transaction summaries.
- **Notifications & Reminders**: Daily expense check-in, budget alerts, upcoming bills, recurring payments, subscriptions, weekly/monthly summaries, and custom reminders with permission status handling.
- **Backup, Restore & Export**: SHA-256 checksum-validated JSON backups via `expo-document-picker` & `expo-sharing`, atomic database restore, CSV exports, and formatted HTML-to-PDF reports (`expo-print`).
- **Themes & Preferences**: Sophisticated Lime Green Light Mode, high-contrast Dark Mode, System Default, multi-currency display (`BDT`, `USD`, `EUR`, `GBP`, `INR`, etc.), and configurable date formats.

---

## Project Structure

```text
src/
  app/                      # Expo Router screens and navigators
    (tabs)/                 # Bottom-tab navigator: Home, Transactions, Accounts, Budgets, More
    account/                # Account form & details
    budget/                 # Budget form & details
    calendar/               # Financial calendar
    categories/             # Category management & category report
    notifications/          # Reminders & notification preferences
    profile/                # User profile & photo
    reports/                # Reports, weekly calculation & spending predictions
    savings/                # Savings goals, form & contributions
    settings/               # Settings, security, backup & restore, CSV/PDF export
    transaction/            # Add, edit & transaction detail screens
    transfer/               # Account-to-account money transfer
  components/               # Reusable UI primitives, charts, forms, auth lock & onboarding
  constants/                # Currencies, default categories, presets & icons
  context/                  # AppContext (DB bootstrap, settings, theme, lock gate, refresh)
  database/                 # SQLite client, schema v1, migrations & typed repositories
  services/                 # Analytics, backup, budget alerts, export, media, notifications, security
  theme/                    # Light & Dark Lime Green design tokens
  types/                    # Strict TypeScript domain models
  utils/                    # Integer minor-unit currency, date, calculation & validation helpers
tests/                      # Automated unit tests for calculations, formatting, validation & exports
```

---

## Installation & Local Development

### Prerequisites
- **Node.js** >= 20 (tested with Node 24) and **npm**
- **Expo Go** or an **Android Emulator / Physical Android Device** (USB Debugging enabled)

### Setup
```bash
npm install
npx expo-doctor
```

### Start Development Server
```bash
npx expo start
```
Press `a` to launch on an attached Android emulator/device.

> **Note on Native Modules:** PocketWallet uses `expo-sqlite`, `expo-secure-store`, `expo-local-authentication`, `expo-notifications`, `expo-image-picker`, `expo-print`, and `expo-sharing`. For full native behavior (especially Android notifications, biometrics, and file sharing), use a **Development Build** rather than Expo Go.

---

## Android Development & APK Build Instructions

### Option 1: Cloud Build with EAS (Recommended — No Local Android Studio Required)
1. Install / authenticate EAS CLI:
   ```bash
   npx eas-cli@latest login
   ```
2. Build an installable **Android APK** (`preview` profile in `eas.json`):
   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```
3. Or build an **Android Development Client APK**:
   ```bash
   npx eas-cli@latest build --platform android --profile development
   ```
4. For Google Play release (`.aab`):
   ```bash
   npx eas-cli@latest build --platform android --profile production
   ```

### Option 2: Local Android Build (Requires Android SDK & JDK 17)
```bash
npx expo prebuild --platform android
npx expo run:android
```
To produce a local release APK via Gradle after `prebuild`:
```bash
cd android && ./gradlew assembleRelease
```

---

## Testing & Verification

```bash
# TypeScript strict check
npx tsc --noEmit

# ESLint check
npx expo lint

# Automated financial calculation, validation & export tests
npm test

# Verify Android Metro production bundle
npx expo export --platform android
```
