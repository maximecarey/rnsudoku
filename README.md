# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Sudoku board

The home screen starts with a randomly selected, uncompleted Easy puzzle from the bundled catalog.
The 9x9 board has thicker borders around each 3x3 box.
In both light and dark mode, editable cells use black text on white, with a light gray fill when selected.
Fixed clues use white text on very dark gray and cannot be selected or changed.
Select an editable cell, then tap a number from 1 to 9 below the grid to enter or replace its value.
When the board matches its stored solution, a success message
replaces the number buttons.
**Reset** clears player entries and keeps the current clues and difficulty.
**New Game** opens a difficulty picker with Easy, Medium, Hard, and Impossible.
Choosing a level randomly picks an uncompleted puzzle, preferring a different puzzle from the
active one when possible. Cancel keeps the current game unchanged. Completed puzzles are never
picked again, even after Reset or an app restart. An exhausted level is disabled and labeled
"all completed"; levels without catalog entries are labeled "coming soon".
Reset may still be used to replay the active puzzle, without removing its completion record.
The current puzzle ID, solution, difficulty, entries, selection, and completed puzzle IDs are saved together locally using AsyncStorage
(browser local storage on web and native storage on iOS and Android). Storage is unencrypted
and stays on the device. If saving fails, the app offers a retry; an invalid saved game can
be explicitly discarded.
Version-one saves retain their progress and use rule-based validation until a catalog game is started.
Those legacy games have no catalog ID and do not add a completion ID.

Run the Sudoku tests with `node --experimental-strip-types --test tests/*.test.cjs`.

## Puzzle catalog

[`src/data/puzzles.json`](./src/data/puzzles.json) contains one object per difficulty:

```json
{
  "easy": { "<sha256-of-starting-grid>": "<base64-packed-puzzle>" },
  "medium": {},
  "hard": {},
  "impossible": {}
}
```

The bundled catalog contains nine verified puzzles per difficulty. New puzzles can be generated
offline and appended to the catalog:

```bash
npm run catalog:generate -- medium 20
npm run catalog:generate -- hard 20 12345
npm run catalog:generate -- impossible 20
```

The arguments are difficulty (`easy`, `medium`, `hard`, or `impossible`), number of new puzzles,
and an optional unsigned 32-bit seed. The command prints the seed used. With the same seed and
starting catalog, it produces the same result. If it cannot find enough new puzzles within its
attempt budget, it reports an error without writing the catalog. Run catalog commands sequentially
when updating the same file.

The generator starts with a randomized solved grid and removes clues while preserving exactly one
solution. A separate solver tries techniques from easiest to hardest, restarting after each
deduction. The hardest technique it uses to finish determines the rating:

| Difficulty | Adds these techniques |
| --- | --- |
| Easy | Naked and hidden singles |
| Medium | Locked candidates and naked/hidden pairs |
| Hard | Naked/hidden triples and quads, and X-Wing |
| Impossible | Swordfish, XY-Wing, and forcing chains (an assumption disproved by a sequence of singles) |

Ratings are based on the implemented solver, not clue count or backtracking effort. Puzzles the
solver cannot finish are unrated rather than labeled Impossible.

The binary format is 51 bytes, encoded as 68 base64 characters for JSON:

- 81 solution digits, row-major, 4 bits each (most-significant bit first).
- 81 clue flags in the same order, 1 bit each (`1` means a fixed clue).
- 3 zero padding bits.

IDs are SHA-256 hashes of the 81-digit starting grid, using `0` for blanks. IDs identify
exact puzzles, not equivalence classes under rotations or digit relabeling. A generation seed
can reproduce a generator run but cannot prevent different seeds producing the same puzzle;
content IDs remain stable regardless of how the puzzle was generated.
The 51-byte size excludes JSON encoding, IDs, and difficulty keys.

To import puzzles from another source, supply a JSON array containing `difficulty`, `puzzle`, and `solution`
(each grid is an 81-number array):

```bash
npm run catalog:import -- path/to/new-puzzles.json
```

Both catalog commands require a Node.js version supporting TypeScript stripping (Node 22.18+).
They check solutions, clue consistency, uniqueness, and difficulty before adding new entries,
and skip existing puzzle IDs across all difficulty levels. No generation or catalog mutation
occurs on the device or during ordinary app builds.

## Releases

### GitHub Pages

Push the repository to GitHub and set **Settings → Pages → Build and deployment → Source**
to **GitHub Actions**. The [Pages workflow](./.github/workflows/pages.yml) runs on pushes
to `main` and can also be dispatched manually from `main`. It runs lint, type checks, and
tests before exporting the static site. It uses the Pages base path so the web assets load
at both a repository subpath and a root domain. No signing or Expo account is required.

### Android APK and iOS Simulator

Both targets use the identifier `com.werfu.rnsudoku`. The [native workflow](./.github/workflows/native.yml)
runs manually from **Actions → Build Android APK and iOS Simulator app → Run workflow** on `main`.
Android builds in a pinned Android SDK Docker container on Linux; the Simulator build uses
Xcode on a macOS runner. Download the resulting APK and zipped Simulator app from the workflow
run’s **Artifacts**. Nothing is submitted to a store, and no Expo account or token is needed.

#### Set up Android APK signing (one time)

The workflow signs the release APK with a persistent upload key you create and store as
GitHub Actions secrets. If this package has already been distributed, use its existing
Android signing key; replacing it prevents installs over existing copies.

Generate a new keystore only if you have not distributed this app before. Keep a secure backup:

```bash
keytool -genkeypair -v -keystore rnsudoku-release.jks \
  -alias rnsudoku -keyalg RSA -keysize 2048 -validity 10000
```

In the repository’s **Settings → Secrets and variables → Actions**, add:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded contents of `rnsudoku-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password chosen above |
| `ANDROID_KEY_ALIAS` | `rnsudoku` |
| `ANDROID_KEY_PASSWORD` | Key password chosen above |

Encode the file on macOS with `base64 < rnsudoku-release.jks | tr -d '\n'` (Linux: `base64 -w 0 rnsudoku-release.jks`) and paste the output directly into the secret value. Never commit the keystore or passwords. The workflow decodes the key only temporarily and removes it after the job. Keep the same key for every future update.

#### iOS Simulator and physical iPhones

The iOS job builds an unsigned `.app` for Apple’s Simulator. It needs no Apple Developer
account or certificate, but it does not install on a physical iPhone. Physical-device or
App Store distribution needs an Apple-issued signing certificate and provisioning profile;
that is not configured in this workflow.

GitHub’s standard runners are free and unlimited for public repositories. For private
repositories, GitHub Actions usage limits and billing apply; macOS runner minutes have a
higher multiplier than Linux minutes.

## Get started

The Sudoku icon artwork is in [sudoku.svg](./assets/images/sudoku.svg). Its PNG
variants are used for the app icon, Android adaptive icon, splash screen, and web favicon.

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
