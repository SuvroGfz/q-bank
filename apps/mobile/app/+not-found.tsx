import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { HelpCircle } from 'lucide-react-native';
import { useTheme } from '../src/contexts/ThemeContext';
import { EmptyState } from '../src/components/ui/EmptyState';

export default function NotFoundScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <>
      <Stack.Screen options={{ title: 'Not Found' }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <EmptyState
          icon={HelpCircle}
          title="Page Not Found"
          description="This screen does not exist."
          actionLabel="Go to Dashboard"
          onAction={() => router.replace('/(tabs)')}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
  },
});
