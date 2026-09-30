import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { AppCard } from '@/components/ui/AppCard';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';

export default function SignInScreen() {
  const router = useRouter();
  const { signIn, authAvailable } = useAuth();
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

    if (!password) {
      setError('Enter your password.');
      return;
    }

    setIsLoading(true);
    const result = await signIn(email, password);
    setIsLoading(false);

    if (!result.ok) {
      setError(result.error ?? 'Could not sign in.');
      return;
    }

    router.replace('/settings');
  };

  return (
    <ScreenContainer contentContainerStyle={styles.content}>
      <SectionHeader
        title="Sign in"
        description="Optional email/password login. Guest mode stays available even if you do not sign in."
      />

      <AppCard style={styles.card}>
        {!authAvailable ? (
          <InfoBanner
            variant="warning"
            title="Sign-in is unavailable"
            description="Online sign-in is unavailable in this build or configuration. You can continue using guest mode."
          />
        ) : null}

        {error ? <InfoBanner variant="danger" title="Sign in problem" description={error} /> : null}
        {message ? <InfoBanner variant="success" title="Signed in" description={message} /> : null}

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
          autoComplete="password"
          textContentType="password"
          value={password}
          onChangeText={setPassword}
        />

        <AppButton loading={isLoading} fullWidth onPress={() => void handleSubmit()}>
          Sign in
        </AppButton>
        <AppButton variant="outline" fullWidth onPress={() => router.push('/auth/sign-up')}>
          Create account
        </AppButton>
        <AppButton variant="outline" fullWidth onPress={() => router.push('/auth/forgot-password')}>
          Forgot password
        </AppButton>
        <AppButton variant="secondary" fullWidth onPress={() => router.replace('/settings')}>
          Back to Settings
        </AppButton>
      </AppCard>

      <Text style={styles.helperText}>
        Signing in does not upload local data by itself. Cloud backup remains off until you enable a supported category in Settings.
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
