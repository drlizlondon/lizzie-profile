import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { homeContentPlugin } from './scripts/vite-home-content-plugin.js';

const projectPages = [
  'bumpnotes',
  'aurelle',
  'common-ground',
  'big-picture-planner',
  'mybishbash',
];

export default defineConfig({
  plugins: [homeContentPlugin()],
  build: {
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, 'index.html'),
        resources: resolve(import.meta.dirname, 'resources.html'),
        watchAi: resolve(import.meta.dirname, 'watch-ai.html'),
        buildABusiness: resolve(import.meta.dirname, 'build-a-business.html'),
        buildAWebsite: resolve(import.meta.dirname, 'build-a-website.html'),
        bettyPrompt: resolve(import.meta.dirname, 'betty-prompt.html'),
        tabCleaner: resolve(import.meta.dirname, 'tab-cleaner.html'),
        fablePromptRedirect: resolve(import.meta.dirname, 'fable-prompt.html'),
        claudeAndMuse: resolve(import.meta.dirname, 'claude-and-muse.html'),
        aiEmailBoard: resolve(import.meta.dirname, 'ai-email-board.html'),
        privacy: resolve(import.meta.dirname, 'privacy.html'),
        unsubscribe: resolve(import.meta.dirname, 'unsubscribe.html'),
        blog: resolve(import.meta.dirname, 'blog.html'),
        blogAiPoweredFreedom: resolve(import.meta.dirname, 'blog/ai-powered-freedom.html'),
        notFound: resolve(import.meta.dirname, '404.html'),
        ...Object.fromEntries(
          projectPages.map((name) => [name, resolve(import.meta.dirname, `projects/${name}.html`)]),
        ),
      },
    },
  },
});
