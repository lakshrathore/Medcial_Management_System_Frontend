// Builds the signed release APK and copies it to the website: public/downloads/brio-vet-manager.apk
// Needs: JDK 21, Android SDK (ANDROID_HOME or android/local.properties), android/keystore.properties
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '..');
const android = path.join(root, 'android');
if (!fs.existsSync(path.join(android, 'keystore.properties'))) {
  console.error('Missing android/keystore.properties (see keystore.properties.example). Refusing to build an unsigned APK.');
  process.exit(1);
}
const run = (cmd, cwd = root) => execSync(cmd, { cwd, stdio: 'inherit' });
run('npx cap sync android');
run(process.platform === 'win32' ? `"${path.join(android, 'gradlew.bat')}" assembleRelease` : './gradlew assembleRelease', android);

const apk = path.join(android, 'app/build/outputs/apk/release/app-release.apk');
const out = path.resolve(root, '../public/downloads/brio-vet-manager.apk');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.copyFileSync(apk, out);
const buf = fs.readFileSync(out);
console.log(`\nAPK ready: ${out}\nSize: ${(buf.length / 1048576).toFixed(2)} MB\nSHA-256: ${crypto.createHash('sha256').update(buf).digest('hex')}`);
