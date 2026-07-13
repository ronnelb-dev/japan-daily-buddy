import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useOnboarding } from '@/hooks/useOnboarding';
import { useStoredState } from '@/hooks/useStoredState';
import type { LanguagePreference, UserProfile } from '@/types/user';

type OnboardingStep = 0 | 1 | 2 | 3 | 4;

const LANGUAGE_OPTIONS: Array<{
  value: LanguagePreference;
  label: string;
  description: string;
}> = [
  { value: 'en', label: 'English', description: 'Simple, direct guidance' },
  { value: 'taglish', label: 'Taglish', description: 'Friendly English and Filipino mix' },
];

function StepPill({ step, total }: { step: number; total: number }) {
  return (
    <View style={styles.stepPill}>
      <Text style={styles.stepPillText}>
        Step {step} of {total}
      </Text>
    </View>
  );
}

function ChoiceCard({
  title,
  description,
  selected,
  onPress,
}: {
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <AppCard style={[styles.choiceCard, selected && styles.choiceCardSelected]}>
      <Text style={styles.choiceTitle}>{title}</Text>
      <Text style={styles.choiceDescription}>{description}</Text>
      <AppButton variant={selected ? 'primary' : 'outline'} fullWidth onPress={onPress}>
        {selected ? 'Selected' : 'Choose'}
      </AppButton>
    </AppCard>
  );
}

