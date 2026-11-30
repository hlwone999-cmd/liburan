/**
 * Config plugin: pecah APK per arsitektur prosesor (ABI) supaya ukuran unduhan kecil.
 * Menghasilkan app-arm64-v8a-release.apk, app-armeabi-v7a-release.apk, app-x86_64-release.apk.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const BLOK = `
    // jadiin: pisah-abi
    splits {
        abi {
            reset()
            enable true
            universalApk false
            include "arm64-v8a", "armeabi-v7a", "x86_64"
        }
    }
`;

module.exports = function pisahAbi(config) {
  return withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes('jadiin: pisah-abi')) {
      c.modResults.contents = c.modResults.contents.replace(/\nandroid\s*\{\n/, (m) => m + BLOK);
    }
    return c;
  });
};
