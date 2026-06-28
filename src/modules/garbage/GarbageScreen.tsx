import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { EmptyState } from '@/components/ui/EmptyState';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { MOCK_GARBAGE_LOCATIONS, MOCK_GARBAGE_RULES } from '@/data/mockGarbageRules';
import { useStoredState } from '@/hooks/useStoredState';
import type { GarbageLocationSettings, GarbageRule } from '@/modules/garbage/garbage.types';
import {
  GARBAGE_CATEGORY_LABELS,
  formatCollectionDays,
  formatGarbageLocation,
  getGarbageRulesByLocation,
  getNextCollectionDay,
  getNextCollectionReminder,
  hasGarbageLocation,
  isSameGarbageLocation,
  normalizeGarbageLocation,
  searchGarbageItems,
} from '@/modules/garbage/garbage.utils';
import type { UserProfile } from '@/types/user';

const DISCLAIMER =
  'Trash rules are different depending on your city or ward. This MVP uses sample data only. Please confirm with your local city/ward website.';

function profileLocation(profile: UserProfile | null): GarbageLocationSettings | null {
  return normalizeGarbageLocation(profile);
}

function findMockLocation(location: GarbageLocationSettings | null) {
  if (!location) return null;

  return MOCK_GARBAGE_LOCATIONS.find((mockLocation) =>
    isSameGarbageLocation(mockLocation, location),
  ) ?? null;
}

function CollectionStatusPill({ rule }: { rule: GarbageRule }) {
  const nextCollection = getNextCollectionDay(rule);
  const isUrgent = nextCollection.status === 'Today' || nextCollection.status === 'Tomorrow';

  return (
    <View style={[styles.statusPill, isUrgent && styles.statusPillUrgent]}>
      <Text style={[styles.statusText, isUrgent && styles.statusTextUrgent]}>
        {nextCollection.status}
      </Text>
      <Text style={styles.statusDay}>{nextCollection.dayLabel}</Text>
    </View>
  );
}

