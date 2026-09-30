import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';

export default function AccountScreen() {
  const router = useRouter();
  const { user, loading, authAvailable, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignOut = async () => {
    setError(null);
    setIsSigningOut(true);
    const result = await signOut();
    setIsSigningOut(false);

    if (!result.ok) {
      setError(result.error ?? 'Could not sign out.');
      return;
    }

    router.replace('/settings');
  };

  return (
    <ScreenContainer contentContainerStyle={styles.content}>
      <SectionHeader
        title="Account"
        description="Guest mode stays available, and your local data remains on this device."
      />

      <AppCard style={styles.card}>
        {loading ? (
          <InfoBanner title="Loading account" description="Restoring your current session…" />
        ) : null}
        {!authAvailable ? (
          <InfoBanner
            variant="warning"
            title="Guest mode"
            description="Online sign-in is unavailable in this build or configuration, so the app is using guest mode."
          />
        ) : null}
        {error ? <InfoBanner variant="danger" title="Account problem" description={error} /> : null}

        <Text style={styles.label}>{user ? 'Signed in' : 'Using guest mode'}</Text>
        <Text style={styles.value}>{user?.email ?? 'No account is signed in.'}</Text>

        {user ? (
          <AppButton variant="danger" fullWidth loading={isSigningOut} onPress={() => void handleSignOut()}>
            Sign out
          </AppButton>
        ) : (
          <AppButton fullWidth onPress={() => router.replace('/auth/sign-in')}>
            Sign in or create account
          </AppButton>
        )}

        <AppButton variant="outline" fullWidth onPress={() => router.replace('/settings')}>
          Back to Settings
        </AppButton>
      </AppCard>

      <Text style={styles.helperText}>
        Cloud backup is optional when account services are configured. Your current data remains available locally.
      </Text>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl + 80,
    gap: Spacing.lg,
  },
  card: {
    gap: Spacing.md,
  },
  label: {
    color: Colors.light.primary,
    fontSize: FontSize.xs,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  value: {
    color: Colors.light.textPrimary,
    fontSize: FontSize.lg,
    lineHeight: 24,
    fontWeight: '600',
  },
  helperText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
});
