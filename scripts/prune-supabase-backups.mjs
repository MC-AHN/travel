import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';

const execFileAsync = promisify(execFile);
const dailyBackupLimit = 7;
const weeklyBackupLimit = 4;

function getDatedBackupFiles(files, now) {
  const timestamp = now.getTime();
  return files
    .filter(file => !file.IsDir && file.Name.endsWith('.gpg'))
    .map(file => {
      const modifiedAt = new Date(file.ModTime).getTime();
      if (!Number.isFinite(modifiedAt)) {
        throw new Error(`Backup file has an invalid modification time: ${file.Name}`);
      }
      return { ...file, age: timestamp - modifiedAt };
    });
}

export function getDailyBackupsToDelete(files, now = new Date()) {
  const datedFiles = getDatedBackupFiles(files, now);
  const keep = new Set(
    datedFiles
      .sort((left, right) => left.age - right.age)
      .slice(0, dailyBackupLimit)
  );
  return datedFiles.filter(file => !keep.has(file));
}

export function getFullBackupsToDelete(files, now = new Date()) {
  const datedFiles = getDatedBackupFiles(files, now);
  const weekly = datedFiles
    .filter(file => !file.Name.startsWith('monthly-'))
    .sort((left, right) => left.age - right.age);
  const monthly = datedFiles
    .filter(file => file.Name.startsWith('monthly-'))
    .sort((left, right) => left.age - right.age);
  const keep = new Set([
    ...weekly.slice(0, weeklyBackupLimit),
    ...monthly.slice(0, 1)
  ]);

  return datedFiles.filter(file => !keep.has(file));
}

async function listRemoteFiles(remotePath) {
  const { stdout } = await execFileAsync('rclone', ['lsjson', remotePath, '--files-only']);
  const files = JSON.parse(stdout);
  return files.map(file => ({ ...file, remotePath }));
}

async function deleteRemoteFiles(files) {
  for (const file of files) {
    if (file.Name.includes('/') || file.Name.includes('\\')) {
      throw new Error(`Unexpected backup filename in remote listing: ${file.Name}`);
    }
    await execFileAsync('rclone', ['deletefile', `${file.remotePath}/${file.Name}`]);
  }
}

async function pruneBackups(remoteRoot) {
  if (!remoteRoot) throw new Error('A remote backup directory is required.');
  const databasePath = `${remoteRoot}/database/daily`;
  const fullPath = `${remoteRoot}/full`;
  await execFileAsync('rclone', ['mkdir', databasePath]);
  await execFileAsync('rclone', ['mkdir', fullPath]);

  const [dailyFiles, fullFiles, legacyFiles] = await Promise.all([
    listRemoteFiles(databasePath),
    listRemoteFiles(fullPath),
    listRemoteFiles(remoteRoot)
  ]);
  const dailyToDelete = getDailyBackupsToDelete(dailyFiles);
  const allFullFiles = [
    ...fullFiles,
    ...legacyFiles.filter(file => file.Name.endsWith('-supabase.tar.gz.gpg'))
  ];
  const fullToDelete = getFullBackupsToDelete(allFullFiles);

  await deleteRemoteFiles(dailyToDelete);
  await deleteRemoteFiles(fullToDelete);
  console.log(`Removed ${dailyToDelete.length} expired daily database backup(s).`);
  console.log(`Removed ${fullToDelete.length} expired full backup(s).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await pruneBackups(process.argv[2]);
}
