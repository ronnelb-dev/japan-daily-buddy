import { useMemo, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { useGarbageSettingsSync } from '@/hooks/useGarbageSettingsSync';
import { useStoredState } from '@/hooks/useStoredState';
import type {
  GarbageCategory,
  GarbageLocationSettings,
  GarbageRule,
} from '@/modules/garbage/garbage.types';
import {
  GARBAGE_CATEGORY_LABELS,
  formatGarbageSource,
  formatCollectionDays,
  formatGarbageLocation,
  getAvailableGarbageLocations,
  getGarbageDataStatus,
  getGarbageRulesByCategory,
  getGarbageRulesForLocation,
  getNextCollectionDay,
  getNextCollectionReminder,
  hasGarbageLocation,
  isSameGarbageLocation,
  normalizeGarbageLocation,
  searchGarbageRulesByItem,
} from '@/modules/garbage/garbage.utils';
import {
  createGarbageSettingsRecord,
  normalizeStoredGarbageSettings,
  toGarbageLocation,
  type GarbageSettingsRecord,
} from '@/types/garbageSettings';
import type { UserProfile } from '@/types/user';
import { useUserProfile } from '@/hooks/useUserProfile';

const DISCLAIMER =
  'Trash rules vary by city and ward. This app may contain sample or manually verified data. Always confirm important rules with your local city or ward.';

const DATA_STATUS_LABELS = {
  sample: 'Sample data',
  verified: 'Verified',
  needsVerification: 'Needs verification',
} as const;

function profileLocation(profile: UserProfile | null): GarbageLocationSettings | null {
  return normalizeGarbageLocation(profile);
}

function findMockLocation(location: GarbageLocationSettings | null) {
  if (!location) return null;

  return getAvailableGarbageLocations().find((mockLocation) =>
    isSameGarbageLocation(mockLocation, location),
  ) ?? null;
}

function getGarbageTone(status: string) {
  if (status === 'Today' || status === 'Tomorrow') return 'urgent';
  return 'normal';
}

function DataStatusBadge({ status }: { status: keyof typeof DATA_STATUS_LABELS }) {
  return (
    <View
      style={[
        styles.dataStatusBadge,
        status === 'verified' && styles.dataStatusBadgeVerified,
        status === 'needsVerification' && styles.dataStatusBadgeNeedsVerification,
      ]}>
      <Text style={styles.dataStatusText}>{DATA_STATUS_LABELS[status]}</Text>
    </View>
  );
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

function GarbageSection({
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

function TodayRuleCard({ rule }: { rule: GarbageRule }) {
  const nextCollection = getNextCollectionDay(rule);
  const tone = getGarbageTone(nextCollection.status);

  return (
    <AppCard style={[styles.todayRuleCard, tone === 'urgent' && styles.todayRuleCardUrgent]}>
      <View style={styles.todayRuleHeader}>
        <View style={styles.todayRuleCopy}>
          <Text style={styles.cardEyebrow}>Today’s disposal</Text>
          <Text style={styles.cardTitle}>{GARBAGE_CATEGORY_LABELS[rule.category]}</Text>
          <Text style={styles.cardDescription}>
            Collect this on {nextCollection.dayLabel}. {formatCollectionDays(rule.collectionDays)}
          </Text>
        </View>
        <CollectionStatusPill rule={rule} />
      </View>

      <View style={styles.summaryLine}>
        <Text style={styles.fieldLabel}>Example items</Text>
        <Text style={styles.cardDescription}>{rule.exampleItems.join(', ')}</Text>
      </View>

      <View style={styles.summaryLine}>
        <Text style={styles.fieldLabel}>Rule</Text>
        <Text style={styles.cardDescription}>{rule.notes}</Text>
      </View>

      <View style={styles.summaryLine}>
        <Text style={styles.fieldLabel}>Preparation</Text>
        <Text style={styles.cardDescription}>{rule.preparationRules.join(' · ')}</Text>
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
  );
}

function CategoryCard({ rule }: { rule: GarbageRule }) {
  const nextCollection = getNextCollectionDay(rule);
  const isUrgent = nextCollection.status === 'Today' || nextCollection.status === 'Tomorrow';

  return (
    <AppCard style={styles.categoryCard}>
      <View style={styles.categoryHeader}>
        <View style={styles.categoryTitleBlock}>
          <Text style={styles.cardTitle}>{GARBAGE_CATEGORY_LABELS[rule.category]}</Text>
          <Text style={styles.cardDescription}>{formatCollectionDays(rule.collectionDays)}</Text>
        </View>
        <CollectionStatusPill rule={rule} />
      </View>

      <View style={styles.summaryLine}>
        <Text style={styles.fieldLabel}>Example items</Text>
        <Text style={styles.cardDescription}>{rule.exampleItems.join(', ')}</Text>
      </View>

      <View style={styles.summaryLine}>
        <Text style={styles.fieldLabel}>Notes</Text>
        <Text style={styles.cardDescription}>{rule.notes}</Text>
      </View>

      {rule.collectionTimeNote ? (
        <View style={styles.summaryLine}>
          <Text style={styles.fieldLabel}>Time note</Text>
          <Text style={styles.cardDescription}>{rule.collectionTimeNote}</Text>
        </View>
      ) : null}

      <View style={styles.summaryLine}>
        <Text style={styles.fieldLabel}>Preparation</Text>
        <Text style={styles.cardDescription}>{rule.preparationRules.join(' · ')}</Text>
      </View>

      {rule.warningText ? (
        <InfoBanner
          variant="warning"
          title="Watch out"
          description={rule.warningText}
          style={styles.warningBanner}
        />
      ) : null}

      {isUrgent ? <View style={styles.urgentAccent} /> : null}
    </AppCard>
  );
}

function LocationChip({
  location,
  isSelected,
  isSaving,
  onPress,
}: {
  location: GarbageLocationSettings;
  isSelected: boolean;
  isSaving: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Use ${formatGarbageLocation(location)}`}
      accessibilityState={{ selected: isSelected, busy: isSaving }}
      disabled={isSaving}
      onPress={onPress}
      style={({ pressed }) => [
        styles.locationChoice,
        isSelected && styles.locationChoiceSelected,
        pressed && styles.locationChoicePressed,
      ]}>
      <Text style={[styles.locationChoiceTitle, isSelected && styles.locationChoiceTitleSelected]}>
        {location.prefecture} / {location.ward}
      </Text>
      <Text style={styles.locationChoiceDescription}>{location.city} location rules</Text>
    </Pressable>
  );
}

export function GarbageScreen() {
  const router = useRouter();
  const {
    value: savedLocation,
    isSaving,
    error: garbageStorageError,
    save: saveGarbageLocation,
    reload: reloadGarbageLocation,
  } = useStoredState<GarbageSettingsRecord | null>(STORAGE_KEYS.GARBAGE_SETTINGS, null);
  const {
    syncSettings: garbageSyncSettings,
    isRefreshing: isLoadingGarbageSync,
    isSyncing: isSavingGarbageSync,
    error: garbageSyncError,
    syncNow: syncGarbageSettingsNow,
  } = useGarbageSettingsSync();
  const { value: storedProfile } = useUserProfile();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<GarbageCategory | null>(null);
  const normalizedSavedLocation = toGarbageLocation(normalizeStoredGarbageSettings(savedLocation));
  const fallbackProfileLocation = findMockLocation(profileLocation(storedProfile));
  const beginnerMode = storedProfile?.beginnerMode ?? true;
  const selectedLocation = normalizedSavedLocation ?? fallbackProfileLocation;
  const hasSelectedLocation = hasGarbageLocation(selectedLocation);
  const allKnownLocations = getAvailableGarbageLocations();

  const locationRules = useMemo(
    () => getGarbageRulesForLocation(selectedLocation),
    [selectedLocation],
  );
  const filteredRules = useMemo(
    () => searchGarbageRulesByItem(getGarbageRulesForLocation(selectedLocation), query),
    [selectedLocation, query],
  );
  const categoryRules = useMemo(() => {
    if (!selectedCategory) return locationRules;
    return getGarbageRulesByCategory(locationRules, selectedCategory);
  }, [locationRules, selectedCategory]);
  const displayedRules = selectedCategory ? categoryRules : filteredRules;
  const locationDataStatus =
    hasSelectedLocation && locationRules.length > 0 ? getGarbageDataStatus(locationRules) : null;
  const reminder = useMemo(() => getNextCollectionReminder(locationRules), [locationRules]);
  const todayRules = useMemo(
    () => locationRules.filter((rule) => getNextCollectionDay(rule).status === 'Today'),
    [locationRules],
  );
  const tomorrowRules = useMemo(
    () => locationRules.filter((rule) => getNextCollectionDay(rule).status === 'Tomorrow'),
    [locationRules],
  );

  const handleSelectLocation = async (location: GarbageLocationSettings) => {
    const locationRulesForSelection = getGarbageRulesForLocation(location);
    const selectedCategories = Array.from(
      new Set(locationRulesForSelection.map((rule) => rule.category)),
    );
    await saveGarbageLocation(
      createGarbageSettingsRecord(
        location,
        selectedCategories,
        normalizeStoredGarbageSettings(savedLocation),
      ),
    );
    await reloadGarbageLocation();
    setQuery('');
    setSelectedCategory(null);
  };

  const handleSyncGarbageSettingsNow = async () => {
    const result = await syncGarbageSettingsNow();
    if (result.ok) {
      await reloadGarbageLocation();
    }
  };

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled">
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Garbage Helper
        </Text>
        <Text style={styles.screenSubtitle}>
          {beginnerMode
            ? 'Sample sorting and collection guidance for daily life in Japan.'
            : 'Sample sorting and collection guidance for daily life in Japan.'}
        </Text>
      </View>

      <AppCard style={styles.heroCard}>
        <View style={styles.heroCopy}>
          <Text style={styles.cardEyebrow}>Quick answer</Text>
          <Text style={styles.heroTitle}>
            {hasSelectedLocation && selectedLocation
              ? `${formatGarbageLocation(selectedLocation)}`
              : 'Choose your city or ward'}
          </Text>
          <Text style={styles.cardDescription}>
            {hasSelectedLocation && locationRules.length > 0
              ? beginnerMode
                ? 'See today’s pickup, what is next, and the rules that matter most.'
                : `See what can go out today, what is next, and what rules matter most.`
              : 'Pick a sample location to see today’s disposal guidance.'}
          </Text>
        </View>

        <View style={styles.heroStatsRow}>
          <View style={styles.heroStat}>
            <Text style={styles.statLabel}>Today</Text>
            <Text style={styles.statValue}>
              {todayRules.length > 0 ? `${todayRules.length}` : '0'}
            </Text>
            <Text style={styles.statHint}>
              {todayRules.length > 0 ? 'categories go out today' : 'no categories due today'}
            </Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.statLabel}>Tomorrow</Text>
            <Text style={styles.statValue}>
              {tomorrowRules.length > 0 ? `${tomorrowRules.length}` : '0'}
            </Text>
            <Text style={styles.statHint}>
              {tomorrowRules.length > 0 ? 'categories due tomorrow' : 'nothing urgent tomorrow'}
            </Text>
          </View>
          <View style={styles.heroStat}>
            <Text style={styles.statLabel}>Location</Text>
            <Text style={styles.statValue}>{hasSelectedLocation ? 'Set' : 'Empty'}</Text>
            <Text style={styles.statHint}>
              {hasSelectedLocation ? 'sample rules loaded' : 'choose a sample ward'}
            </Text>
          </View>
        </View>

        {hasSelectedLocation && locationRules.length > 0 ? (
          <View style={styles.heroMetaRow}>
            <DataStatusBadge status={getGarbageDataStatus(locationRules)} />
            <Text style={styles.heroMetaText}>{formatGarbageSource(locationRules[0])}</Text>
          </View>
        ) : null}
      </AppCard>

      <InfoBanner
        title={
          locationDataStatus === 'verified'
            ? 'Verified trash rules'
            : locationDataStatus === 'needsVerification'
              ? 'Trash rules need verification'
              : 'Sample trash rules'
        }
        description={beginnerMode ? 'Always confirm local trash rules before you go out.' : DISCLAIMER}
      />

      {garbageStorageError ? (
        <InfoBanner
          variant="warning"
          title="Garbage settings issue"
          description={garbageStorageError}
        />
      ) : null}

      {garbageSyncError ? (
        <InfoBanner
          variant="danger"
          title="Garbage settings sync issue"
          description={garbageSyncError}
        />
      ) : null}

      <GarbageSection
        title="Your sample location"
        description={
          beginnerMode
            ? 'Choose one mock city or ward. It drives today and tomorrow guidance.'
            : 'Choose one sample city or ward. The selected location drives today and tomorrow guidance.'
        }>
        <AppCard style={styles.locationCard}>
          <Text style={styles.currentLocationLabel}>Current selected location</Text>
          <Text style={styles.currentLocation}>
            {hasSelectedLocation && selectedLocation
              ? formatGarbageLocation(selectedLocation)
              : 'No city or ward selected yet'}
          </Text>

          {hasSelectedLocation && locationRules.length > 0 ? (
            <View style={styles.locationMetaRow}>
              <DataStatusBadge status={getGarbageDataStatus(locationRules)} />
              <Text style={styles.locationMetaText}>{formatGarbageSource(locationRules[0])}</Text>
            </View>
          ) : null}

          {hasSelectedLocation && locationRules.length > 0 && !beginnerMode ? (
            <Text style={styles.locationMetaText}>
              {locationRules[0].sourceName} · Last checked {new Date(locationRules[0].lastCheckedAt).toLocaleDateString()}
            </Text>
          ) : null}

          <View style={styles.locationChoices}>
            {allKnownLocations.map((location) => {
              const isSelected = selectedLocation
                ? isSameGarbageLocation(location, selectedLocation)
                : false;

              return (
                <LocationChip
                  key={`${location.prefecture}-${location.city}-${location.ward}`}
                  location={location}
                  isSelected={isSelected}
                  isSaving={isSaving}
                  onPress={() => void handleSelectLocation(location)}
                />
              );
            })}
          </View>

          {fallbackProfileLocation && !normalizedSavedLocation ? (
            <Text style={styles.helperText}>
              {beginnerMode
                ? 'We found this mock location from your Settings profile.'
                : 'We found this mock location from your Settings profile. Save a choice here if you want a separate garbage location.'}
            </Text>
          ) : null}
        </AppCard>
      </GarbageSection>

      <GarbageSection
        title="Cloud sync"
        description={
          beginnerMode
            ? 'Optional backup for the selected location and reminder preferences.'
            : 'Optional backup for the selected location and reminder preferences only.'
        }>
        <AppCard style={styles.syncCard}>
          <InfoBanner
            variant={garbageSyncSettings.syncGarbageSettings ? 'success' : 'info'}
            title={garbageSyncSettings.syncGarbageSettings ? 'Cloud backup is on' : 'Local only'}
            description={
              garbageSyncSettings.syncGarbageSettings
                ? 'Garbage settings are backed up to your Supabase account.'
                : 'Garbage settings stay on this device until you enable cloud backup.'
            }
          />

          <Text style={styles.helperText}>
            {garbageSyncSettings.syncGarbageSettings
              ? beginnerMode
                ? 'Garbage settings stay on this device and sync when cloud backup is available.'
                : 'Garbage settings are saved on this device. They will sync when cloud backup is available.'
              : beginnerMode
                ? 'Cloud backup is off. Your selected location and reminder preferences remain local-only.'
                : 'Cloud backup is off. Your selected location and reminder preferences remain local-only.'}
          </Text>

          {garbageSyncSettings.lastGarbageSettingsSyncedAt ? (
            <Text style={styles.helperText}>
              Last synced: {new Date(garbageSyncSettings.lastGarbageSettingsSyncedAt).toLocaleString()}
            </Text>
          ) : null}

          <AppButton
            fullWidth
            variant="primary"
            loading={isLoadingGarbageSync || isSavingGarbageSync}
            disabled={!garbageSyncSettings.syncGarbageSettings}
            onPress={() => void handleSyncGarbageSettingsNow()}>
            Sync now
          </AppButton>
        </AppCard>
      </GarbageSection>

      {!hasSelectedLocation ? (
        <EmptyState
          title="Choose your city or ward so we can show sample trash rules."
          description="Tokyo / Shinjuku and Osaka / Naniwa are available as sample locations."
        />
      ) : null}

      {hasSelectedLocation && locationRules.length === 0 ? (
        <EmptyState
          title="No sample rules found for this location yet."
          description="Try another sample location or check collection details with your city or ward office."
        />
      ) : null}

      {hasSelectedLocation && locationRules.length > 0 ? (
        <>
          <GarbageSection
            title="Source and status"
            description={
              beginnerMode
                ? 'Check whether the current location is sample, verified, or still needs confirmation.'
                : 'Use this to see whether the current location is sample, verified, or still needs confirmation.'
            }>
            <AppCard style={styles.sourceCard}>
              <View style={styles.sourceHeader}>
                <DataStatusBadge status={getGarbageDataStatus(locationRules)} />
                <Text style={styles.sourceName}>{locationRules[0].sourceName}</Text>
              </View>
              {!beginnerMode ? (
                <>
                  <Text style={styles.helperText}>{locationRules[0].sourceUrl}</Text>
                  <Text style={styles.helperText}>
                    Last checked {new Date(locationRules[0].lastCheckedAt).toLocaleDateString()}
                  </Text>
                </>
              ) : null}
              <AppButton
                variant="outline"
                fullWidth
                onPress={async () => {
                  await Linking.openURL(locationRules[0].sourceUrl);
                }}>
                Open source
              </AppButton>
            </AppCard>
          </GarbageSection>

          <GarbageSection
            title="Today’s disposal"
            description={
              beginnerMode
                ? 'Fast answer first: check this before you go out.'
                : 'Fast answer first: this shows the category you should check before going out.'
            }>
            {reminder ? (
              <TodayRuleCard rule={reminder.rule} />
            ) : (
              <EmptyState
                title="No regular disposal schedule found."
                description="Some items like oversized trash need a reservation or do not have a regular pickup day."
              />
            )}
          </GarbageSection>

          <GarbageSection
            title="What’s next"
            description={
              beginnerMode
                ? 'A quick look ahead so tomorrow is not a surprise.'
                : 'A quick look ahead so tomorrow does not become a surprise.'
            }>
            {tomorrowRules.length > 0 ? (
              <View style={styles.nextList}>
                {tomorrowRules.map((rule) => (
                  <AppCard key={rule.id} style={styles.nextCard}>
                    <View style={styles.categoryHeader}>
                      <View style={styles.categoryTitleBlock}>
                        <Text style={styles.cardTitle}>{GARBAGE_CATEGORY_LABELS[rule.category]}</Text>
                        <Text style={styles.cardDescription}>
                          {formatCollectionDays(rule.collectionDays)}
                        </Text>
                      </View>
                      <CollectionStatusPill rule={rule} />
                    </View>
                    <Text style={styles.fieldLabel}>Example items</Text>
                    <Text style={styles.cardDescription}>{rule.exampleItems.join(', ')}</Text>
                  </AppCard>
                ))}
              </View>
            ) : (
              <EmptyState
                title="Nothing due tomorrow."
                description="That gives you time to prepare for the next scheduled collection day."
              />
            )}
          </GarbageSection>

          <GarbageSection
            title="Search categories"
            description={beginnerMode ? 'Try bottle, cardboard, food, or battery.' : 'Try “bottle”, “cardboard”, “food”, or “battery”.'}>
            <AppTextInput
              label="Search trash item or category"
              value={query}
              placeholder="Example: plastic bottle"
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setQuery}
            />
          </GarbageSection>

          <GarbageSection
            title="Category cards"
            description={beginnerMode ? 'Tap a category to focus the list below.' : 'Tap a category to focus the list below.'}>
            <View style={styles.filterChipRow}>
              <Pressable
                onPress={() => setSelectedCategory(null)}
                style={({ pressed }) => [
                  styles.filterChip,
                  !selectedCategory && styles.filterChipSelected,
                  pressed && styles.filterChipPressed,
                ]}>
                <Text style={[styles.filterChipText, !selectedCategory && styles.filterChipTextSelected]}>
                  All
                </Text>
              </Pressable>
              {Array.from(new Set(locationRules.map((rule) => rule.category))).map((category) => {
                const active = selectedCategory === category;
                return (
                  <Pressable
                    key={category}
                    onPress={() => setSelectedCategory(category)}
                    style={({ pressed }) => [
                      styles.filterChip,
                      active && styles.filterChipSelected,
                      pressed && styles.filterChipPressed,
                    ]}>
                    <Text style={[styles.filterChipText, active && styles.filterChipTextSelected]}>
                      {GARBAGE_CATEGORY_LABELS[category]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </GarbageSection>

          <GarbageSection
            title="All categories"
            description={
              beginnerMode
                ? `${displayedRules.length} of ${locationRules.length} categories`
                : `${displayedRules.length} of ${locationRules.length} categories shown`
            }>
            {displayedRules.length === 0 ? (
              <EmptyState
                title="No matching trash item found."
                description="Try a broader search or clear the search field."
              />
            ) : (
              <View style={styles.categoryList}>
                {displayedRules.map((rule) => (
                  <CategoryCard key={rule.id} rule={rule} />
                ))}
              </View>
            )}
          </GarbageSection>
        </>
      ) : null}

      <InfoBanner
        variant="info"
        title="Local reference"
        description="Trash rules differ by ward and city. The sample data helps you decide quickly, but always confirm with your local guide."
      />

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
  heroCard: {
    gap: Spacing.lg,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.xl,
  },
  heroCopy: {
    gap: Spacing.xs,
  },
  heroTitle: {
    color: Colors.light.textPrimary,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
  heroStatsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  heroStat: {
    flexGrow: 1,
    flexBasis: 100,
    gap: Spacing.xs,
    padding: Spacing.md,
    backgroundColor: Colors.light.softBlue,
    borderRadius: Radius.lg,
  },
  heroMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    alignItems: 'center',
  },
  heroMetaText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
  statLabel: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  statValue: {
    color: Colors.light.textPrimary,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
  statHint: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
  },
  section: {
    gap: Spacing.md,
  },
  locationCard: {
    gap: Spacing.md,
  },
  syncCard: {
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
  locationMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  locationMetaText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
  sourceCard: {
    gap: Spacing.md,
  },
  sourceHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sourceName: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '700',
  },
  dataStatusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.light.softBlue,
  },
  dataStatusBadgeVerified: {
    backgroundColor: Colors.light.softGreen,
  },
  dataStatusBadgeNeedsVerification: {
    backgroundColor: Colors.light.softYellow,
  },
  dataStatusText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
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
  cardEyebrow: {
    color: Colors.light.primary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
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
  todayRuleCard: {
    gap: Spacing.md,
    borderColor: Colors.light.border,
  },
  todayRuleCardUrgent: {
    backgroundColor: Colors.light.softYellow,
    borderColor: Colors.light.warning,
  },
  todayRuleHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  todayRuleCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  summaryLine: {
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
  categoryList: {
    gap: Spacing.md,
  },
  filterChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.light.border,
    backgroundColor: Colors.light.card,
  },
  filterChipSelected: {
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.softRed,
  },
  filterChipPressed: {
    opacity: 0.8,
  },
  filterChipText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 20,
    fontWeight: '600',
  },
  filterChipTextSelected: {
    color: Colors.light.primary,
  },
  categoryCard: {
    gap: Spacing.md,
  },
  categoryHeader: {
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
  nextList: {
    gap: Spacing.md,
  },
  nextCard: {
    gap: Spacing.sm,
  },
  urgentAccent: {
    height: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.light.warning,
  },
  infoBanner: {
    padding: Spacing.md,
  },
});
