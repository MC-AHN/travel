import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const outputDirectory = process.argv[2];
const supabaseUrl = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!outputDirectory) throw new Error('Output directory is required.');
if (!supabaseUrl || !secretKey) throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required.');

const supabase = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false
  }
});

async function listFiles(prefix = '') {
  const result = [];
  let page = 0;
  while (true) {
    const { data, error } = await supabase.storage.from('site-media').list(prefix, {
      limit: 1000,
      offset: page * 1000,
      sortBy: { column: 'name', order: 'asc' }
    });
    if (error) throw error;
    if (!data?.length) break;

    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) {
        result.push(...await listFiles(path));
      } else {
        result.push(path);
      }
    }

    if (data.length < 1000) break;
    page += 1;
  }
  return result;
}

const files = await listFiles();
for (const path of files) {
  const { data, error } = await supabase.storage.from('site-media').download(path);
  if (error) throw error;
  const destination = join(outputDirectory, path);
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, Buffer.from(await data.arrayBuffer()));
}

console.log(`Backed up ${files.length} Supabase Storage objects.`);
