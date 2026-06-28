import { useMemo } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { MOCK_MOVE_IN_TASKS, MOVE_IN_TASK_CATEGORIES } from '@/data/mockMoveInTasks';
import { useStoredState } from '@/hooks/useStoredState';
import type { MoveInTask, MoveInTaskCategory } from '@/modules/moveIn/moveIn.types';
import { normalizeStringArray } from '@/utils/storageNormalizers';

const EMPTY_COMPLETED_IDS: string[] = [];

function isTaskCompleted(completedIds: string[], taskId: string) {
  return completedIds.includes(taskId);
}

function MoveInTaskRow({
  task,
  isCompleted,
  isSaving,
  onToggle,
}: {
  task: MoveInTask;
  isCompleted: boolean;
  isSaving: boolean;
  onToggle: (taskId: string) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={task.title}
      accessibilityHint={isCompleted ? 'Marks this move-in task as not done' : 'Marks this move-in task as done'}
      accessibilityState={{ checked: isCompleted, disabled: isSaving }}
      disabled={isSaving}
      onPress={() => onToggle(task.id)}
      style={({ pressed }) => [
        styles.taskRow,
        isCompleted && styles.taskRowCompleted,
        pressed && !isSaving && styles.taskRowPressed,
        isSaving && styles.savingDisabled,
      ]}>
      <View style={[styles.checkbox, isCompleted && styles.checkboxCompleted]}>
        <Text style={styles.checkboxMark}>{isCompleted ? '✓' : ''}</Text>
      </View>
      <View style={styles.taskCopy}>
        <Text style={styles.taskTitle}>{task.title}</Text>
        <Text style={styles.taskDescription}>{task.description}</Text>
      </View>
    </Pressable>
  );
}

