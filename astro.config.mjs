// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://ivihd.com',
  output: 'static',
  integrations: [
    sitemap({
      serialize(item) {
        // страницы пагинации — с меньшим приоритетом
        if (/\/(filmy|serialy)\/page\//.test(item.url)) {
          item.priority = 0.4;
        } else if (/\/(filmy|serialy|podborki)\//.test(item.url)) {
          item.priority = 0.8;
        }
        return item;
      },
    }),
  ],
  build: {
    inlineStylesheets: 'auto',
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      cssMinify: true,
    },
  },
});
