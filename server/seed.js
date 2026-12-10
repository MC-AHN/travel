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
  .select('id,content_json')
  .eq('id', 1)
  .maybeSingle();
if (contentReadError) throw contentReadError;

if (!existingContent) {
  const { error } = await supabase.from('site_content').insert({
    id: 1,
    content_json: defaultSiteContent
  });
  if (error) throw error;
} else if (
  existingContent.content_json?.welcomePoster?.image ===
  '/assets/packages/umrah-full-ramadhan-lampung-2027-30-hari-rp39-juta.jpeg'
) {
  const { error } = await supabase.from('site_content')
    .update({
      content_json: {
        ...existingContent.content_json,
        welcomePoster: {
          ...existingContent.content_json.welcomePoster,
          image: defaultSiteContent.welcomePoster.image,
          alt: defaultSiteContent.welcomePoster.alt
        }
      }
    })
    .eq('id', 1);
  if (error) throw error;
}

const featuredPackages = defaultPackages.slice(0, 2);
const featuredPackageCount = featuredPackages.length;
const featuredPackageKeys = new Set(featuredPackages
  .map(packageItem => `package-${packageItem.id}`));
const { data: existingPackages, error: packagesReadError } = await supabase.from('site_packages')
  .select('id,package_key,sort_order')
  .order('sort_order')
  .order('id');
if (packagesReadError) throw packagesReadError;

const existingPackageKeys = new Set((existingPackages ?? []).map(item => item.package_key));
const missingFeaturedPackages = [...featuredPackageKeys]
  .some(packageKey => !existingPackageKeys.has(packageKey));
if (missingFeaturedPackages) {
  let nextSortOrder = featuredPackageCount;
  for (const existingPackage of existingPackages ?? []) {
    const featuredIndex = featuredPackages
      .findIndex(packageItem => `package-${packageItem.id}` === existingPackage.package_key);
    const sortOrder = featuredIndex >= 0 ? featuredIndex : nextSortOrder++;
    if (existingPackage.sort_order === sortOrder) continue;

    const { error } = await supabase.from('site_packages')
      .update({ sort_order: sortOrder })
      .eq('id', existingPackage.id);
    if (error) throw error;
    existingPackage.sort_order = sortOrder;
  }
}

let nextSortOrder = Math.max(
  featuredPackageCount,
  ...(existingPackages ?? []).map(item => item.sort_order + 1)
);
for (const packageItem of defaultPackages) {
  const packageKey = `package-${packageItem.id}`;
  if (existingPackageKeys.has(packageKey)) continue;
  const featuredIndex = featuredPackages.findIndex(item => `package-${item.id}` === packageKey);

  const { error } = await supabase.from('site_packages').insert({
    package_key: packageKey,
    content_json: packageItem,
    is_active: true,
    sort_order: featuredIndex >= 0 ? featuredIndex : nextSortOrder++
  });
  if (error) throw error;
}

console.log('Default site content and packages are ready.');
