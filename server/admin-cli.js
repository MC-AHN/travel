import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { createClient } from '@supabase/supabase-js';
import { hashAdminPassword } from './admin-auth.js';

function readHidden(label) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
    return Promise.reject(new Error('Run this command in an interactive terminal.'));
  }

  return new Promise((resolve, reject) => {
    let value = '';
    const cleanup = () => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
    };
    const onData = chunk => {
      for (const character of chunk.toString('utf8')) {
        if (character === '\u0003') {
          cleanup();
          reject(new Error('Admin setup cancelled.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          cleanup();
          resolve(value);
          return;
        }
        if (character === '\u007f' || character === '\b') value = value.slice(0, -1);
        else value += character;
      }
    };
    stdout.write(label);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

const action = process.argv[2];
if (!['create', 'reset'].includes(action)) {
  throw new Error('Usage: node server/admin-cli.js <create|reset>');
}
const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required.');
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

let username = (process.argv[3] ?? '').trim();
if (!username) {
  const prompt = createInterface({ input: stdin, output: stdout });
  username = (await prompt.question('Admin username: ')).trim();
  prompt.close();
}
if (!/^[A-Za-z0-9._-]{3,80}$/.test(username)) {
  throw new Error('Username must be 3 to 80 letters, numbers, dots, underscores, or hyphens.');
}

const password = await readHidden('New password (12–128 characters): ');
const confirmation = await readHidden('Confirm password: ');
if (password !== confirmation) throw new Error('The passwords do not match.');
const passwordHash = await hashAdminPassword(password);

if (action === 'create') {
  const { count, error: countError } = await supabase
    .from('admin_users')
    .select('id', { count: 'exact', head: true });
  if (countError) throw countError;
  if (count > 0) throw new Error('An admin account already exists; use the reset action instead.');

  const { error } = await supabase.from('admin_users').insert({
    id: randomUUID(),
    username,
    password_hash: passwordHash
  });
  if (error) throw error;
  console.log('Admin account created.');
} else {
  const { data: admin, error: readError } = await supabase.from('admin_users')
    .select('id')
    .eq('username', username)
    .eq('is_active', true)
    .maybeSingle();
  if (readError) throw readError;
  if (!admin) throw new Error('Active admin account not found.');

  const { error: updateError } = await supabase.from('admin_users')
    .update({
      password_hash: passwordHash,
      admin_token: null,
      admin_token_expires_at: null,
      updated_at: new Date().toISOString()
    })
    .eq('id', admin.id);
  if (updateError) throw updateError;
  console.log('Admin password reset; the active login session was revoked.');
}
