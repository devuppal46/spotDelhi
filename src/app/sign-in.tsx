/** Google-first sign-in with an email OTP fallback. Instagram-style minimal layout. */

import { Button } from '@/components/Button';
import { FormInput as TextInput } from '@/components/FormInput';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { signInWithGoogle } from '@/lib/googleAuth';
import { friendlyError } from '@/lib/format';
import { sendEmailCode, verifyEmailCode } from '@/lib/authActions';
import {
  ButtonHeight,
  Fonts,
  Gap,
  Radius,
  useTheme,
} from '@/lib/theme';

// ─── Constants ────────────────────────────────────────────────────────────────

const RESEND_COOLDOWN_S = 30;

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function SignInScreen() {
  const { colors } = useTheme();

  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [otp, setOtp] = useState('');
  const [showEmailForm, setShowEmailForm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleMessage, setGoogleMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const verifiedRef = useRef(false);
  const requestInProgress = useRef(false);

  const [cooldown, setCooldown] = useState(0);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const normalisedEmail = email.trim().toLowerCase();
  const normalisedCode = otp.replace(/\D/g, '');

  const startCooldown = useCallback(() => {
    if (cooldownRef.current) clearInterval(cooldownRef.current);
    setCooldown(RESEND_COOLDOWN_S);
    cooldownRef.current = setInterval(() => {
      setCooldown((c) => {
        if (c <= 1) {
          if (cooldownRef.current) clearInterval(cooldownRef.current);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (cooldownRef.current) clearInterval(cooldownRef.current);
    };
  }, []);

  // ─── Step 1: send OTP ──────────────────────────────────────────────────────

  const handleSendCode = useCallback(async () => {
    if (requestInProgress.current) return;
    if (!normalisedEmail) {
      setError('Please enter your email address.');
      return;
    }
    requestInProgress.current = true;
    setLoading(true);
    setError(null);
    try {
      await sendEmailCode(normalisedEmail);
      verifiedRef.current = false;
      setOtp('');
      setStep('otp');
      startCooldown();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      requestInProgress.current = false;
      setLoading(false);
    }
  }, [normalisedEmail, startCooldown]);

  const handleVerify = useCallback(async () => {
    if (requestInProgress.current || verifiedRef.current) return;
    if (!normalisedCode) {
      setError('Please enter the code from your email.');
      return;
    }
    requestInProgress.current = true;
    setLoading(true);
    setError(null);
    try {
      await verifyEmailCode(normalisedEmail, normalisedCode);
      verifiedRef.current = true;
      setOtp('');
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      requestInProgress.current = false;
      setLoading(false);
    }
  }, [normalisedCode, normalisedEmail]);

  const handleResend = useCallback(async () => {
    if (cooldown > 0 || requestInProgress.current) return;
    requestInProgress.current = true;
    setLoading(true);
    setError(null);
    try {
      await sendEmailCode(normalisedEmail);
      verifiedRef.current = false;
      setOtp('');
      startCooldown();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      requestInProgress.current = false;
      setLoading(false);
    }
  }, [cooldown, normalisedEmail, startCooldown]);

  const handleGoogle = async () => {
    if (requestInProgress.current) return;
    requestInProgress.current = true;
    setGoogleLoading(true);
    setError(null);
    setGoogleMessage(null);
    try {
      const result = await signInWithGoogle();
      if (result === 'cancelled') setGoogleMessage('Sign-in cancelled. Try again.');
    } catch (err) {
      setGoogleMessage(friendlyError(err));
    } finally {
      requestInProgress.current = false;
      setGoogleLoading(false);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Brand (hidden during OTP step) ── */}
          {step === 'email' && (
            <View style={styles.brandBlock}>
              <View style={[styles.logoCircle, { backgroundColor: colors.accent }]}>
                <Ionicons name="people" size={28} color={colors.onAccent} />
              </View>
              <Text style={[styles.wordmark, { color: colors.onSurface, fontFamily: Fonts.display }]}>
                spot
              </Text>
              <Text style={[styles.tagline, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
                Meet people near you, in real life.
              </Text>
            </View>
          )}

          {/* ── Auth area ── */}
          <View style={styles.authBlock}>
            {step === 'otp' ? (
              <OtpStep
                email={normalisedEmail}
                otp={otp}
                onOtpChange={(t) => { setOtp(t); setError(null); }}
                loading={loading}
                error={error}
                cooldown={cooldown}
                onVerify={handleVerify}
                onResend={handleResend}
                onBack={() => { setStep('email'); setOtp(''); setError(null); verifiedRef.current = false; setShowEmailForm(false); }}
                colors={colors}
              />
            ) : (
              <>
                {/* Google CTA */}
                <Button
                  label="Continue with Google"
                  icon="logo-google"
                  onPress={handleGoogle}
                  busy={googleLoading}
                  disabled={loading}
                />
                {!!googleMessage && (
                  <Text
                    accessibilityLiveRegion="polite"
                    style={[styles.hint, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}
                  >
                    {googleMessage}
                  </Text>
                )}

                {/* Divider */}
                <View style={styles.dividerRow}>
                  <View style={[styles.dividerLine, { backgroundColor: colors.outlineVariant }]} />
                  <Text style={[styles.dividerLabel, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
                    or
                  </Text>
                  <View style={[styles.dividerLine, { backgroundColor: colors.outlineVariant }]} />
                </View>

                {/* Email toggle / form */}
                {showEmailForm ? (
                  <EmailStep
                    email={email}
                    onEmailChange={(t) => { setEmail(t); setError(null); }}
                    loading={loading || googleLoading}
                    error={error}
                    onSend={handleSendCode}
                    colors={colors}
                  />
                ) : (
                  <Pressable
                    onPress={() => setShowEmailForm(true)}
                    style={({ pressed }) => [
                      styles.emailToggle,
                      { borderColor: colors.outlineVariant, opacity: pressed ? 0.7 : 1 },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Continue with email"
                  >
                    <Ionicons name="mail-outline" size={18} color={colors.onSurfaceVariant} />
                    <Text style={[styles.emailToggleText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
                      Continue with email
                    </Text>
                  </Pressable>
                )}
              </>
            )}
          </View>

          {/* ── Footer ── */}
          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              By continuing you agree to our{' '}
              <Text style={{ color: colors.accent }}>Terms</Text> &amp;{' '}
              <Text style={{ color: colors.accent }}>Privacy Policy</Text>.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── EmailStep ────────────────────────────────────────────────────────────────

interface EmailStepProps {
  email: string;
  onEmailChange: (v: string) => void;
  loading: boolean;
  error: string | null;
  onSend: () => void;
  colors: ReturnType<typeof useTheme>['colors'];
}

function EmailStep({ email, onEmailChange, loading, error, onSend, colors }: EmailStepProps) {
  return (
    <View style={styles.form}>
      <TextInput
        placeholder="Email address"
        placeholderTextColor={colors.onSurfaceVariant}
        value={email}
        invalid={!!error}
        onChangeText={onEmailChange}
        autoComplete="email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="send"
        onSubmitEditing={onSend}
        editable={!loading}
        accessibilityLabel="Email address"
        style={[
          styles.input,
          {
            borderColor: error ? colors.error : colors.outlineVariant,
            color: colors.onSurface,
            fontFamily: Fonts.body,
            backgroundColor: colors.card,
          },
        ]}
      />
      {!!error && (
        <Text accessibilityLiveRegion="polite" style={[styles.errorText, { color: colors.error, fontFamily: Fonts.body }]}>
          {error}
        </Text>
      )}
      <View style={{ height: Gap.md }} />
      <Button label="Send code" onPress={onSend} busy={loading} icon="arrow-forward-outline" />
      <Text style={[styles.hint, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
        We'll send a one-time code — no password needed.
      </Text>
    </View>
  );
}

// ─── OtpStep ──────────────────────────────────────────────────────────────────

interface OtpStepProps {
  email: string;
  otp: string;
  onOtpChange: (v: string) => void;
  loading: boolean;
  error: string | null;
  cooldown: number;
  onVerify: () => void;
  onResend: () => void;
  onBack: () => void;
  colors: ReturnType<typeof useTheme>['colors'];
}

function OtpStep({
  email, otp, onOtpChange, loading, error, cooldown,
  onVerify, onResend, onBack, colors,
}: OtpStepProps) {
  return (
    <View style={styles.form}>
      {/* Back */}
      <Pressable
        onPress={onBack}
        style={({ pressed }) => [styles.backRow, { opacity: pressed ? 0.6 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Ionicons name="arrow-back-outline" size={18} color={colors.onSurfaceVariant} />
        <Text style={[styles.backText, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
          Back
        </Text>
      </Pressable>

      {/* Icon + heading */}
      <View style={[styles.otpIcon, { backgroundColor: colors.accentSubtle }]}>
        <Ionicons name="mail-open-outline" size={28} color={colors.accent} />
      </View>
      <Text style={[styles.otpHeading, { color: colors.onSurface, fontFamily: Fonts.display }]}>
        Check your email
      </Text>
      <Text style={[styles.otpSub, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
        Code sent to{' '}
        <Text style={{ color: colors.onSurface, fontFamily: Fonts.bodyMedium }}>{email}</Text>
      </Text>

      <View style={{ height: Gap.lg }} />

      {/* Code input */}
      <TextInput
        placeholder="Enter code"
        placeholderTextColor={colors.onSurfaceVariant}
        value={otp}
        invalid={!!error}
        onChangeText={onOtpChange}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        returnKeyType="done"
        onSubmitEditing={onVerify}
        editable={!loading}
        accessibilityLabel="One-time code"
        style={[
          styles.input, styles.codeInput,
          {
            borderColor: error ? colors.error : colors.outlineVariant,
            color: colors.onSurface,
            fontFamily: Fonts.bodySemiBold,
            backgroundColor: colors.card,
          },
        ]}
      />

      {!!error && (
        <Text accessibilityLiveRegion="polite" style={[styles.errorText, { color: colors.error, fontFamily: Fonts.body }]}>
          {error}
        </Text>
      )}

      <View style={{ height: Gap.md }} />

      <Button label="Verify & continue" onPress={onVerify} busy={loading} icon="arrow-forward-outline" />

      <View style={{ height: Gap.md }} />

      <Pressable
        onPress={onResend}
        disabled={cooldown > 0 || loading}
        style={({ pressed }) => ({ opacity: (cooldown > 0 || loading) ? 0.45 : pressed ? 0.7 : 1, alignSelf: 'center' })}
        accessibilityRole="button"
      >
        <Text style={[styles.resendText, { color: colors.accent, fontFamily: Fonts.bodyMedium }]}>
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </Text>
      </Pressable>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1 },
  kav: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: Gap.xl,
    justifyContent: 'center',
    paddingVertical: Gap.xl,
  },

  // Brand block
  brandBlock: {
    alignItems: 'center',
    marginBottom: Gap.xl + Gap.lg,
  },
  logoCircle: {
    width: 72,
    height: 72,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Gap.md,
  },
  wordmark: {
    fontSize: 42,
    lineHeight: 48,
    letterSpacing: -1.5,
    marginBottom: Gap.sm,
  },
  tagline: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },

  // Auth block
  authBlock: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },

  // Divider
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.sm,
    marginVertical: Gap.md,
  },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth },
  dividerLabel: { fontSize: 13 },

  // Email toggle button (collapsed state)
  emailToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Gap.sm,
    paddingVertical: Gap.control,
    borderRadius: Radius.md,
    borderWidth: 1,
    minHeight: ButtonHeight,
  },
  emailToggleText: { fontSize: 15 },

  // Form
  form: { width: '100%' },
  input: {
    minHeight: ButtonHeight,
    paddingVertical: Gap.control,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Gap.md,
    fontSize: 15,
  },
  codeInput: {
    textAlign: 'center',
    fontSize: 20,
    letterSpacing: 3,
  },
  errorText: { fontSize: 13, lineHeight: 18, marginTop: Gap.xs },
  hint: { fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: Gap.sm },

  // OTP screen
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.xs,
    marginBottom: Gap.lg,
    alignSelf: 'flex-start',
  },
  backText: { fontSize: 14 },
  otpIcon: {
    width: 60,
    height: 60,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Gap.md,
    alignSelf: 'center',
  },
  otpHeading: {
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: Gap.xs,
  },
  otpSub: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  resendText: { fontSize: 14 },

  // Footer
  footer: {
    marginTop: Gap.xl,
    paddingHorizontal: Gap.md,
    alignItems: 'center',
  },
  footerText: { fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
