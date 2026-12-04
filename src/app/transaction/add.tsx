import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { TransactionForm } from '@/components/forms/TransactionForm';

export default function AddTransactionScreen() {
  const params = useLocalSearchParams<{ type?: string; accountId?: string }>();
  const initialType = params.type === 'income' ? 'income' : 'expense';
  return (
    <TransactionForm
      mode="add"
      initialType={initialType}
      initialAccountId={params.accountId}
    />
  );
}
