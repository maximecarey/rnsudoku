const assert = require("node:assert/strict");
const test = require("node:test");
const { patchAndroidBuildGradle } = require("../plugins/with-android-release-signing.cjs");

const generatedGradle = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore.
            // see https://reactnative.dev/docs/signed-apk-android.
            signingConfig signingConfigs.debug
        }
    }
}`;

test("release builds sign with a secret-provided keystore, without changing debug signing", () => {
  const patched = patchAndroidBuildGradle(generatedGradle);
  assert.match(patched, /release \{\s+\/\/ RN_SUDOKU_RELEASE_KEYSTORE/);
  assert.match(patched, /storePassword System\.getenv\('ANDROID_KEYSTORE_PASSWORD'\)/);
  assert.match(patched, /keyAlias System\.getenv\('ANDROID_KEY_ALIAS'\)/);
  assert.match(patched, /keyPassword System\.getenv\('ANDROID_KEY_PASSWORD'\)/);
  assert.match(patched, /debug \{\s+signingConfig signingConfigs\.debug/);
  assert.match(patched, /release \{\s+\/\/ Caution![\s\S]*?signingConfig signingConfigs\.release/);
  assert.equal(patchAndroidBuildGradle(patched), patched);
  assert.doesNotMatch(patched, /password\s+['"]android['"]/);
});

test("fails clearly when an unexpected Expo Gradle template cannot be patched", () => {
  assert.throws(() => patchAndroidBuildGradle("android {}"), /could not configure Android release signing/i);
});
