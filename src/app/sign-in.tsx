/**
 * Sign-in screen — email OTP, two-step flow.
 *
 * Step 1: Enter email → "Send code" → supabase.auth.signInWithOtp()
 * Step 2: Enter OTP   → "Verify"    → supabase.auth.verifyOtp()
 *
 * Consumer-grade redesign:
 * - Centered brand hero with 🔥 flame icon + 40px Fraunces "spot" wordmark
 * - "real people, real meetups" 14px DM Sans tagline
 * - Tactile press feedback on primary and secondary buttons
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { friendlyError } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import {
  ButtonHeight,
  Fonts,
  Gap,
  Radius,
  Shadow,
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

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verifiedRef = useRef(false);

  const [cooldown, setCooldown] = useState(0);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
    verifiedRef.current = false;
    setOtp('');
    setStep('otp');
    startCooldown();
  }, [loading, normalisedEmail, startCooldown]);

  // ─── Step 2: verify OTP ───────────────────────────────────────────────────

  const handleVerify = useCallback(async () => {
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
      console.log('[sign-in] verifyOtp error:', err.status, err.message);
      setLoading(false);
      setError(friendlyError(err));
      return;
    }

    verifiedRef.current = true;
    console.log('[sign-in] verify ok, session set:', data.session?.user?.id);
    setOtp('');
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
    verifiedRef.current = false;
    setOtp('');
    startCooldown();
  }, [cooldown, loading, normalisedEmail, startCooldown]);

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.surface }]}>
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Brand Hero Moment ── */}
          <View style={styles.brandHero}>
            <Text style={[styles.wordmark, { color: colors.accent, fontFamily: Fonts.display }]}>
              spot
            </Text>
            <Text style={[styles.tagline, { color: colors.onSurfaceVariant, fontFamily: Fonts.body }]}>
              real people, real meetups
            </Text>
          </View>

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
            borderColor: error ? colors.error : colors.cardBorder,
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
        android_ripple={{ color: colors.ripple, borderless: false }}
        style={({ pressed }) => [
          styles.button,
          Shadow.button,
          { backgroundColor: colors.accent, opacity: loading ? 0.7 : 1 },
          Platform.OS === 'ios' && pressed && styles.iosBtnPressed,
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
            borderColor: error ? colors.error : colors.cardBorder,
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
        editable={!loading}
        accessibilityLabel="One-time code"
      />

      {!!error && (
        <Text style={[styles.errorText, { color: colors.error, fontFamily: Fonts.body }]}>
          {error}
        </Text>
      )}

      <View style={{ height: Gap.lg }} />

      <Pressable
        onPress={onVerify}
        disabled={loading}
        android_ripple={{ color: colors.ripple, borderless: false }}
        style={({ pressed }) => [
          styles.button,
          Shadow.button,
          { backgroundColor: colors.accent, opacity: loading ? 0.7 : 1 },
          Platform.OS === 'ios' && pressed && styles.iosBtnPressed,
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

      <Pressable
        onPress={onResend}
        disabled={cooldown > 0 || loading}
        android_ripple={{ color: colors.ripple, borderless: false }}
        style={({ pressed }) => [
          styles.secondaryButton,
          {
            borderColor: colors.cardBorder,
            backgroundColor: colors.card,
            opacity: cooldown > 0 || loading ? 0.5 : 1,
          },
          Platform.OS === 'ios' && pressed && styles.iosBtnPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
      >
        <Text style={[styles.secondaryButtonText, { color: colors.onSurface, fontFamily: Fonts.bodyMedium }]}>
          {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </Text>
      </Pressable>

      <View style={{ height: Gap.lg }} />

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
  brandHero: {
    alignItems: 'center',
    marginBottom: Gap.xl,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Gap.xs + 2,
  },
  brandFlame: {
    fontSize: 32,
    lineHeight: 40,
  },
  wordmark: {
    fontSize: 40,
    lineHeight: 46,
    fontWeight: '600',
    textAlign: 'center',
  },
  tagline: {
    fontSize: 14,
    lineHeight: 20,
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
    overflow: 'hidden',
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
    overflow: 'hidden',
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
  iosBtnPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
});
