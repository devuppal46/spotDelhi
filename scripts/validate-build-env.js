/** Run on the EAS worker, after its selected environment has been loaded. */
function validateBuildEnv(env) {
  if (env.EAS_BUILD !== 'true') return;
  const required = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY', 'GOOGLE_MAPS_API_KEY'];
  const missing = required.filter((name) => !env[name]?.trim());
  if (missing.length) {
    throw new Error(`Missing EAS build variables: ${missing.join(', ')}. Set them in the selected EAS environment and rebuild.`);
  }
  let url;
  try { url = new URL(env.EXPO_PUBLIC_SUPABASE_URL); } catch {}
  if (!url || url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('EXPO_PUBLIC_SUPABASE_URL must be a valid HTTPS project URL.');
  }
  const key = env.EXPO_PUBLIC_SUPABASE_ANON_KEY.trim();
  let role;
  try { role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role; } catch {}
  if (!key.startsWith('sb_publishable_') && role !== 'anon') {
    throw new Error('EXPO_PUBLIC_SUPABASE_ANON_KEY must be a publishable or legacy anon key, never a secret/service-role key.');
  }
}

module.exports = { validateBuildEnv };
