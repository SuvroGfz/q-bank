import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold } from '@expo-google-fonts/poppins';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import {
  HindSiliguri_400Regular,
  HindSiliguri_500Medium,
  HindSiliguri_600SemiBold,
  HindSiliguri_700Bold,
} from '@expo-google-fonts/hind-siliguri';
import { ShieldAlert, LogOut } from 'lucide-react-native';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { ThemeProvider, useTheme } from '../src/contexts/ThemeContext';
import { LoadingView } from '../src/components/ui/LoadingView';
import { Card } from '../src/components/ui/Card';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { isAuthenticated, isDisabled, user, signOut, loading } = useAuth();
  const { isDark, colors } = useTheme();
  const segments = useSegments();
  const router = useRouter();

  const [fontsLoaded] = useFonts({
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    HindSiliguri_400Regular,
    HindSiliguri_500Medium,
    HindSiliguri_600SemiBold,
    HindSiliguri_700Bold,
  });

  useEffect(() => {
    if (!loading && fontsLoaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loading, fontsLoaded]);

  useEffect(() => {
    if (loading || !fontsLoaded) return;
    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (isAuthenticated && inAuthGroup && !isDisabled) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isDisabled, loading, fontsLoaded, segments, router]);

  if (loading || !fontsLoaded) {
    return <LoadingView message="Starting QBank..." />;
  }

  if (isAuthenticated && isDisabled) {
    return (
      <SafeAreaView
        edges={['top', 'bottom', 'left', 'right']}
        style={[styles.disabledWrap, { backgroundColor: colors.background }]}
      >
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Card style={styles.disabledCard}>
          <View style={[styles.disabledIcon, { backgroundColor: colors.destructiveTint }]}>
            <ShieldAlert size={28} color={colors.destructiveText} />
          </View>
          <Text style={[styles.disabledTitle, { color: colors.foreground }]}>
            Account Disabled
          </Text>
          <Text style={[styles.disabledBody, { color: colors.mutedForeground }]}>
            Your account ({user?.email || 'signed-in user'}) has been disabled by an administrator.
            Please contact an admin if you believe this is a mistake.
          </Text>
          <TouchableOpacity
            onPress={() => signOut()}
            activeOpacity={0.85}
            style={[
              styles.signOutBtn,
              { borderColor: colors.border, backgroundColor: colors.background },
            ]}
          >
            <LogOut size={16} color={colors.foreground} />
            <Text style={[styles.signOutText, { color: colors.foreground }]}>Sign Out</Text>
          </TouchableOpacity>
        </Card>
      </SafeAreaView>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.foreground,
          headerTitleStyle: { fontFamily: 'Poppins_600SemiBold' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
        <Stack.Screen name="subjects/[subjectId]/index" options={{ title: 'Chapters' }} />
        <Stack.Screen name="subjects/[subjectId]/[chapterId]/index" options={{ title: 'Topics' }} />
        <Stack.Screen
          name="subjects/[subjectId]/[chapterId]/[subchapterId]/index"
          options={{ title: 'Study Topic' }}
        />
        <Stack.Screen
          name="subjects/[subjectId]/[chapterId]/[subchapterId]/q/[questionOrder]"
          options={{ title: 'Question' }}
        />
        <Stack.Screen name="q/[shortId]" options={{ title: 'Loading Question...' }} />
        <Stack.Screen name="admin/index" options={{ title: 'Admin Console' }} />
        <Stack.Screen name="admin/users" options={{ title: 'Manage Users' }} />
        <Stack.Screen name="admin/access" options={{ title: 'Subject Access' }} />
        <Stack.Screen name="admin/content" options={{ title: 'Manage Content' }} />
        <Stack.Screen name="admin/settings" options={{ title: 'MCP Settings & Keys' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  disabledWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  disabledCard: {
    alignItems: 'center',
    padding: 24,
    gap: 12,
  },
  disabledIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledTitle: {
    fontSize: 20,
    fontFamily: 'Poppins_700Bold',
    textAlign: 'center',
  },
  disabledBody: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    lineHeight: 20,
  },
  signOutBtn: {
    marginTop: 8,
    width: '100%',
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signOutText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
});
