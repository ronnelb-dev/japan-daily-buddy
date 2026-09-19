import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { COPY } from '@/constants/copy';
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

function StepProgress({ step, total }: { step: number; total: number }) {
  return (
    <View style={styles.progressBlock} accessibilityLabel={`Step ${step} of ${total}`}>
      <View style={styles.progressLabels}>
        <Text style={styles.progressEyebrow}>Getting started</Text>
        <Text style={styles.progressCount}>{step} of {total}</Text>
      </View>
      <View style={styles.progressRail}>
        {Array.from({ length: total }, (_, index) => (
          <View key={index} style={[styles.progressSegment, index < step && styles.progressSegmentActive]} />
        ))}
      </View>
    </View>
  );
}

function FeatureRow({ icon, title, description }: { icon: string; title: string; description: string }) {
  return (
    <View style={styles.featureRow}>
      <View style={styles.featureIcon}>
        <Text style={styles.featureIconText}>{icon}</Text>
      </View>
      <View style={styles.featureCopy}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureDescription}>{description}</Text>
      </View>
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
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choiceCard,
        selected && styles.choiceCardSelected,
        pressed && styles.choiceCardPressed,
      ]}>
      <View style={styles.choiceCopy}>
        <Text style={styles.choiceTitle}>{title}</Text>
        <Text style={styles.choiceDescription}>{description}</Text>
      </View>
      <View style={[styles.choiceMark, selected && styles.choiceMarkSelected]}>
        {selected ? <Text style={styles.choiceMarkText}>✓</Text> : null}
      </View>
    </Pressable>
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

  const stepContent = (() => {
    switch (step) {
      case 0:
        return (
          <AppCard style={styles.heroCard}>
            <Text style={styles.heroTitle}>Everyday life in Japan, one small step at a time.</Text>
            <Text style={styles.bodyText}>
              Friendly, practical help for everyday life in Japan — from Japanese phrases to trash,
              spending, documents, and getting settled.
            </Text>
            <View style={styles.featureList}>
              <FeatureRow icon="🗑" title="Daily life" description="Trash, expenses, moving in, and safety." />
              <FeatureRow icon="あ" title="Japanese help" description="Simple phrases, forms, and labels." />
              <FeatureRow icon="📷" title="Scan help" description="Understand documents and grocery labels." />
            </View>
          </AppCard>
        );
      case 1:
        return (
          <AppCard style={styles.heroCard}>
            <Text style={styles.stepKicker}>Daily life</Text>
            <Text style={styles.stepTitle}>Settle in with less guesswork.</Text>
            <Text style={styles.bodyText}>
              Keep the practical parts of living in Japan close by, especially during your first
              weeks.
            </Text>
            <View style={styles.featureList}>
              <FeatureRow icon="🗑" title="Trash reminders" description="See sample collection guidance for your ward." />
              <FeatureRow icon="¥" title="Expenses" description="Keep a simple view of your spending." />
              <FeatureRow icon="✓" title="Move-in and safety" description="Follow setup steps and find emergency numbers." />
            </View>
          </AppCard>
        );
      case 2:
        return (
          <AppCard style={styles.heroCard}>
            <Text style={styles.stepKicker}>Japanese help</Text>
            <Text style={styles.stepTitle}>Find the right words when you need them.</Text>
            <Text style={styles.bodyText}>
              Start with clear phrases and simple explanations for everyday situations.
            </Text>
            <View style={styles.featureList}>
              <FeatureRow icon="会" title="Conversation and clinic" description="Practice useful phrases with confidence." />
              <FeatureRow icon="文" title="Documents and labels" description="Understand common Japanese text with mock help." />
              <FeatureRow icon="働" title="Work phrases" description="Prepare for simple part-time work situations." />
            </View>
          </AppCard>
        );
      case 3:
        return (
          <AppCard style={styles.heroCard}>
            <Text style={styles.stepKicker}>Privacy first</Text>
            <Text style={styles.stepTitle}>You stay in control of your information.</Text>
            <Text style={styles.bodyText}>
              You can start without signing in. Your information stays on this device unless you
              choose an online backup option.
            </Text>
            <View style={styles.featureList}>
              <FeatureRow icon="🔒" title="Guest mode" description={COPY.privacy.guestMode} />
              <FeatureRow icon="📱" title="Local by default" description={COPY.privacy.localDefault} />
              <FeatureRow icon="☁" title="Optional online help" description="Gemini AI and cloud backup are optional and ask for your choice first." />
              <FeatureRow icon="◎" title="Sensitive backup" description={COPY.privacy.sensitiveDefault} />
            </View>
            <InfoBanner
              variant="warning"
              title="Your choice, your pace"
              description="You can change these choices later in Settings."
            />
          </AppCard>
        );
      case 4:
        return (
          <AppCard style={styles.heroCard}>
            <Text style={styles.stepKicker}>Your preferences</Text>
            <Text style={styles.stepTitle}>Make the guide feel like yours.</Text>
            <Text style={styles.bodyText}>
              Choose how you want guidance to feel. You can change these settings later.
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

            <View style={styles.preferenceBlock}>
              <Text style={styles.preferenceTitle}>Beginner mode</Text>
              <Text style={styles.bodyText}>
                Use calmer language, simpler defaults, and shorter explanations across the app.
              </Text>
              <View style={styles.toggleRow}>
                <AppButton
                  variant={beginnerMode ? 'primary' : 'outline'}
                  style={[styles.toggleButton, !beginnerMode && styles.toggleButtonInactive]}
                  onPress={() => setBeginnerMode(true)}>
                  On
                </AppButton>
                <AppButton
                  variant={!beginnerMode ? 'primary' : 'outline'}
                  style={[styles.toggleButton, beginnerMode && styles.toggleButtonInactive]}
                  onPress={() => setBeginnerMode(false)}>
                  Off
                </AppButton>
              </View>
            </View>
          </AppCard>
        );
    }
  })();

  return (
    <ScreenContainer contentContainerStyle={styles.screenContent}>
      <View style={styles.headerBlock}>
        <Text style={styles.brandLabel}>JAPAN DAILY BUDDY</Text>
        <SectionHeader
          title={
            step === 0
              ? 'Welcome — let’s make Japan feel easier.'
              : step === 1
                ? 'Your everyday toolkit'
                : step === 2
                  ? 'A little language confidence'
                  : step === 3
                    ? 'Simple, respectful privacy'
                    : 'A few choices to begin'
          }
        />
        <StepProgress step={step + 1} total={totalSteps} />
      </View>

      {stepContent}

      <View style={styles.footer}>
        <AppButton variant="outline" fullWidth loading={isSaving || isSavingFlag} onPress={() => void handleSkip()}>
          Skip onboarding
        </AppButton>
        <View style={styles.footerRow}>
          <AppButton
            variant="outline"
            disabled={step === 0}
            style={styles.footerButton}
            onPress={() => setStep((current) => (current > 0 ? (current - 1) as OnboardingStep : current))}>
            Back
          </AppButton>
          {!isLastStep ? (
            <AppButton
              style={styles.footerButton}
              onPress={() => setStep((current) => (current + 1) as OnboardingStep)}>
              Next
            </AppButton>
          ) : (
            <AppButton
              style={styles.footerButton}
              loading={isSaving || isSavingFlag}
              onPress={() => void persistAndFinish()}>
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
  headerBlock: {
    gap: Spacing.md,
  },
  brandLabel: {
    color: Colors.light.primary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  progressBlock: {
    gap: Spacing.sm,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressEyebrow: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '600',
  },
  progressCount: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  progressRail: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  progressSegment: {
    flex: 1,
    height: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.light.border,
  },
  progressSegmentActive: {
    backgroundColor: Colors.light.primary,
  },
  heroCard: {
    gap: Spacing.lg,
  },
  welcomeVisual: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  welcomeIcon: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.lg,
    backgroundColor: Colors.light.softYellow,
  },
  welcomeIconText: {
    fontSize: 28,
  },
  welcomeEyebrow: {
    color: Colors.light.primary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
  },
  stepKicker: {
    color: Colors.light.primary,
    fontSize: FontSize.sm,
    lineHeight: 19,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stepTitle: {
    color: Colors.light.textPrimary,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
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
  featureList: {
    gap: Spacing.sm,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.light.softBlue,
    borderRadius: Radius.lg,
  },
  featureIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    backgroundColor: Colors.light.card,
  },
  featureIconText: {
    color: Colors.light.primary,
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
  featureCopy: {
    flex: 1,
    gap: Spacing.xs,
  },
  featureTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.md,
    lineHeight: 21,
    fontWeight: '700',
  },
  featureDescription: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 19,
  },
  optionRow: {
    gap: Spacing.md,
  },
  optionColumn: {
    width: '100%',
  },
  choiceCard: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.lg,
  },
  choiceCardSelected: {
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.softRed,
  },
  choiceCardPressed: {
    opacity: 0.78,
  },
  choiceCopy: {
    flex: 1,
    gap: Spacing.xs,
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
  choiceMark: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.light.disabledText,
    borderRadius: Radius.pill,
  },
  choiceMarkSelected: {
    borderColor: Colors.light.primary,
    backgroundColor: Colors.light.primary,
  },
  choiceMarkText: {
    color: Colors.light.card,
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
  preferenceBlock: {
    gap: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
  },
  preferenceTitle: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '700',
  },
  toggleRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  toggleButton: {
    flex: 1,
  },
  toggleButtonInactive: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  footer: {
    gap: Spacing.md,
  },
  footerRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  footerButton: {
    flex: 1,
  },
});
