---
description: "Best practices for developing secure and performant Electron desktop applications"
applyTo: ["**/main.js", "**/package.json", "**/preload.js"]
---
Follow these guidelines when working with Electron files:

## Main Process (main.js)
- Use contextIsolation: true in webPreferences
- Enable nodeIntegration: false for security
- Handle app lifecycle events properly
- Use IPC channels for communication with renderer
- Avoid exposing Node.js APIs directly to renderer

## Package.json
- Keep dependencies minimal and up-to-date
- Use electron-builder for cross-platform builds
- Configure build options for Windows and macOS targets
- Set appropriate app metadata (name, version, description)

## Preload Script (preload.js)
- Expose only necessary APIs via contextBridge
- Validate all IPC messages
- Implement secure communication patterns

## Security
- Enable security warnings in development
- Use Content Security Policy headers
- Regularly audit dependencies for vulnerabilities

## Performance
- Minimize main process workload
- Use web workers for heavy computations
- Optimize bundle size and loading times