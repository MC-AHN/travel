import { createClient } from '@supabase/supabase-js';
import { createApp } from '../server/app.js';

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

function missingConfiguration(_request, response) {
  response.status(500).json({ error: 'Supabase server configuration is incomplete.' });
}

const app = supabaseUrl && serviceRoleKey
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

const vercelRouteParameter = '__vercel_path';
const validRoutePattern = /^[A-Za-z0-9._~/-]+$/;

export default function handler(request, response) {
  const route = request.query?.[vercelRouteParameter];
  if (
    typeof route !== 'string' ||
    !route ||
    !validRoutePattern.test(route) ||
    route.split('/').includes('..')
  ) {
    response.status(400).json({ error: 'API route tidak valid.' });
    return;
  }

  const url = new URL(request.url, 'http://vercel.local');
  url.searchParams.delete(vercelRouteParameter);
  request.url = `/api/${route}${url.search}`;
  return app(request, response);
}

export const config = {
  api: {
    bodyParser: false
  }
};
