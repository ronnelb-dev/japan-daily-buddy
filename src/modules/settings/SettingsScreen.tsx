import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useStoredState } from '@/hooks/useStoredState';
import { deleteAllAppData } from '@/services/storage/storage';
import type { LanguagePreference, UserProfile } from '@/types/user';

type ProfileForm = {
  displayName: string;
  languagePreference: LanguagePreference;
  prefecture: string;
  city: string;
  ward: string;
  beginnerMode: boolean;
};

const DEFAULT_FORM: ProfileForm = {
  displayName: '',
  languagePreference: 'en',
  prefecture: '',
  city: '',
  ward: '',
  beginnerMode: true,
};

const LANGUAGE_OPTIONS: Array<{
  value: LanguagePreference;
  label: string;
  description: string;
}> = [
  { value: 'en', label: 'English', description: 'Simple English guidance' },
  { value: 'taglish', label: 'Taglish', description: 'Friendly English and Filipino mix' },
  { value: 'jp', label: 'Japanese', description: 'Saved for future Japanese UI support' },
];

function formFromProfile(profile: UserProfile | null): ProfileForm {
  if (!profile) return DEFAULT_FORM;

  return {
    displayName: profile.displayName,
    languagePreference: profile.languagePreference,
    prefecture: profile.prefecture ?? '',
    city: profile.city ?? '',
    ward: profile.ward ?? '',
    beginnerMode: profile.beginnerMode,
  };
}

