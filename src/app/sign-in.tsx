/**
 * Sign-in screen — email OTP, two-step flow.
 *
 * Step 1: Enter email → "Send code" → supabase.auth.signInWithOtp()
 * Step 2: Enter OTP   → "Verify"    → supabase.auth.verifyOtp()
 *
 * Fix (Phase 2.1):
 * - Email is normalised (trim + lowercase) once into `normalisedEmail` and
 *   reused consistently in both send and verify steps.
 * - Code is normalised to digits-only (replace /\D/g) before every use.
 * - After verifyOtp succeeds the button stays disabled with a spinner until
 *   navigation happens (we never set loading back to false on success). A
 *   `verified` ref prevents any second submission even if onVerify is called
 *   again (keyboard submit race, double-tap, etc.).
 * - Code input is cleared on success so the token can't be reused if the
 *   component somehow stays mounted.
 * - Resend cooldown and "Use a different email" are both disabled while
 *   loading to prevent race conditions.
 * - console.log preserved on verify error + success for debugging.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { friendlyError } from '@/lib/format';
import { supabase } from '@/lib/supabase';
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

  // Step 1 — raw email value from the input
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');

  // Step 2 — raw OTP value from the input (may contain non-digit chars on some keyboards)
  const [otp, setOtp] = useState('');

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prevents a second verifyOtp call once the first one has succeeded.
  // Using a ref rather than state so it is synchronously readable inside the
  // async callback without a stale-closure problem.
  const verifiedRef = useRef(false);

  // Resend cooldown
  const [cooldown, setCooldown] = useState(0);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Normalised values — derived, never stored as separate state to avoid drift.
  const normalisedEmail = email.trim().toLowerCase();
  const normalisedCode = otp.replace(/\D/g, '');

  const startCooldown = useCallback(() => {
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
    if (loading) return;
    if (!normalisedEmail) {
      setError('Please enter your email address.');
      return;
    }
    setLoading(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithOtp({
      email: normalisedEmail,
      options: { shouldCreateUser: true },
    });
    setLoading(false);
    if (err) {
      setError(friendlyError(err));
      return;
    }
    // Reset verified guard for a fresh OTP session
    verifiedRef.current = false;
    setOtp('');
    setStep('otp');
    startCooldown();
  }, [loading, normalisedEmail, startCooldown]);

  // ─── Step 2: verify OTP ───────────────────────────────────────────────────

  const handleVerify = useCallback(async () => {
    // Hard guard — ignore if already in-flight OR already verified once.
    if (loading || verifiedRef.current) return;

    if (!normalisedCode) {
      setError('Please enter the code from your email.');
      return;
    }

    setLoading(true);
    setError(null);

    const { data, error: err } = await supabase.auth.verifyOtp({
      email: normalisedEmail,
      token: normalisedCode,
      type: 'email',
    });

    if (err) {
      // Temporary debug log — remove when sign-in is confirmed stable.
      console.log('[sign-in] verifyOtp error:', err.status, err.message);
      setLoading(false);
      setError(friendlyError(err));
      return;
    }

    // Success path — mark as verified so no second call can occur.
    verifiedRef.current = true;
    // Temporary debug log — remove when sign-in is confirmed stable.
    console.log('[sign-in] verify ok, session set:', data.session?.user?.id);
    // Clear the code so it can't be resubmitted if the component lingers.
    setOtp('');
    // Keep loading=true and button disabled until Stack.Protected navigates
    // away. onAuthStateChange in AuthProvider will fire → session is set →
    // the protected stack re-evaluates → the user lands on (tabs).
    // Do NOT call setLoading(false) here.
  }, [loading, normalisedCode, normalisedEmail]);

  // ─── Resend ───────────────────────────────────────────────────────────────

  const handleResend = useCallback(async () => {
    if (cooldown > 0 || loading) return;
    setLoading(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithOtp({
      email: normalisedEmail,
      options: { shouldCreateUser: true },
    });
    setLoading(false);
    if (err) {
      setError(friendlyError(err));
      return;
    }
    // Fresh OTP — reset the verified guard
    verifiedRef.current = false;
    setOtp('');
    startCooldown();
  }, [cooldown, loading, normalisedEmail, startCooldown]);

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.surface }]}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Wordmark */}
          <Text style={[styles.wordmark, { color: colors.accent, fontFamily: Fonts.display }]}>
            spot
          </Text>
          <Text style={[styles.tagline, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
            Delhi's in-person events app
          </Text>

          <View style={{ height: Gap.xl }} />

          {step === 'email' ? (
            <EmailStep
              email={email}
              onEmailChange={(t) => { setEmail(t); setError(null); }}
              loading={loading}
              error={error}
              onSend={handleSendCode}
              colors={colors}
            />
          ) : (
            <OtpStep
              email={normalisedEmail}
              otp={otp}
              onOtpChange={(t) => { setOtp(t); setError(null); }}
              loading={loading}
              error={error}
              cooldown={cooldown}
              onVerify={handleVerify}
              onResend={handleResend}
              onBack={() => { setStep('email'); setOtp(''); setError(null); verifiedRef.current = false; }}
              colors={colors}
            />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Step 1: EmailStep ────────────────────────────────────────────────────────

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
      <Text style={[styles.heading, { color: colors.onSurface, fontFamily: Fonts.display }]}>
        Sign in
      </Text>
      <Text style={[styles.body, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
        We'll send a one-time code to your email.
      </Text>

      <View style={{ height: Gap.lg }} />

      <Text style={[styles.label, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
        Email address
      </Text>
      <View style={{ height: Gap.xs }} />
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: error ? colors.error : colors.outlineVariant,
            color: colors.onSurface,
            fontFamily: Fonts.body,
          },
        ]}
        placeholder="you@example.com"
        placeholderTextColor={colors.onSurfaceVariant}
        value={email}
        onChangeText={onEmailChange}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="send"
        onSubmitEditing={onSend}
        editable={!loading}
        accessibilityLabel="Email address"
      />

      {!!error && (
        <Text style={[styles.errorText, { color: colors.error, fontFamily: Fonts.body }]}>
          {error}
        </Text>
      )}

      <View style={{ height: Gap.lg }} />

      <Pressable
        onPress={onSend}
        disabled={loading}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.accent, opacity: loading || pressed ? 0.7 : 1 },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Send code"
      >
        {loading ? (
          <ActivityIndicator color={colors.onAccent} />
        ) : (
          <Text style={[styles.buttonText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>
            Send code
          </Text>
        )}
      </Pressable>
    </View>
  );
}

// ─── Step 2: OtpStep ──────────────────────────────────────────────────────────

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
      <Text style={[styles.heading, { color: colors.onSurface, fontFamily: Fonts.display }]}>
        Check your email
      </Text>
      <Text style={[styles.body, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
        We sent a code to{' '}
        <Text style={{ color: colors.onSurface, fontFamily: Fonts.bodyMedium }}>{email}</Text>
      </Text>

      <View style={{ height: Gap.lg }} />

      <Text style={[styles.label, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
        One-time code
      </Text>
      <View style={{ height: Gap.xs }} />
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: error ? colors.error : colors.outlineVariant,
            color: colors.onSurface,
            fontFamily: Fonts.bodySemiBold,
            letterSpacing: 4,
          },
        ]}
        placeholder="Enter code"
        placeholderTextColor={colors.onSurfaceVariant}
        value={otp}
        onChangeText={onOtpChange}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        returnKeyType="done"
        onSubmitEditing={onVerify}
        // Keep editable=true (don't lock input) so the user can correct a
        // mistype before tapping Verify; the button + busy ref guard re-submit.
        editable={!loading}
        accessibilityLabel="One-time code"
      />

      {!!error && (
        <Text style={[styles.errorText, { color: colors.error, fontFamily: Fonts.body }]}>
          {error}
        </Text>
      )}

      <View style={{ height: Gap.lg }} />

      {/* Primary action — stays disabled (loading spinner) after a successful
          verify until Stack.Protected navigates away. */}
      <Pressable
        onPress={onVerify}
        disabled={loading}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: colors.accent, opacity: loading || pressed ? 0.7 : 1 },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Verify code"
      >
        {loading ? (
          <ActivityIndicator color={colors.onAccent} />
        ) : (
          <Text style={[styles.buttonText, { color: colors.onAccent, fontFamily: Fonts.bodySemiBold }]}>
            Verify
          </Text>
        )}
      </Pressable>

      <View style={{ height: Gap.md }} />

      {/* Resend — disabled while loading to prevent race */}
      <Pressable
        onPress={onResend}
        disabled={cooldown > 0 || loading}
        style={({ pressed }) => [
          styles.secondaryButton,
          {
            borderColor: colors.outlineVariant,
            opacity: cooldown > 0 || loading ? 0.5 : pressed ? 0.75 : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
      >
        <Text style={[styles.secondaryButtonText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </Text>
      </Pressable>

      <View style={{ height: Gap.lg }} />

      {/* "Use a different email" — also disabled while loading */}
      <Pressable
        onPress={onBack}
        disabled={loading}
        style={({ pressed }) => [styles.linkButton, { opacity: loading ? 0.4 : pressed ? 0.6 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel="Use a different email"
      >
        <Text style={[styles.linkText, { color: colors.accent, fontFamily: Fonts.bodyMedium }]}>
          Use a different email
        </Text>
      </Pressable>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  kav: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    padding: Gap.lg,
    justifyContent: 'center',
  },
  wordmark: {
    fontSize: 48,
    lineHeight: 52,
    textAlign: 'center',
  },
  tagline: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: Gap.xs,
  },
  form: {
    width: '100%',
  },
  heading: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '600',
    marginBottom: Gap.xs,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
  label: {
    fontSize: 14,
    lineHeight: 20,
  },
  input: {
    height: ButtonHeight,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Gap.md,
    fontSize: 16,
    lineHeight: 22,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: Gap.xs,
  },
  button: {
    height: ButtonHeight,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  secondaryButton: {
    height: ButtonHeight,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: 15,
    lineHeight: 22,
  },
  linkButton: {
    alignItems: 'center',
    paddingVertical: Gap.sm,
  },
  linkText: {
    fontSize: 14,
    lineHeight: 20,
  },
});
