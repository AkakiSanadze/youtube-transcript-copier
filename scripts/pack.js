import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.json'), 'utf8'));
const version = manifest.version;
const distDir = path.join(rootDir, 'dist');

if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

const zipName = `youtube-transcript-copier-v${version}.zip`;
const zipPath = path.join(distDir, zipName);

// Files to include in the extension package
const filesToInclude = [
  'manifest.json',
  'background.js',
  'content.js',
  'offscreen.html',
  'offscreen.js',
  'options.html',
  'options.js',
  'popup.html',
  'popup.js',
  'popup.css',
  'images'
];

if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

execSync(`zip -r "${zipPath}" ${filesToInclude.join(' ')}`, {
  cwd: rootDir,
  stdio: 'inherit'
});

console.log(`\nCreated extension package: ${zipPath}`);
