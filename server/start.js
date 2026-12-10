import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import express from 'express';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const defaultDistDirectory = fileURLToPath(new URL('../dist/', import.meta.url));

export function createProductionApp({ supabase, distDirectory = defaultDistDirectory }) {
  const indexFile = resolve(distDirectory, 'index.html');
  if (!existsSync(indexFile)) {
    throw new Error('Production build not found. Run "npm run build" before starting the server.');
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(createApp({ supabase, secureCookies: true }));
  app.use(express.static(distDirectory, { index: false }));
  app.use((request, response, next) => {
    if (request.method !== 'GET' || !request.accepts('html')) {
      next();
      return;
    }
    response.sendFile(indexFile, error => {
      if (error) next(error);
    });
  });
  app.use((error, _request, response, next) => {
    console.error('Production server request failed:', error);
    if (response.headersSent) {
      next(error);
      return;
    }
    response.status(500).send('Internal server error');
  });
  return app;
}

function startServer() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !secretKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY are required.');
  }

  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('PORT must be a valid TCP port.');
  }

  const supabase = createClient(supabaseUrl, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false
    }
  });
  const app = createProductionApp({ supabase });
  app.listen(port, () => {
    console.log(`Production server listening on port ${port}`);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer();
}
