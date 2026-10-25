# YouTube Transcript Copier

A Chrome extension that allows you to copy YouTube video transcripts with a single click.

## Features

- Simple one-click copy of YouTube transcripts
- Works with any YouTube video that has captions/transcripts
- Clean, user-friendly interface

## Installation

### Loading the Unpacked Extension

1. Download or clone this repository to your computer
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" by toggling the switch in the top right corner
4. Click "Load unpacked" and select the folder containing the extension files
5. The extension should now be installed and visible in your Chrome toolbar

### Creating the Icon

Before loading the extension, you'll need to create icon files in the `images` folder:
- icon16.png (16x16 pixels)
- icon48.png (48x48 pixels)
- icon128.png (128x128 pixels)

You can use any image editing software to create these icons.

## Usage

1. Navigate to any YouTube video that has a transcript available
2. Click on the YouTube Transcript Copier extension icon in your Chrome toolbar
3. Click the "Copy Transcript" button
4. The transcript will be copied to your clipboard, ready to paste anywhere

## Notes

- The extension requires the video to have available transcripts/captions
- Some videos may not have transcripts available
- The extension works best with the standard YouTube interface

## Development and Automated Versioning

This repository includes automated version management to ensure every update receives a new version number:

- **Automatic Pre-Commit Hook**: Whenever you commit code changes, the hook automatically increments the patch version in `manifest.json` and `package.json`.
- **Automated GitHub Releases**: On every push to `main`, GitHub Actions packages the extension and creates a GitHub Release with the bundled `.zip` archive.
- **Manual Version Bump**:
  - `npm run bump:patch` — Increments patch (e.g., 1.0.2 -> 1.0.3)
  - `npm run bump:minor` — Increments minor (e.g., 1.0.2 -> 1.1.0)
  - `npm run bump:major` — Increments major (e.g., 1.0.2 -> 2.0.0)
- **Packaging**:
  - `npm run pack` — Builds a distributable `.zip` file in `dist/`.

## License

MIT License

## Privacy

This extension does not collect any user data. It only accesses the transcript content of the YouTube video you are currently watching.
 