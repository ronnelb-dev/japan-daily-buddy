import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useRouter } from 'expo-router';

import { ScreenContainer } from '@/components/ui/ScreenContainer';
import { Colors } from '@/constants/theme';
import { useOnboarding } from '@/hooks/useOnboarding';
import { DashboardScreen } from '@/modules/dashboard/DashboardScreen';

export default function HomeScreen() {
  const router = useRouter();
  const { completed, isLoading } = useOnboarding();

  useEffect(() => {
    if (!isLoading && !completed) {
      router.replace('/onboarding');
    }
  }, [completed, isLoading, router]);

  if (isLoading || !completed) {
    return (
      <ScreenContainer>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={Colors.light.primary} />
        </View>
      </ScreenContainer>
    );
  }

  return <DashboardScreen />;
}
