const { withAppBuildGradle } = require("@expo/config-plugins");

const RELEASE_CONFIG_MARKER = "RN_SUDOKU_RELEASE_KEYSTORE";

function patchAndroidBuildGradle(contents) {
  if (contents.includes(RELEASE_CONFIG_MARKER)) return contents;

  const signingConfigs = "    signingConfigs {\n";
  const buildTypesIndex = contents.indexOf("    buildTypes {\n");
  const releaseIndex = contents.indexOf("\n        release {\n", buildTypesIndex);
  const releaseEnd = contents.indexOf("\n        }\n", releaseIndex + 1);
  if (
    !contents.includes(signingConfigs) ||
    buildTypesIndex === -1 ||
    releaseIndex === -1 ||
    releaseEnd === -1
  ) {
    throw new Error("Could not configure Android release signing for the generated Gradle template");
  }

  const releaseSigning = `        release {
            // ${RELEASE_CONFIG_MARKER}
            storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))
            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ANDROID_KEY_ALIAS')
            keyPassword System.getenv('ANDROID_KEY_PASSWORD')
        }
`;
  const withSigningConfig = contents.replace(signingConfigs, `${signingConfigs}${releaseSigning}`);
  const patchedBuildTypesIndex = withSigningConfig.indexOf("    buildTypes {\n");
  const patchedReleaseIndex = withSigningConfig.indexOf("\n        release {\n", patchedBuildTypesIndex);
  const patchedReleaseEnd = withSigningConfig.indexOf("\n        }\n", patchedReleaseIndex + 1);
  const releaseBlock = withSigningConfig.slice(patchedReleaseIndex, patchedReleaseEnd);
  if (!releaseBlock.includes("signingConfig signingConfigs.debug")) {
    throw new Error("Could not find release signing configuration in generated Gradle template");
  }
  const patchedReleaseBlock = releaseBlock.replace(
    "signingConfig signingConfigs.debug",
    "signingConfig signingConfigs.release",
  );
  const updated =
    withSigningConfig.slice(0, patchedReleaseIndex) +
    patchedReleaseBlock +
    withSigningConfig.slice(patchedReleaseEnd);
  if (updated === withSigningConfig) {
    throw new Error("Could not configure Android release signing for the generated Gradle template");
  }
  return updated;
}

function withAndroidReleaseSigning(config) {
  return withAppBuildGradle(config, (config) => {
    config.modResults.contents = patchAndroidBuildGradle(config.modResults.contents);
    return config;
  });
}

module.exports = withAndroidReleaseSigning;
module.exports.patchAndroidBuildGradle = patchAndroidBuildGradle;
