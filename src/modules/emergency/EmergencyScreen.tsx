import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { MOCK_EMERGENCY_GUIDE } from '@/data/mockEmergencyItems';
import { useStoredState } from '@/hooks/useStoredState';
import type { EmergencyChecklistItem, EmergencyNumber } from '@/modules/emergency/emergency.types';
import { normalizeStringArray } from '@/utils/storageNormalizers';

const EMPTY_COMPLETED_IDS: string[] = [];

function includesItem(completedIds: string[], itemId: string) {
  return completedIds.includes(itemId);
}

function EmergencyNumberCard({ item }: { item: EmergencyNumber }) {
  const [dialError, setDialError] = useState<string | null>(null);

  const handleOpenDialer = async () => {
    setDialError(null);

    try {
      const url = `tel:${item.number}`;
      const canOpen = await Linking.canOpenURL(url);

      if (!canOpen) {
        setDialError('This device could not open the phone dialer.');
        return;
      }

      await Linking.openURL(url);
    } catch {
      setDialError('The phone dialer could not be opened. Dial the number manually if needed.');
    }
  };

  return (
    <AppCard style={styles.emergencyNumberCard}>
      <View style={styles.numberHeader}>
        <View style={styles.numberPill}>
          <Text style={styles.numberText}>{item.number}</Text>
        </View>
        <View style={styles.numberCopy}>
          <Text style={styles.emergencyTitle}>{item.title}</Text>
          <Text style={styles.emergencyDescription}>{item.description}</Text>
        </View>
      </View>

      {dialError ? (
        <InfoBanner variant="warning" title="Dialer not opened" description={dialError} />
      ) : null}

      <AppButton
        accessibilityLabel={item.buttonLabel}
        accessibilityHint={`Opens your phone dialer with ${item.number}. It does not automatically place the call.`}
        fullWidth
        variant="danger"
        onPress={() => void handleOpenDialer()}>
        {item.buttonLabel}
      </AppButton>
    </AppCard>
  );
}

function ChecklistRow({
  item,
  isCompleted,
  isSaving,
  onToggle,
}: {
  item: EmergencyChecklistItem;
  isCompleted: boolean;
  isSaving: boolean;
  onToggle: (itemId: string) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={item.label}
      accessibilityHint={
        isCompleted
          ? 'Marks this emergency bag item as not done'
          : 'Marks this emergency bag item as done'
      }
      accessibilityState={{ checked: isCompleted, disabled: isSaving }}
      disabled={isSaving}
      onPress={() => onToggle(item.id)}
      style={({ pressed }) => [
        styles.checklistRow,
        isCompleted && styles.checklistRowCompleted,
        pressed && !isSaving && styles.checklistRowPressed,
        isSaving && styles.savingDisabled,
      ]}>
      <View style={[styles.checkbox, isCompleted && styles.checkboxCompleted]}>
        <Text style={[styles.checkboxMark, isCompleted && styles.checkboxMarkCompleted]}>
          {isCompleted ? '✓' : ''}
        </Text>
      </View>
      <View style={styles.checklistCopy}>
        <Text style={styles.checklistLabel}>{item.label}</Text>
        {item.description ? <Text style={styles.checklistDescription}>{item.description}</Text> : null}
      </View>
    </Pressable>
  );
}

function EmergencySection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <SectionHeader title={title} description={description} />
      {children}
    </View>
  );
}

function KeyFactCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <View style={styles.keyFactCard}>
      <Text style={styles.keyFactLabel}>{label}</Text>
      <Text style={styles.keyFactValue}>{value}</Text>
      <Text style={styles.keyFactHint}>{hint}</Text>
    </View>
  );
}