export function OnboardingScreen() {
  const router = useRouter();
  const { value: storedProfile, save: saveProfile } = useStoredState<UserProfile | null>(
    STORAGE_KEYS.USER_PROFILE,
    null,
  );
  const { isSaving: isSavingFlag, markCompleted } = useOnboarding();
  const [step, setStep] = useState<OnboardingStep>(0);
  const [languagePreference, setLanguagePreference] = useState<LanguagePreference>(
    storedProfile?.languagePreference === 'taglish' ? 'taglish' : 'en',
  );
  const [beginnerMode, setBeginnerMode] = useState(storedProfile?.beginnerMode ?? true);
  const [isSaving, setIsSaving] = useState(false);

  const totalSteps = 5;
  const isLastStep = step === totalSteps - 1;
  const persistAndFinish = async () => {
    setIsSaving(true);
    const now = new Date().toISOString();
    const nextProfile: UserProfile = {
      displayName: storedProfile?.displayName ?? '',
      languagePreference,
      prefecture: storedProfile?.prefecture,
      city: storedProfile?.city,
      ward: storedProfile?.ward,
      beginnerMode,
      createdAt: storedProfile?.createdAt ?? now,
      updatedAt: now,
    };

    try {
      await saveProfile(nextProfile);
      await markCompleted();
      router.replace('/');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSkip = async () => {
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      await saveProfile({
        displayName: storedProfile?.displayName ?? '',
        languagePreference,
        prefecture: storedProfile?.prefecture,
        city: storedProfile?.city,
        ward: storedProfile?.ward,
        beginnerMode,
        createdAt: storedProfile?.createdAt ?? now,
        updatedAt: now,
      });
      await markCompleted();
      router.replace('/');
    } finally {
      setIsSaving(false);
    }
  };

  const content = (() => {
    switch (step) {
      case 0:
        return (
          <AppCard style={styles.heroCard}>
            <Text style={styles.heroTitle}>A friendly daily-life helper for Japan</Text>
            <Text style={styles.bodyText}>
              Japan Daily Buddy helps foreigners handle everyday life with simple, local-first
              tools for trash, phrases, expenses, documents, groceries, and more.
            </Text>
            <InfoBanner
              variant="info"
              title="Built for calm first steps"
              description="You can explore at your own pace and come back later from Settings."
            />
          </AppCard>
        );
      case 1:
        return (
          <AppCard style={styles.heroCard}>
            <Text style={styles.cardTitle}>Daily life tools</Text>
            <Text style={styles.bodyText}>
              The app helps with expenses, trash reminders, train pass helper, move-in checklist,
              and the emergency guide.
            </Text>
            <View style={styles.bulletList}>
              {['Expenses', 'Trash reminders', 'Train pass helper', 'Move-in checklist', 'Emergency guide'].map(
                (item) => (
                  <Text key={item} style={styles.bulletText}>
                    • {item}
                  </Text>
                ),
              )}
            </View>
          </AppCard>
        );
      case 2:
        return (
          <AppCard style={styles.heroCard}>
            <Text style={styles.cardTitle}>Japanese help</Text>
            <Text style={styles.bodyText}>
              Use quick help for clinic visits, conversation, work phrases, document summaries,
              and grocery labels.
            </Text>
            <View style={styles.bulletList}>
              {[
                'Clinic phrases',
                'Conversation help',
                'Work phrases',
                'Document help',
                'Grocery label help',
              ].map((item) => (
                <Text key={item} style={styles.bulletText}>
                  • {item}
                </Text>
              ))}
            </View>
          </AppCard>
        );
      case 3:
        return (
          <AppCard style={styles.heroCard}>
            <Text style={styles.cardTitle}>Privacy first</Text>
            <Text style={styles.bodyText}>
              Guest mode works without login. Local data stays on your device by default. Gemini AI
              only sends data online after you confirm. Cloud backup is optional.
            </Text>
            <InfoBanner
              variant="warning"
              title="Local-first by default"
              description="You can use the app without signing in, then decide later if you want cloud backup."
            />
          </AppCard>
        );
      case 4:
        return (
          <AppCard style={styles.heroCard}>
            <Text style={styles.cardTitle}>Get started</Text>
            <Text style={styles.bodyText}>
              Choose your preferred language and beginner mode. You can set your city or ward
              later in Settings.
            </Text>
            <View style={styles.optionRow}>
              {LANGUAGE_OPTIONS.map((option) => (
                <View key={option.value} style={styles.optionColumn}>
                  <ChoiceCard
                    title={option.label}
                    description={option.description}
                    selected={languagePreference === option.value}
                    onPress={() => setLanguagePreference(option.value)}
                  />
                </View>
              ))}
            </View>

            <AppCard style={styles.toggledCard}>
              <Text style={styles.cardTitle}>Beginner mode</Text>
              <Text style={styles.bodyText}>
                Turn this on if you want gentler explanations and step-by-step guidance.
              </Text>
              <View style={styles.toggleRow}>
                <AppButton
                  variant={beginnerMode ? 'primary' : 'outline'}
                  fullWidth
                  onPress={() => setBeginnerMode(true)}>
                  On
                </AppButton>
                <AppButton
                  variant={!beginnerMode ? 'primary' : 'outline'}
                  fullWidth
                  onPress={() => setBeginnerMode(false)}>
                  Off
                </AppButton>
              </View>
            </AppCard>
          </AppCard>
        );
    }
  })();

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent}>
      <View style={styles.headerRow}>
        <SectionHeader
          title={
            step === 0
              ? 'Welcome to Japan Daily Buddy'
              : step === 1
                ? 'Daily Life Tools'
                : step === 2
                  ? 'Japanese Help'
                  : step === 3
                    ? 'Privacy First'
                    : 'Get Started'
          }
          description={
            step === 0
              ? 'A friendly daily-life helper for foreigners living in or moving to Japan.'
              : undefined
          }
        />
        <StepPill step={step + 1} total={totalSteps} />
      </View>

      {content}

      <View style={styles.footer}>
        <AppButton variant="outline" fullWidth loading={isSaving || isSavingFlag} onPress={() => void handleSkip()}>
          Skip onboarding
        </AppButton>
        <View style={styles.footerRow}>
          <AppButton
            variant="secondary"
            fullWidth
            disabled={step === 0}
            onPress={() => setStep((current) => (current > 0 ? (current - 1) as OnboardingStep : current))}>
            Back
          </AppButton>
          {!isLastStep ? (
            <AppButton fullWidth onPress={() => setStep((current) => (current + 1) as OnboardingStep)}>
              Next
            </AppButton>
          ) : (
            <AppButton fullWidth loading={isSaving || isSavingFlag} onPress={() => void persistAndFinish()}>
              Get started
            </AppButton>
          )}
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    gap: Spacing.xl,
  },
  headerRow: {
    gap: Spacing.sm,
  },
  stepPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
    backgroundColor: Colors.light.softBlue,
  },
  stepPillText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  heroCard: {
    gap: Spacing.md,
  },
  heroTitle: {
    color: Colors.light.textPrimary,
    fontSize: 24,
    lineHeight: 31,
    fontWeight: '700',
  },
  cardTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  bodyText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  bulletList: {
    gap: Spacing.xs,
  },
  bulletText: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  optionRow: {
    gap: Spacing.md,
  },
  optionColumn: {
    width: '100%',
  },
  choiceCard: {
    gap: Spacing.sm,
  },
  choiceCardSelected: {
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.softRed,
  },
  choiceTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 22,
    fontWeight: '700',
  },
  choiceDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  toggledCard: {
    gap: Spacing.md,
    padding: 0,
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  toggleRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  footer: {
    gap: Spacing.md,
  },
  footerRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
});