export function SettingsScreen() {
  const {
    value: storedProfile,
    isLoading,
    isSaving,
    error: storageError,
    reload,
    save,
  } = useStoredState<UserProfile | null>(STORAGE_KEYS.USER_PROFILE, null);
  const [form, setForm] = useState<ProfileForm>(DEFAULT_FORM);
  const [displayNameError, setDisplayNameError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'saved' | 'deleted'>('idle');
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading) {
      setForm(formFromProfile(storedProfile));
    }
  }, [isLoading, storedProfile]);

  const updateField = <Key extends keyof ProfileForm>(key: Key, value: ProfileForm[Key]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setStatus('idle');

    if (key === 'displayName' && typeof value === 'string' && value.trim()) {
      setDisplayNameError(null);
    }
  };

  const handleSave = async () => {
    const displayName = form.displayName.trim();

    if (!displayName) {
      setDisplayNameError('Enter the name you want the app to use.');
      return;
    }

    const now = new Date().toISOString();
    const nextProfile: UserProfile = {
      displayName,
      languagePreference: form.languagePreference,
      prefecture: form.prefecture.trim() || undefined,
      city: form.city.trim() || undefined,
      ward: form.ward.trim() || undefined,
      beginnerMode: form.beginnerMode,
      createdAt: storedProfile?.createdAt ?? now,
      updatedAt: now,
    };

    const didSave = await save(nextProfile);

    if (didSave) {
      setForm(formFromProfile(nextProfile));
      setDisplayNameError(null);
      setStatus('saved');
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setDeleteError(null);

    try {
      await deleteAllAppData();
      setForm(DEFAULT_FORM);
      setDisplayNameError(null);
      setIsConfirmingDelete(false);
      setStatus('deleted');
      await reload();
    } catch (caughtError) {
      setDeleteError(
        caughtError instanceof Error ? caughtError.message : 'Local data could not be deleted.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent}>
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={styles.screenTitle}>
          Settings
        </Text>
        <Text style={styles.screenSubtitle}>
          Personalize your daily helper. Your information stays on this device.
        </Text>
      </View>

      {isLoading ? (
        <AppCard style={styles.loadingCard}>
          <ActivityIndicator color={Colors.light.primary} />
          <Text style={styles.helperText}>Loading your local profile…</Text>
        </AppCard>
      ) : (
        <>
          {status === 'saved' ? (
            <InfoBanner
              variant="success"
              title="Your info is saved"
              description="The Home greeting will use your saved display name."
            />
          ) : null}

          {status === 'deleted' ? (
            <InfoBanner
              variant="success"
              title="Local data deleted"
              description="Japan Daily Buddy has returned to its first-use defaults."
            />
          ) : null}

          {storageError ? (
            <InfoBanner variant="danger" title="Local storage problem" description={storageError} />
          ) : null}

          <View style={styles.section}>
            <SectionHeader
              title="Your profile"
              description="This helps the app use a friendlier greeting and relevant local details."
            />
            <AppCard style={styles.formCard}>
              <AppTextInput
                label="Display name"
                value={form.displayName}
                placeholder="How should we greet you?"
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="next"
                error={displayNameError ?? undefined}
                onChangeText={(value) => updateField('displayName', value)}
              />

              <AppTextInput
                label="Prefecture"
                value={form.prefecture}
                placeholder="Example: Tokyo"
                autoCapitalize="words"
                returnKeyType="next"
                onChangeText={(value) => updateField('prefecture', value)}
              />

              <View style={styles.locationRow}>
                <AppTextInput
                  label="City"
                  value={form.city}
                  placeholder="Example: Shinjuku"
                  autoCapitalize="words"
                  returnKeyType="next"
                  containerStyle={styles.locationField}
                  onChangeText={(value) => updateField('city', value)}
                />
                <AppTextInput
                  label="Ward"
                  value={form.ward}
                  placeholder="Optional"
                  autoCapitalize="words"
                  returnKeyType="done"
                  containerStyle={styles.locationField}
                  onChangeText={(value) => updateField('ward', value)}
                />
              </View>
            </AppCard>
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Language preference"
              description="Japanese is saved now for future interface support."
            />
            <View accessibilityRole="radiogroup" style={styles.choiceList}>
              {LANGUAGE_OPTIONS.map((option) => {
                const isSelected = form.languagePreference === option.value;

                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityLabel={option.label}
                    accessibilityHint={option.description}
                    accessibilityState={{ checked: isSelected }}
                    onPress={() => updateField('languagePreference', option.value)}
                    style={({ pressed }) => [
                      styles.choice,
                      isSelected && styles.choiceSelected,
                      pressed && styles.choicePressed,
                    ]}>
                    <View style={[styles.radio, isSelected && styles.radioSelected]}>
                      {isSelected ? <View style={styles.radioDot} /> : null}
                    </View>
                    <View style={styles.choiceCopy}>
                      <Text style={styles.choiceLabel}>{option.label}</Text>
                      <Text style={styles.choiceDescription}>{option.description}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.section}>
            <SectionHeader
              title="Guidance"
              description="Choose how much step-by-step help you prefer."
            />
            <AppCard style={styles.switchCard}>
              <View style={styles.switchCopy}>
                <Text style={styles.cardTitle}>Beginner mode</Text>
                <Text style={styles.helperText}>
                  Save your preference for simpler explanations in future modules.
                </Text>
              </View>
              <Switch
                accessibilityLabel="Beginner mode"
                accessibilityHint="Saves a preference for more step-by-step guidance"
                value={form.beginnerMode}
                trackColor={{
                  false: Colors.light.disabled,
                  true: Colors.light.softRed,
                }}
                thumbColor={form.beginnerMode ? Colors.light.primary : Colors.light.card}
                onValueChange={(value) => updateField('beginnerMode', value)}
              />
            </AppCard>
          </View>

          <AppButton fullWidth loading={isSaving} onPress={() => void handleSave()}>
            Save my info
          </AppButton>

          <InfoBanner
            title="Your privacy"
            description="For this MVP, your profile is stored only on this device. It is not uploaded, synced, or sent to an AI service."
          />

          <View style={styles.section}>
            <SectionHeader
              title="Local data"
              description="Remove Japan Daily Buddy information saved on this device."
            />
            <AppCard style={styles.deleteCard}>
              {deleteError ? (
                <InfoBanner variant="danger" title="Could not delete data" description={deleteError} />
              ) : null}

              {isConfirmingDelete ? (
                <>
                  <Text style={styles.cardTitle}>Delete all local app data?</Text>
                  <Text style={styles.helperText}>
                    This removes your profile and all current Japan Daily Buddy records. This
                    action cannot be undone.
                  </Text>
                  <View style={styles.deleteActions}>
                    <AppButton
                      variant="outline"
                      disabled={isDeleting}
                      style={styles.actionButton}
                      onPress={() => {
                        setIsConfirmingDelete(false);
                        setDeleteError(null);
                      }}>
                      Cancel
                    </AppButton>
                    <AppButton
                      variant="danger"
                      loading={isDeleting}
                      style={styles.actionButton}
                      onPress={() => void handleDelete()}>
                      Delete local data
                    </AppButton>
                  </View>
                </>
              ) : (
                <>
                  <Text style={styles.helperText}>
                    Use this if you want to reset the app on this device.
                  </Text>
                  <AppButton
                    variant="outline"
                    fullWidth
                    onPress={() => {
                      setStatus('idle');
                      setIsConfirmingDelete(true);
                    }}>
                    Delete local data
                  </AppButton>
                </>
              )}
            </AppCard>
          </View>
        </>
      )}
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
  loadingCard: {
    minHeight: 140,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  formCard: {
    gap: Spacing.lg,
  },
  locationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  locationField: {
    flexGrow: 1,
    flexBasis: 220,
  },
  choiceList: {
    gap: Spacing.sm,
  },
  choice: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.lg,
  },
  choiceSelected: {
    backgroundColor: Colors.light.softRed,
    borderColor: Colors.light.primary,
  },
  choicePressed: {
    opacity: 0.75,
  },
  radio: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.light.disabledText,
    borderRadius: Radius.pill,
  },
  radioSelected: {
    borderColor: Colors.light.primary,
  },
  radioDot: {
    width: 12,
    height: 12,
    backgroundColor: Colors.light.primary,
    borderRadius: Radius.pill,
  },
  choiceCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  choiceLabel: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 21,
    fontWeight: '600',
  },
  choiceDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  switchCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  cardTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '600',
  },
  helperText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  deleteCard: {
    gap: Spacing.lg,
  },
  deleteActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  actionButton: {
    flexGrow: 1,
    flexBasis: 180,
  },
});
