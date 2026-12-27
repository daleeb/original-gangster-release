// Build the desktop installers. OneDrive locks freshly extracted folders and
// breaks electron-builder's renames, so a checkout inside OneDrive packages to
// %LOCALAPPDATA%\OriginalGangster-release instead (override: OG_RELEASE_DIR).
// Windows has no execute bit, so a Linux tar.gz built here comes out with the
// binaries unrunnable. Archive linux-unpacked once and mark ELF files 0755.
// (AppImage cannot be built on Windows: electron-builder ships no mksquashfs.)
// Usage: node scripts/package-desktop.mjs [electron-builder args, e.g. --win, --linux tar.gz]
import { spawnSync } from 'node:child_process';
import { openSync, readSync, closeSync, readFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { create } from 'tar';

const synced = /onedrive/i.test(process.cwd());
const out = process.env.OG_RELEASE_DIR
  ?? (synced && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'OriginalGangster-release') : 'release');
console.log(`Packaging to ${path.resolve(out)}`);
const targets = process.argv.slice(2);
const linux = targets.indexOf('--linux');
// Avoid compressing the entire game twice when cross-packaging on Windows.
const linuxArchive = process.platform === 'win32' && linux >= 0 && targets[linux + 1] === 'tar.gz';
if (linuxArchive) targets[linux + 1] = 'dir';
// Use the pinned CLI directly so paths and flags never pass through a shell.
const cli = path.resolve('node_modules/electron-builder/cli.js');
const args = [cli, ...targets, `-c.directories.output=${out}`];
const run = spawnSync(process.execPath, args, { stdio: 'inherit' });
if (run.error) throw run.error;
if (run.status !== 0) process.exit(run.status ?? 1);

const { name, version } = JSON.parse(readFileSync('package.json', 'utf8'));
const tarball = path.join(out, `${name}-${version}.tar.gz`);
if (linuxArchive) {
  const isElf = file => {
    const fd = openSync(file, 'r'), magic = Buffer.alloc(4);
    try { readSync(fd, magic, 0, 4, 0); } finally { closeSync(fd); }
    return magic.equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]));
  };
  const root = `${name}-${version}`;
  const executables = [];
  await create({
    gzip: true, portable: true, cwd: out, file: `${tarball}.tmp`,
    onWriteEntry(entry) {
      const source = path.join(out, entry.path);
      entry.path = entry.path.replace(/^linux-unpacked/, root);
      const exec = entry.type === 'Directory' || (entry.type === 'File' && isElf(source));
      entry.mode = exec ? 0o755 : 0o644;
      if (exec && entry.type === 'File') executables.push(path.basename(entry.path));
    },
  }, ['linux-unpacked']);
  if (!executables.includes(name)) throw new Error('Missing executable in Linux archive');
  renameSync(`${tarball}.tmp`, tarball);
  console.log(`Packaged ${path.basename(tarball)} with Linux permissions (0755: ${executables.join(', ')})`);
}
