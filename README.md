# EditorMark

A Note taking desktop app with out-of-the-box markdown support. Built with Electron and React.

![Image](./resources/captured.png)

## Project Setup

Requires Node.js 18 or newer and npm.

### Install

```bash
npm install
```

### Development

```bash
npm run dev
```

### Checks

```bash
npm run lint        # ESLint (use npm run lint:fix to auto-fix)
npm run typecheck   # tsc for the main and renderer projects
npm test            # unit tests (node's built-in test runner)
```

### Build

Every build script runs the type checks first.

```bash
# For windows
npm run build:win

# For macOS
npm run build:mac

# For Linux
npm run build:linux
```