export function EmergencyScreen() {
  const router = useRouter();
  const {
    value: completedIds,
    isLoading,
    isSaving,
    error,
    save,
  } = useStoredState<string[]>(STORAGE_KEYS.EMERGENCY_CHECKLIST, EMPTY_COMPLETED_IDS);
  const data = MOCK_EMERGENCY_GUIDE;
  const safeCompletedIds = normalizeStringArray(completedIds);
  const completedCount = useMemo(
    () => data.bagChecklist.filter((item) => includesItem(safeCompletedIds, item.id)).length,
    [safeCompletedIds, data.bagChecklist],
  );
  const progressPercent = data.bagChecklist.length
    ? Math.round((completedCount / data.bagChecklist.length) * 100)
    : 0;
  const urgentNumbers = data.emergencyNumbers.slice(0, 2);

  const handleToggleChecklistItem = (itemId: string) => {
    const nextCompletedIds = includesItem(safeCompletedIds, itemId)
      ? safeCompletedIds.filter((completedId) => completedId !== itemId)
      : [...safeCompletedIds, itemId];

    void save(nextCompletedIds);
  };

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent}>
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Emergency Guide
        </Text>
        <Text style={styles.screenSubtitle}>
          Clear numbers and a simple checklist for urgent situations in Japan.
        </Text>
      </View>

      <AppCard style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={styles.heroCopy}>
            <Text style={styles.cardEyebrow}>Use this first</Text>
            <Text style={styles.heroTitle}>If someone is in immediate danger, call 119 or 110.</Text>
            <Text style={styles.cardDescription}>
              119 is for fire or ambulance. 110 is for police. Open the dialer only when you are
              ready to call.
            </Text>
          </View>
        </View>

        <View style={styles.heroFactsRow}>
          <KeyFactCard label="Fire / ambulance" value="119" hint="Call for serious illness or injury" />
          <KeyFactCard label="Police" value="110" hint="Call for crime, accidents, or danger" />
          <KeyFactCard label="Bag checklist" value={`${completedCount}/${data.bagChecklist.length}`} hint={`${progressPercent}% ready on this device`} />
        </View>
      </AppCard>

      <InfoBanner
        variant="danger"
        title="This is only a guide"
        description="For urgent situations, contact local authorities immediately. Do not wait for this app if someone is in danger."
      />

      {error ? <InfoBanner variant="warning" title="Checklist storage issue" description={error} /> : null}

      <EmergencySection
        title="Call now"
        description="Two emergency numbers are shown first so you can reach the right service quickly.">
        <View style={styles.numberGrid}>
          {urgentNumbers.map((item) => (
            <EmergencyNumberCard item={item} key={item.id} />
          ))}
        </View>
      </EmergencySection>

      <EmergencySection
        title="What to do now"
        description="Keep these items ready so you can leave faster and stay easier to locate.">
        <AppCard style={styles.progressCard}>
          {isLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={Colors.light.primary} />
              <Text style={styles.helperText}>Loading checklist progress…</Text>
            </View>
          ) : (
            <>
              <View style={styles.progressHeader}>
                <View>
                  <Text style={styles.progressTitle}>
                    {completedCount} of {data.bagChecklist.length} ready
                  </Text>
                  <Text style={styles.helperText}>
                    {progressPercent}% of your sample emergency bag list is checked.
                  </Text>
                </View>
                {isSaving ? <ActivityIndicator color={Colors.light.primary} /> : null}
              </View>
              <View
                accessibilityLabel={`${progressPercent} percent of emergency bag checklist complete`}
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: progressPercent }}
                style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
              </View>
            </>
          )}
        </AppCard>

        {!isLoading ? (
          <View style={styles.checklist}>
            {data.bagChecklist.map((item) => (
              <ChecklistRow
                key={item.id}
                item={item}
                isCompleted={includesItem(safeCompletedIds, item.id)}
                isSaving={isSaving}
                onToggle={handleToggleChecklistItem}
              />
            ))}
          </View>
        ) : null}
      </EmergencySection>

      <EmergencySection
        title="Who to contact"
        description="Keep these contacts nearby in case you need help from a person or office you already know.">
        <View style={styles.contactList}>
          {data.importantContacts.map((contact) => (
            <AppCard key={contact.id} style={styles.contactCard}>
              <Text style={styles.contactLabel}>{contact.label}</Text>
              <Text style={styles.contactDescription}>{contact.description}</Text>
              {contact.example ? <Text style={styles.contactExample}>{contact.example}</Text> : null}
            </AppCard>
          ))}
        </View>
      </EmergencySection>

      <InfoBanner
        variant="info"
        title="Local planning"
        description="This screen gives fast help for stressful moments, but it is still a mock reference. Save important contacts somewhere reliable on your device."
      />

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
  heroCard: {
    gap: Spacing.lg,
  },
  heroTopRow: {
    gap: Spacing.md,
  },
  heroCopy: {
    gap: Spacing.xs,
  },
  cardEyebrow: {
    color: Colors.light.primary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  heroTitle: {
    color: Colors.light.textPrimary,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: '700',
  },
  cardDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  heroFactsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  keyFactCard: {
    flexGrow: 1,
    flexBasis: 96,
    gap: Spacing.xs,
    padding: Spacing.md,
    backgroundColor: Colors.light.softBlue,
    borderRadius: Radius.lg,
  },
  keyFactLabel: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  keyFactValue: {
    color: Colors.light.textPrimary,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
  },
  keyFactHint: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
  },
  section: {
    gap: Spacing.md,
  },
  numberGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  emergencyNumberCard: {
    flexGrow: 1,
    flexBasis: 270,
    gap: Spacing.lg,
    borderColor: Colors.light.softRed,
  },
  numberHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  numberPill: {
    minWidth: 88,
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.light.danger,
    borderRadius: Radius.lg,
  },
  numberText: {
    color: Colors.light.card,
    fontSize: FontSize.xxl,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: 1,
  },
  numberCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  emergencyTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  emergencyDescription: {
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
  checklist: {
    gap: Spacing.sm,
  },
  checklistRow: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.lg,
  },
  checklistRowCompleted: {
    backgroundColor: Colors.light.softGreen,
    borderColor: Colors.light.success,
  },
  checklistRowPressed: {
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
  checkboxMarkCompleted: {
    color: Colors.light.card,
  },
  checklistCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  checklistLabel: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '700',
  },
  checklistDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  contactList: {
    gap: Spacing.sm,
  },
  contactCard: {
    gap: Spacing.xs,
  },
  contactLabel: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '700',
  },
  contactDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  contactExample: {
    color: Colors.light.primary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '600',
  },
});
