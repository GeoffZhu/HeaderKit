import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'HeaderKit',
    description: 'Inspect and prepare HTTP header workflows from the browser.',
    permissions: ['storage', 'declarativeNetRequest', 'tabs'],
    host_permissions: ['<all_urls>'],
    action: {
      default_title: 'HeaderKit',
    },
  },
});
