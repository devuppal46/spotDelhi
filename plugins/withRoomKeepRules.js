const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

// Room instantiates generated databases through reflection during WorkManager
// startup. R8 full mode must explicitly retain their no-argument constructors.
// AndroidX fix: https://android.googlesource.com/platform/frameworks/support/+/e4765e38e27a3f4d86188b996df97a52403dff46
const keepRule = '-keep class * extends androidx.room.RoomDatabase { void <init>(); }';

module.exports = function withRoomKeepRules(config) {
  return withDangerousMod(config, ['android', async (modConfig) => {
    const rulesPath = path.join(modConfig.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
    const contents = await fs.readFile(rulesPath, 'utf8');

    if (!contents.includes(keepRule)) {
      await fs.appendFile(rulesPath, `\n# Preserve Room database constructors for WorkManager startup.\n${keepRule}\n`);
    }

    return modConfig;
  }]);
};
