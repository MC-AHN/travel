import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const supabaseUrl = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? '';
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY
    ?? env.VITE_SUPABASE_PUBLISHABLE_KEY
    ?? env.VITE_SUPABASE_ANON_KEY
    ?? '';

  return {
    base: '/',
    plugins: [
      react(),
      {
        name: 'supabase-storage-favicon',
        transformIndexHtml: {
          order: 'pre',
          handler(html) {
            return html.replaceAll('%SUPABASE_URL%', supabaseUrl.replace(/\/+$/, ''));
          }
        }
      }
    ],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(supabaseUrl),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(publishableKey)
    }
  };
});
