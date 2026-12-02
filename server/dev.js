import 'dotenv/config';
import { createServer } from 'node:http';
import { createClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';
import { createApp } from './app.js';

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required.');
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});
const app = createApp({ supabase, secureCookies: false });
const server = createServer(app);
const vite = await createViteServer({
  appType: 'spa',
  server: {
    middlewareMode: true,
    hmr: { server }
  }
});

app.use(vite.middlewares);
const port = Number(process.env.PORT ?? 3001);
server.listen(port, '127.0.0.1', () => {
  console.log(`Development server running at http://127.0.0.1:${port}`);
});
