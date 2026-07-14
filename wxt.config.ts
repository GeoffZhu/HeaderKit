import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    plugins: [tailwindcss()],
  }),
  manifest: {
    name: 'HeaderKit',
    description:
      'Modify browser request and response headers, cookies, and redirects with flexible filters and agent-friendly automation.',
    permissions: ['storage', 'declarativeNetRequest', 'tabs'],
    host_permissions: ['<all_urls>'],
    action: {
      default_title: 'HeaderKit',
    },
  },
});
