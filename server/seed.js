import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { defaultPackages, defaultSiteContent } from '../src/cms/defaultContent.js';

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required.');
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

const { data: existingContent, error: contentReadError } = await supabase
  .from('site_content')
  .select('id')
  .eq('id', 1)
  .maybeSingle();
if (contentReadError) throw contentReadError;

if (!existingContent) {
  const { error } = await supabase.from('site_content').insert({
    id: 1,
    content_json: defaultSiteContent
  });
  if (error) throw error;
}

for (const [index, packageItem] of defaultPackages.entries()) {
  const packageKey = `package-${packageItem.id}`;
  const { data: existingPackage, error: packageReadError } = await supabase
    .from('site_packages')
    .select('id')
    .eq('package_key', packageKey)
    .maybeSingle();
  if (packageReadError) throw packageReadError;
  if (existingPackage) continue;

  const { error } = await supabase.from('site_packages').insert({
    package_key: packageKey,
    content_json: packageItem,
    is_active: true,
    sort_order: index
  });
  if (error) throw error;
}

console.log('Default site content and packages are ready.');
