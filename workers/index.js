import { createClient } from '@supabase/supabase-js';
import { httpServerHandler } from 'cloudflare:node';
import { env } from 'cloudflare:workers';
import { createApp } from '../server/app.js';

const supabaseUrl = env.SUPABASE_URL;
const secretKey = env.SUPABASE_SECRET_KEY;
if (!supabaseUrl || !secretKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY must be configured as Worker secrets.');
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false
  }
});
const app = createApp({
  supabase,
  secureCookies: true,
  jwtSecret: secretKey
});

app.listen(3000);
export default httpServerHandler({ port: 3000 });
