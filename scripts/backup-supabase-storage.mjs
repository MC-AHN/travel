import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const outputDirectory = process.argv[2];
const requestedBuckets = process.argv.slice(3);
const bucketNames = requestedBuckets.length ? requestedBuckets : ['site-media'];
const supabaseUrl = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!outputDirectory) throw new Error('Output directory is required.');
if (!supabaseUrl || !secretKey) throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required.');
if (bucketNames.some(name => !/^[a-z0-9-]+$/.test(name))) {
  throw new Error('Bucket names may only contain lowercase letters, digits, and hyphens.');
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false
  }
});

async function listFiles(bucketName, prefix = '') {
  const result = [];
  let page = 0;
  while (true) {
    const { data, error } = await supabase.storage.from(bucketName).list(prefix, {
      limit: 1000,
      offset: page * 1000,
      sortBy: { column: 'name', order: 'asc' }
    });
    if (error) throw error;
    if (!data?.length) break;

    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) {
        result.push(...await listFiles(bucketName, path));
      } else {
        result.push(path);
      }
    }

    if (data.length < 1000) break;
    page += 1;
  }
  return result;
}

let totalFiles = 0;
for (const bucketName of bucketNames) {
  const files = await listFiles(bucketName);
  for (const path of files) {
    const { data, error } = await supabase.storage.from(bucketName).download(path);
    if (error) throw error;
    const destination = join(outputDirectory, bucketName, path);
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, Buffer.from(await data.arrayBuffer()));
  }
  console.log(`Backed up ${files.length} objects from ${bucketName}.`);
  totalFiles += files.length;
}

console.log(`Backed up ${totalFiles} Supabase Storage objects from ${bucketNames.length} buckets.`);