export function GarbageScreen() {
  const router = useRouter();
  const {
    value: savedLocation,
    isSaving,
    error: garbageStorageError,
    save: saveGarbageLocation,
  } = useStoredState<GarbageLocationSettings | null>(STORAGE_KEYS.GARBAGE_SETTINGS, null);
  const { value: storedProfile } = useStoredState<UserProfile | null>(STORAGE_KEYS.USER_PROFILE, null);
  const [query, setQuery] = useState('');
  const normalizedSavedLocation = normalizeGarbageLocation(savedLocation);
  const fallbackProfileLocation = findMockLocation(profileLocation(storedProfile));
  const selectedLocation = normalizedSavedLocation ?? fallbackProfileLocation;
  const hasSelectedLocation = hasGarbageLocation(selectedLocation);
  const locationRules = useMemo(
    () => getGarbageRulesByLocation(MOCK_GARBAGE_RULES, selectedLocation),
    [selectedLocation],
  );
  const filteredRules = useMemo(
    () => searchGarbageItems(locationRules, query),
    [locationRules, query],
  );
  const reminder = useMemo(() => getNextCollectionReminder(locationRules), [locationRules]);

  const handleSelectLocation = async (location: GarbageLocationSettings) => {
    await saveGarbageLocation(location);
    setQuery('');
  };

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Garbage Helper
        </Text>
        <Text style={styles.screenSubtitle}>
          Sample sorting and collection guidance for daily life in Japan.
        </Text>
      </View>

      <InfoBanner title="Sample trash rules" description={DISCLAIMER} />

      {garbageStorageError ? (
        <InfoBanner
          variant="warning"
          title="Garbage settings issue"
          description={garbageStorageError}
        />
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title="Your sample location"
          description="Choose one mock city/ward for this MVP."
        />
        <AppCard style={styles.locationCard}>
          <Text style={styles.currentLocationLabel}>Current selected location</Text>
          <Text style={styles.currentLocation}>
            {hasSelectedLocation && selectedLocation
              ? formatGarbageLocation(selectedLocation)
              : 'No city/ward selected yet'}
          </Text>

          <View style={styles.locationChoices}>
            {MOCK_GARBAGE_LOCATIONS.map((location) => {
              const isSelected = selectedLocation
                ? isSameGarbageLocation(location, selectedLocation)
                : false;

              return (
                <Pressable
                  key={`${location.prefecture}-${location.city}-${location.ward}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${formatGarbageLocation(location)}`}
                  accessibilityState={{ selected: isSelected, busy: isSaving }}
                  disabled={isSaving}
                  onPress={() => void handleSelectLocation(location)}
                  style={({ pressed }) => [
                    styles.locationChoice,
                    isSelected && styles.locationChoiceSelected,
                    pressed && styles.locationChoicePressed,
                  ]}>
                  <Text style={[styles.locationChoiceTitle, isSelected && styles.locationChoiceTitleSelected]}>
                    {location.prefecture} / {location.ward}
                  </Text>
                  <Text style={styles.locationChoiceDescription}>{location.city} city sample rules</Text>
                </Pressable>
              );
            })}
          </View>

          {fallbackProfileLocation && !normalizedSavedLocation ? (
            <Text style={styles.helperText}>
              We found this mock location from your Settings profile. Save a choice here if you want
              a separate garbage location.
            </Text>
          ) : null}
        </AppCard>
      </View>

      {!hasSelectedLocation ? (
        <EmptyState
          title="Choose your city/ward so we can show sample trash rules."
          description="For this MVP, Tokyo / Shinjuku and Osaka / Naniwa are available as sample locations."
        />
      ) : null}

      {hasSelectedLocation && locationRules.length === 0 ? (
        <EmptyState title="No sample rules found yet for this location." />
      ) : null}

      {hasSelectedLocation && locationRules.length > 0 ? (
        <>
          <View style={styles.section}>
            <SectionHeader
              title="Next collection reminder"
              description="Based on the local mock schedule stored in this app."
            />
            <AppCard style={styles.reminderCard}>
              {reminder ? (
                <>
                  <Text style={styles.cardEyebrow}>{reminder.nextCollection.status}</Text>
                  <Text style={styles.cardTitle}>
                    {GARBAGE_CATEGORY_LABELS[reminder.rule.category]} may be collected{' '}
                    {reminder.nextCollection.dayLabel}
                  </Text>
                  <Text style={styles.cardDescription}>
                    Collection days: {formatCollectionDays(reminder.rule.collectionDays)}
                  </Text>
                </>
              ) : (
                <Text style={styles.cardDescription}>No regular collection schedule found.</Text>
              )}
            </AppCard>
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Search categories"
              description="Try “bottle”, “cardboard”, “food”, or “battery”."
            />
            <AppTextInput
              label="Search trash item or category"
              value={query}
              placeholder="Example: plastic bottle"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setQuery}
            />
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Sorting categories"
              description={`${filteredRules.length} of ${locationRules.length} sample categories shown`}
            />

            {filteredRules.length === 0 ? (
              <EmptyState
                title="No matching trash item found."
                description="Try a broader search or check another sample category."
              />
            ) : (
              <View style={styles.categoryList}>
                {filteredRules.map((rule) => (
                  <AppCard key={rule.id} style={styles.categoryCard}>
                    <View style={styles.cardHeader}>
                      <View style={styles.categoryTitleBlock}>
                        <Text style={styles.cardTitle}>{GARBAGE_CATEGORY_LABELS[rule.category]}</Text>
                        <Text style={styles.cardDescription}>
                          {formatCollectionDays(rule.collectionDays)}
                        </Text>
                      </View>
                      <CollectionStatusPill rule={rule} />
                    </View>

                    <View style={styles.exampleBlock}>
                      <Text style={styles.fieldLabel}>Example items</Text>
                      <Text style={styles.cardDescription}>{rule.exampleItems.join(', ')}</Text>
                    </View>

                    <View style={styles.exampleBlock}>
                      <Text style={styles.fieldLabel}>Notes</Text>
                      <Text style={styles.cardDescription}>{rule.notes}</Text>
                    </View>

                    {rule.warningText ? (
                      <InfoBanner
                        variant="warning"
                        title="Check first"
                        description={rule.warningText}
                        style={styles.warningBanner}
                      />
                    ) : null}
                  </AppCard>
                ))}
              </View>
            )}
          </View>
        </>
      ) : null}

      <AppButton
        fullWidth
        variant="outline"
        accessibilityHint="Returns to the Japan Life Dashboard"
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
  section: {
    gap: Spacing.md,
  },
  locationCard: {
    gap: Spacing.md,
  },
  currentLocationLabel: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '600',
  },
  currentLocation: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  locationChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  locationChoice: {
    flexGrow: 1,
    flexBasis: 180,
    minHeight: 76,
    padding: Spacing.md,
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.md,
  },
  locationChoiceSelected: {
    backgroundColor: Colors.light.softRed,
    borderColor: Colors.light.primary,
  },
  locationChoicePressed: {
    transform: [{ scale: 0.99 }],
  },
  locationChoiceTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '700',
  },
  locationChoiceTitleSelected: {
    color: Colors.light.primary,
  },
  locationChoiceDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  helperText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  reminderCard: {
    gap: Spacing.sm,
  },
  cardEyebrow: {
    color: Colors.light.primary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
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
  categoryList: {
    gap: Spacing.md,
  },
  categoryCard: {
    gap: Spacing.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  categoryTitleBlock: {
    flex: 1,
    gap: Spacing.xs,
  },
  statusPill: {
    minWidth: 104,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    backgroundColor: Colors.light.background,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.pill,
  },
  statusPillUrgent: {
    backgroundColor: Colors.light.softYellow,
    borderColor: Colors.light.warning,
  },
  statusText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
  },
  statusTextUrgent: {
    color: Colors.light.warning,
  },
  statusDay: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
  },
  exampleBlock: {
    gap: Spacing.xs,
  },
  fieldLabel: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
  },
  warningBanner: {
    padding: Spacing.md,
  },
});
