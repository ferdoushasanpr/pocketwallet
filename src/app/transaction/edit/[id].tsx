import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';

import { AppHeader, LoadingView, ScreenContainer } from '@/components/common/Primitives';
import { TransactionForm } from '@/components/forms/TransactionForm';
import { transactionRepository } from '@/database/repositories/transactionRepository';
import { Transaction } from '@/types';

export default function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tx, setTx] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    transactionRepository
      .getById(id)
      .then(setTx)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading || !tx) {
    return (
      <ScreenContainer>
        <AppHeader title="Edit Transaction" />
        <LoadingView />
      </ScreenContainer>
    );
  }

  return <TransactionForm mode="edit" existing={tx} />;
}