export function MoveInChecklistScreen() {
  const router = useRouter();
  const {
    value: completedIds,
    isLoading,
    isSaving,
    error,
    save,
  } = useStoredState<string[]>(STORAGE_KEYS.MOVE_IN_CHECKLIST, EMPTY_COMPLETED_IDS);
  const safeCompletedIds = normalizeStringArray(completedIds);

  const completedCount = useMemo(
    () => MOCK_MOVE_IN_TASKS.filter((task) => isTaskCompleted(safeCompletedIds, task.id)).length,
    [safeCompletedIds],
  );
  const progressPercent = MOCK_MOVE_IN_TASKS.length
    ? Math.round((completedCount / MOCK_MOVE_IN_TASKS.length) * 100)
    : 0;
  const nextTask = MOCK_MOVE_IN_TASKS.find((task) => !isTaskCompleted(safeCompletedIds, task.id));
  const tasksByCategory = useMemo(
    () =>
      MOVE_IN_TASK_CATEGORIES.reduce<Record<MoveInTaskCategory, MoveInTask[]>>(
        (groups, category) => ({
          ...groups,
          [category.id]: MOCK_MOVE_IN_TASKS.filter((task) => task.category === category.id),
        }),
        {
          cityHall: [],
          apartment: [],
          utilities: [],
          phoneInternet: [],
          bankMoney: [],
          dailyLife: [],
        },
      ),
    [],
  );

  const handleToggleTask = (taskId: string) => {
    const nextCompletedIds = isTaskCompleted(safeCompletedIds, taskId)
      ? safeCompletedIds.filter((completedId) => completedId !== taskId)
      : [...safeCompletedIds, taskId];

    void save(nextCompletedIds);
  };

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent}>
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Move-in Checklist
        </Text>
        <Text style={styles.screenSubtitle}>
          A practical first-weeks checklist for setting up apartment life in Japan.
        </Text>
      </View>

      <InfoBanner
        title="General guidance"
        description="City hall, utility, bank, and apartment processes may vary by municipality, provider, building, and personal status."
      />

      {error ? (
        <InfoBanner variant="warning" title="Checklist storage issue" description={error} />
      ) : null}

      <AppCard style={styles.progressCard}>
        {isLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={Colors.light.primary} />
            <Text style={styles.helperText}>Loading move-in progress…</Text>
          </View>
        ) : (
          <>
            <View style={styles.progressHeader}>
              <View style={styles.progressCopy}>
                <Text style={styles.progressTitle}>
                  {completedCount} of {MOCK_MOVE_IN_TASKS.length} tasks done
                </Text>
                <Text style={styles.helperText}>{progressPercent}% complete</Text>
              </View>
              {isSaving ? <ActivityIndicator color={Colors.light.primary} /> : null}
            </View>
            <View
              accessibilityLabel={`${progressPercent} percent of move-in tasks complete`}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: progressPercent }}
              style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
            </View>
          </>
        )}
      </AppCard>

      {!isLoading && nextTask ? (
        <AppCard style={styles.nextTaskCard}>
          <Text style={styles.cardEyebrow}>Next recommended task</Text>
          <Text style={styles.cardTitle}>{nextTask.title}</Text>
          <Text style={styles.cardDescription}>{nextTask.description}</Text>
          <AppButton
            accessibilityHint="Marks the next recommended move-in task as done"
            loading={isSaving}
            fullWidth
            onPress={() => handleToggleTask(nextTask.id)}>
            Mark this done
          </AppButton>
        </AppCard>
      ) : null}

      {!isLoading && !nextTask ? (
        <InfoBanner
          variant="success"
          title="All move-in tasks checked"
          description="Nice work — your sample move-in checklist is complete."
        />
      ) : null}

      {!isLoading ? (
        <View style={styles.sectionList}>
          {MOVE_IN_TASK_CATEGORIES.map((category) => {
            const tasks = tasksByCategory[category.id];
            const categoryCompletedCount = tasks.filter((task) =>
              isTaskCompleted(safeCompletedIds, task.id),
            ).length;

            return (
              <View key={category.id} style={styles.section}>
                <SectionHeader
                  title={category.title}
                  description={`${category.description} ${categoryCompletedCount} of ${tasks.length} done.`}
                />
                <View style={styles.taskList}>
                  {tasks.map((task) => (
                    <MoveInTaskRow
                      key={task.id}
                      task={task}
                      isCompleted={isTaskCompleted(safeCompletedIds, task.id)}
                      isSaving={isSaving}
                      onToggle={handleToggleTask}
                    />
                  ))}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      <AppButton
        accessibilityHint="Returns to the Japan Life Dashboard"
        fullWidth
        variant="outline"
        onPress={() => router.push('/')}>
        Back to Dashboard
      </AppButton>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingTop: Platform.select({ web: 96, default: Spacing.lg }),
    paddingBottom: Spacing.xxl + 80,
    gap: Spacing.xl,
  },
  titleBlock: {
    gap: Spacing.xs,
  },
  screenTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xl,
    lineHeight: 31,
    fontWeight: '700',
  },
  screenSubtitle: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  progressCard: {
    gap: Spacing.lg,
  },
  loadingRow: {
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  progressHeader: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  progressCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  progressTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  helperText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  progressTrack: {
    height: 10,
    overflow: 'hidden',
    backgroundColor: Colors.light.border,
    borderRadius: Radius.pill,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.light.primary,
    borderRadius: Radius.pill,
  },
  nextTaskCard: {
    gap: Spacing.md,
    borderColor: Colors.light.secondary,
  },
  cardEyebrow: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  cardTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  cardDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  sectionList: {
    gap: Spacing.xl,
  },
  section: {
    gap: Spacing.md,
  },
  taskList: {
    gap: Spacing.sm,
  },
  taskRow: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.lg,
  },
  taskRowCompleted: {
    backgroundColor: Colors.light.softGreen,
    borderColor: Colors.light.success,
  },
  taskRowPressed: {
    backgroundColor: Colors.light.softYellow,
  },
  savingDisabled: {
    opacity: 0.7,
  },
  checkbox: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.light.border,
    borderRadius: Radius.sm,
    backgroundColor: Colors.light.card,
  },
  checkboxCompleted: {
    borderColor: Colors.light.success,
    backgroundColor: Colors.light.success,
  },
  checkboxMark: {
    color: Colors.light.card,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '800',
  },
  taskCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  taskTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '700',
  },
  taskDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
});
