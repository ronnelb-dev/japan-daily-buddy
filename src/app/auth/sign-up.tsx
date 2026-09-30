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

export default function SignUpScreen() {
  const router = useRouter();
  const { signUp, authAvailable } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

    if (password.length < 6) {
      setError('Use at least 6 characters for your password.');
      return;
    }

    setIsLoading(true);
    const result = await signUp(email, password);
    setIsLoading(false);

    if (!result.ok) {
      setError(result.error ?? 'Could not create your account.');
      return;
    }

    setMessage(result.message ?? 'Account created.');
  };

  return (
    <ScreenContainer contentContainerStyle={styles.content}>
      <SectionHeader
        title="Create account"
        description="Optional sign-up. Your local device data stays available either way."
      />

      <AppCard style={styles.card}>
        {!authAvailable ? (
          <InfoBanner
            variant="warning"
            title="Account creation is unavailable"
            description="Online accounts are unavailable in this build or configuration. You can continue using guest mode."
          />
        ) : null}
        {error ? <InfoBanner variant="danger" title="Sign up problem" description={error} /> : null}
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
        <AppTextInput
          label="Password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="password-new"
          textContentType="newPassword"
          value={password}
          onChangeText={setPassword}
          helperText="Use at least 6 characters."
        />

        <AppButton loading={isLoading} fullWidth onPress={() => void handleSubmit()}>
          Create account
        </AppButton>
        <AppButton variant="outline" fullWidth onPress={() => router.replace('/auth/sign-in')}>
          Sign in instead
        </AppButton>
        <AppButton variant="secondary" fullWidth onPress={() => router.replace('/settings')}>
          Back to Settings
        </AppButton>
      </AppCard>

      <Text style={styles.helperText}>
        Creating an account does not upload local data by itself. Cloud backup is optional and must be enabled separately in Settings.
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
