# OpenCode Desktop (Electron)

Native OpenCode desktop app, built with Electron.

## Prerequisites (macOS)

- **Node.js** >= 18
- **Bun** >= 1.3.11 (`curl -fsSL https://bun.sh/install | bash`)
- **Xcode Command Line Tools** (`xcode-select --install`)
- No Apple Developer account required for local unsigned builds

## Install Dependencies

From the repo root:

```bash
cd /path/to/opencode-dev
bun install
```

## Development Mode

```bash
cd packages/desktop-electron
OPENCODE_CHANNEL=dev bun run dev
```

This:

1. Builds the CLI sidecar binary (from `packages/opencode`)
2. Copies icons to `resources/icons/`
3. Starts Electron with hot reload via `electron-vite dev`

## Production Build

### Step 1: Build the CLI sidecar

```bash
cd packages/opencode
MODELS_DEV_API_JSON=src/provider/models-snapshot.js OPENCODE_CHANNEL=dev bun run build --single --skip-embed-web-ui --skip-install
```

Output: `packages/opencode/dist/opencode-darwin-arm64/bin/opencode`

### Step 2: Copy sidecar to desktop resources

```bash
cd packages/desktop-electron
mkdir -p resources
cp ../opencode/dist/opencode-darwin-arm64/bin/opencode resources/opencode-cli
codesign --force --sign - resources/opencode-cli
```

### Step 3: Build renderer/main/preload

```bash
cd packages/desktop-electron
bun run build
```

### Step 4: Package macOS app (unsigned)

```bash
cd packages/desktop-electron
OPENCODE_UNSIGNED=true OPENCODE_CHANNEL=dev ./node_modules/.bin/electron-builder --mac --config electron-builder.config.ts
```

## Output Artifacts

After packaging, the artifacts are in `packages/desktop-electron/dist/`:

- `opencode-electron-mac-arm64.dmg` — macOS DMG installer
- `opencode-electron-mac-arm64.zip` — macOS app in zip
- `mac-arm64/OpenCode Dev.app` — Direct app bundle

## Launching the App

### From the .app bundle:

```bash
open "packages/desktop-electron/dist/mac-arm64/OpenCode Dev.app"
```

### From the DMG:

1. Double-click `dist/opencode-electron-mac-arm64.dmg`
2. Drag "OpenCode Dev" to Applications folder
3. Right-click the app in Applications → Open (first time only)

### Unsigned Build Gatekeeper Handling

Since the local build is unsigned, macOS Gatekeeper will block it on first launch.

**To open anyway:**

1. Right-click (or Control-click) the app → **Open**
2. Click **Open** in the dialog that appears
3. Or: System Settings → Privacy & Security → Scroll down → Click "Open Anyway"

**Alternative (Terminal):**

```bash
xattr -cr "packages/desktop-electron/dist/mac-arm64/OpenCode Dev.app"
open "packages/desktop-electron/dist/mac-arm64/OpenCode Dev.app"
```

## Signed Builds

For production builds with code signing and notarization:

1. Set up an Apple Developer certificate in your Keychain
2. Remove `OPENCODE_UNSIGNED=true` from the command
3. Set `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID` environment variables
4. Run: `OPENCODE_CHANNEL=prod ./node_modules/.bin/electron-builder --mac --config electron-builder.config.ts`

## Troubleshooting

### "No sidecar binary found"

Ensure you built the CLI sidecar in Step 1 and copied it to `resources/opencode-cli`.

### "electron-vite build" fails

Make sure all workspace dependencies are installed: `bun install` from the repo root.

### App crashes on startup

Check the logs at:

- `~/Library/Logs/OpenCode Dev/main.log`
- Console.app (search for "OpenCode")

### Typecheck

```bash
cd packages/desktop-electron
./node_modules/.bin/tsgo -b
```
