import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Keyboard,
  ScrollView,
  type ScrollViewInstance,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Eye, EyeOff } from 'lucide-react-native';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { getWebBaseUrl } from '../../src/lib/links';
import { Card } from '../../src/components/ui/Card';
import { QBankLogo } from '../../src/components/common/QBankLogo';

export default function LoginScreen() {
  const { signInWithGoogle, signInWithEmail } = useAuth();
  const { colors } = useTheme();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Keep the password field and sign-in button visible above the keyboard.
  useEffect(() => {
    if (!showEmailForm) return;
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      // Wait a frame so the avoiding view has applied its padding.
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    });
    return () => sub.remove();
  }, [showEmailForm]);

  const handleGoogleLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailLogin = async () => {
    if (!email.trim() || !password) {
      setError('Please enter both email and password');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand Header */}
          <View style={styles.brandBlock}>
            <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
              <QBankLogo size={40} variant="onGradient" />
            </View>
            <Text style={[styles.brandTitle, { color: colors.primary, fontFamily: 'Poppins_700Bold' }]}>
              QBank
            </Text>
            <Text style={[styles.brandSubtitle, { color: colors.mutedForeground }]}>
              Academic Question Bank & Step-by-Step Solutions
            </Text>
          </View>

          {/* Sign-In Card */}
          <Card style={styles.card}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>Welcome</Text>
            <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
              Sign in to continue to QBank
            </Text>

            <TouchableOpacity
              onPress={handleGoogleLogin}
              disabled={submitting}
              activeOpacity={0.85}
              style={[
                styles.googleBtn,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: submitting ? 0.65 : 1,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={[styles.googleBtnText, { color: colors.foreground }]}>
                  Continue with Google
                </Text>
              )}
            </TouchableOpacity>

            {/* Email/Password sign-in form */}
            <TouchableOpacity
              onPress={() => setShowEmailForm((v) => !v)}
              style={styles.toggleEmailLink}
            >
              <Text style={[styles.toggleEmailText, { color: colors.primary }]}>
                {showEmailForm ? 'Hide Email Sign-In' : 'Use Email & Password'}
              </Text>
            </TouchableOpacity>

            {showEmailForm ? (
              <View style={styles.emailForm}>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Email"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={[
                    styles.input,
                    {
                      color: colors.foreground,
                      borderColor: colors.border,
                      backgroundColor: colors.background,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.input,
                    styles.passwordRow,
                    { borderColor: colors.border, backgroundColor: colors.background },
                  ]}
                >
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Password"
                    placeholderTextColor={colors.mutedForeground}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    onSubmitEditing={handleEmailLogin}
                    style={[styles.passwordInput, { color: colors.foreground }]}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((v) => !v)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    style={styles.eyeBtn}
                  >
                    {showPassword ? (
                      <EyeOff size={18} color={colors.mutedForeground} />
                    ) : (
                      <Eye size={18} color={colors.mutedForeground} />
                    )}
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  onPress={handleEmailLogin}
                  disabled={submitting}
                  activeOpacity={0.85}
                  style={[
                    styles.emailBtn,
                    {
                      backgroundColor: colors.primary,
                      opacity: submitting ? 0.65 : 1,
                    },
                  ]}
                >
                  <Text style={styles.emailBtnText}>Sign In with Email</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {error ? (
              <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
            ) : null}
          </Card>

          <View style={{ alignItems: 'center', gap: 6 }}>
            <Text style={[styles.footerText, { color: colors.mutedForeground }]}>
              For HSC students in Bangladesh 🇧🇩
            </Text>
            <TouchableOpacity
              onPress={() => Linking.openURL(`${getWebBaseUrl()}/privacy`)}
              hitSlop={8}
            >
              <Text style={[styles.toggleEmailText, { color: colors.primary, textDecorationLine: 'underline' }]}>
                Privacy Policy
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
    gap: 28,
  },
  brandBlock: {
    alignItems: 'center',
    gap: 8,
  },
  logoBox: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
  },
  brandTitle: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    fontSize: 14,
    textAlign: 'center',
  },
  card: {
    padding: 22,
    gap: 12,
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  cardSubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  googleBtn: {
    width: '100%',
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  toggleEmailLink: {
    paddingVertical: 4,
  },
  toggleEmailText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emailForm: {
    width: '100%',
    gap: 10,
  },
  input: {
    width: '100%',
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 0,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 12,
    fontSize: 14,
  },
  eyeBtn: {
    paddingHorizontal: 12,
  },
  emailBtn: {
    width: '100%',
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emailBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  errorText: {
    fontSize: 12,
    textAlign: 'center',
  },
  footerText: {
    fontSize: 12,
    textAlign: 'center',
  },
});
