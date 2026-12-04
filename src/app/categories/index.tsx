import { router } from 'expo-router';
import { Edit3, Plus, Trash2, X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { IconBadge } from '@/components/common/IconBadge';
import {
  AppHeader,
  Card,
  FormField,
  LoadingView,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { CATEGORY_ICON_OPTIONS, COLOR_PALETTE_OPTIONS } from '@/constants/defaults';
import { useApp } from '@/context/AppContext';
import { categoryRepository } from '@/database/repositories/categoryRepository';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { Category, CategoryType } from '@/types';
import { formatCurrency } from '@/utils/currency';
import { validateRequiredText } from '@/utils/validation';

export default function CategoriesScreen() {
  const { palette, settings, dataVersion, invalidateData } = useApp();
  const [tab, setTab] = useState<CategoryType>('expense');
  const [categories, setCategories] = useState<Category[]>([]);
  const [totalsMap, setTotalsMap] = useState<Map<string, { totalMinor: number; txCount: number }>>(
    new Map(),
  );
  const [loading, setLoading] = useState(true);

  // Create/Edit Modal
  const [editing, setEditing] = useState<Category | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('Tag');
  const [color, setColor] = useState('#65A30D');
  const [formError, setFormError] = useState<string | undefined>();

  // Safe Delete & Reassign Modal
  const [deleteTarget, setDeleteTarget] = useState<{ cat: Category; txCount: number } | null>(
    null,
  );
  const [reassignToId, setReassignToId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [cats, totals] = await Promise.all([
        categoryRepository.getAll(tab),
        categoryRepository.getSpendingTotalsByCategory({ type: tab }),
      ]);
      if (!active) return;
      setCategories(cats);
      setTotalsMap(
        new Map(totals.map((t) => [t.categoryId, { totalMinor: t.totalMinor, txCount: t.txCount }])),
      );
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [tab, dataVersion]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setIcon(tab === 'expense' ? 'Utensils' : 'Briefcase');
    setColor('#65A30D');
    setFormError(undefined);
    setShowForm(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setFormError(undefined);
    setShowForm(true);
  };

  const handleSave = async () => {
    const check = validateRequiredText(name, 'Category name', 1, 40);
    if (!check.valid) {
      setFormError(check.error);
      return;
    }

    if (editing) {
      await categoryRepository.update(editing.id, { name, icon, color });
    } else {
      await categoryRepository.create({ name, type: tab, icon, color });
    }
    setShowForm(false);
    invalidateData();
  };

  const initiateDelete = async (cat: Category) => {
    if (categories.length <= 1) {
      Alert.alert('Cannot Delete', `At least one ${tab} category must remain.`);
      return;
    }
    const txCount = await categoryRepository.getTransactionCount(cat.id);
    const fallback = categories.find((c) => c.id !== cat.id)?.id ?? null;
    setReassignToId(fallback);
    setDeleteTarget({ cat, txCount });
  };

  const confirmSafeDelete = async () => {
    if (!deleteTarget) return;
    const res = await categoryRepository.deleteWithOptionalReassignment(
      deleteTarget.cat.id,
      deleteTarget.txCount > 0 ? reassignToId ?? undefined : undefined,
    );
    setDeleteTarget(null);
    if (!res.deleted) {
      Alert.alert('Could Not Delete', res.reason ?? 'Unknown error.');
      return;
    }
    invalidateData();
  };

  return (
    <ScreenContainer>
      <AppHeader
        title="Categories"
        rightElement={
          <Pressable
            onPress={openCreate}
            style={[styles.addBtn, { backgroundColor: palette.primary }]}>
            <Plus size={16} color={palette.primaryText} />
            <Text style={[Typography.caption, { color: palette.primaryText }]}>New</Text>
          </Pressable>
        }
      />

      <View style={[styles.tabBar, { backgroundColor: palette.surfaceMuted }]}>
        {(['expense', 'income'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={[styles.tabBtn, tab === t && { backgroundColor: palette.surface }]}>
            <Text style={[Typography.caption, { color: palette.text }]}>
              {t === 'expense' ? 'Expense Categories' : 'Income Categories'}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <LoadingView />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {categories.map((cat) => {
            const stat = totalsMap.get(cat.id);
            return (
              <Card key={cat.id} onPress={() => router.push(`/categories/${cat.id}`)}>
                <View style={styles.catRow}>
                  <IconBadge name={cat.icon} color={cat.color} size={20} containerSize={42} />
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.bodyBold, { color: palette.text }]}>{cat.name}</Text>
                    <Text style={[Typography.micro, { color: palette.textSecondary }]}>
                      {stat?.txCount ?? 0} transaction(s) •{' '}
                      {formatCurrency(stat?.totalMinor ?? 0, settings.currency)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => openEdit(cat)}
                    hitSlop={8}
                    style={[styles.miniBtn, { backgroundColor: palette.surfaceMuted }]}>
                    <Edit3 size={15} color={palette.text} />
                  </Pressable>
                  <Pressable
                    onPress={() => initiateDelete(cat)}
                    hitSlop={8}
                    style={[styles.miniBtn, { backgroundColor: palette.expenseSoft }]}>
                    <Trash2 size={15} color={palette.expense} />
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </ScrollView>
      )}

      {/* Create / Edit Modal */}
      <Modal visible={showForm} transparent animationType="slide" onRequestClose={() => setShowForm(false)}>
        <View style={[styles.modalOverlay, { backgroundColor: palette.overlay }]}>
          <View style={[styles.modalSheet, { backgroundColor: palette.surface }]}>
            <View style={styles.sheetHeader}>
              <Text style={[Typography.h2, { color: palette.text }]}>
                {editing ? 'Edit Category' : `New ${tab === 'expense' ? 'Expense' : 'Income'} Category`}
              </Text>
              <Pressable onPress={() => setShowForm(false)}>
                <X size={22} color={palette.textSecondary} />
              </Pressable>
            </View>

            <FormField
              label="Category Name"
              placeholder="e.g. Subscriptions, Freelance Bonus"
              value={name}
              onChangeText={(t) => {
                setName(t);
                setFormError(undefined);
              }}
              error={formError}
            />

            <Text style={[Typography.caption, { color: palette.textSecondary, marginBottom: 6 }]}>
              Icon
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
              {CATEGORY_ICON_OPTIONS.map((ic) => (
                <Pressable
                  key={ic}
                  onPress={() => setIcon(ic)}
                  style={[
                    styles.iconOpt,
                    {
                      borderColor: icon === ic ? palette.primary : palette.border,
                      backgroundColor: icon === ic ? palette.primarySoft : palette.surfaceMuted,
                    },
                  ]}>
                  <IconBadge name={ic} color={color} size={17} containerSize={30} />
                </Pressable>
              ))}
            </ScrollView>

            <Text style={[Typography.caption, { color: palette.textSecondary, marginTop: Spacing.md, marginBottom: 6 }]}>
              Color
            </Text>
            <View style={styles.colorsWrap}>
              {COLOR_PALETTE_OPTIONS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setColor(c)}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c },
                    color === c && { borderWidth: 3, borderColor: palette.text },
                  ]}
                />
              ))}
            </View>

            <PrimaryButton
              title={editing ? 'Save Changes' : 'Create Category'}
              onPress={handleSave}
              style={{ marginTop: Spacing.lg }}
            />
          </View>
        </View>
      </Modal>

      {/* Safe Deletion & Reassignment Modal */}
      <Modal
        visible={deleteTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteTarget(null)}>
        <View style={[styles.centerOverlay, { backgroundColor: palette.overlay }]}>
          <View style={[styles.dialogCard, { backgroundColor: palette.surface }]}>
            <Text style={[Typography.h3, { color: palette.text }]}>
              Delete &ldquo;{deleteTarget?.cat.name}&rdquo;?
            </Text>
            {deleteTarget && deleteTarget.txCount > 0 ? (
              <>
                <Text style={[Typography.body, { color: palette.textSecondary, marginTop: 6 }]}>
                  This category is referenced by {deleteTarget.txCount} transaction(s). Choose a
                  category to safely reassign them before deletion:
                </Text>
                <ScrollView style={{ maxHeight: 180, marginVertical: Spacing.md }}>
                  <View style={styles.colorsWrap}>
                    {categories
                      .filter((c) => c.id !== deleteTarget.cat.id)
                      .map((c) => (
                        <Pressable
                          key={c.id}
                          onPress={() => setReassignToId(c.id)}
                          style={[
                            styles.reassignChip,
                            {
                              backgroundColor:
                                reassignToId === c.id ? palette.primarySoft : palette.surfaceMuted,
                              borderColor:
                                reassignToId === c.id ? palette.primary : palette.border,
                            },
                          ]}>
                          <Text style={[Typography.caption, { color: palette.text }]}>
                            {c.name}
                          </Text>
                        </Pressable>
                      ))}
                  </View>
                </ScrollView>
              </>
            ) : (
              <Text style={[Typography.body, { color: palette.textSecondary, marginVertical: Spacing.md }]}>
                This category has no transactions and will be permanently removed.
              </Text>
            )}

            <View style={{ flexDirection: 'row', gap: Spacing.md }}>
              <PrimaryButton
                title="Cancel"
                variant="secondary"
                onPress={() => setDeleteTarget(null)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title={deleteTarget?.txCount ? 'Reassign & Delete' : 'Delete'}
                variant="danger"
                onPress={confirmSafeDelete}
                style={{ flex: 1 }}
              />
            </View>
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
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    padding: 4,
    borderRadius: Radii.lg,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: Radii.md,
  },
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: 40,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  miniBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    padding: Spacing.xl,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  hRow: {
    gap: Spacing.sm,
  },
  iconOpt: {
    padding: 4,
    borderRadius: Radii.md,
    borderWidth: 1.5,
  },
  colorsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  centerOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  dialogCard: {
    borderRadius: Radii.xxl,
    padding: Spacing.xl,
  },
  reassignChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
});
