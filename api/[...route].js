import { createClient } from '@supabase/supabase-js';
import { createApp } from '../server/app.js';

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

function missingConfiguration(_request, response) {
  response.status(500).json({ error: 'Supabase server configuration is incomplete.' });
}

const handler = supabaseUrl && serviceRoleKey
  ? createApp({
    supabase: createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false
      }
    }),
    secureCookies: true
  })
  : missingConfiguration;

export default handler;

export const config = {
  api: {
    bodyParser: false
  }
};
