import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { resetPassword, authAvailable } = useAuth();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    setMessage(null);

    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }

    setIsLoading(true);
    const result = await resetPassword(email);
    setIsLoading(false);

    if (!result.ok) {
      setError(result.error ?? 'Could not send reset email.');
      return;
    }

    setMessage(result.message ?? 'If that email exists, a reset link was sent.');
  };

  return (
    <ScreenContainer contentContainerStyle={styles.content}>
      <SectionHeader
        title="Forgot password"
        description="Send a reset email if you already have an account."
      />

      <AppCard style={styles.card}>
        {!authAvailable ? (
          <InfoBanner
            variant="warning"
            title="Password reset is unavailable"
            description="Online accounts are unavailable in this build or configuration. Local app data is unaffected."
          />
        ) : null}
        {error ? <InfoBanner variant="danger" title="Reset problem" description={error} /> : null}
        {message ? <InfoBanner variant="success" title="Check your email" description={message} /> : null}

        <AppTextInput
          label="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          value={email}
          onChangeText={setEmail}
        />

        <AppButton loading={isLoading} fullWidth onPress={() => void handleSubmit()}>
          Send reset link
        </AppButton>
        <AppButton variant="outline" fullWidth onPress={() => router.replace('/auth/sign-in')}>
          Back to sign in
        </AppButton>
        <AppButton variant="secondary" fullWidth onPress={() => router.replace('/settings')}>
          Back to Settings
        </AppButton>
      </AppCard>

      <Text style={styles.helperText}>
        Reset links are optional and do not affect any local data on your device.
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
  helperText: {
    color: Colors.light.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
});
