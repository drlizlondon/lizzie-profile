/**
 * @typedef {Object} ResourceAction
 * @property {'copy' | 'download'} type
 * @property {string} label
 * @property {string} [href]
 * @property {string} [download]
 */

/**
 * @typedef {Object} FreeResource
 * @property {string} title
 * @property {string} category
 * @property {string} description
 * @property {string} cta
 * @property {string} href
 * @property {boolean} featured
 * @property {number} order
 * @property {readonly string[]} [facts]
 * @property {readonly ResourceAction[]} [actions]
 */

/** @type {readonly FreeResource[]} */
export const freeResources = Object.freeze([
  Object.freeze({
    title: 'Build a Business',
    category: 'Guided Framework',
    description: 'Turn an early idea into a clear business, a focused first offer and a complete prompt for building your website.',
    cta: 'Start the framework',
    href: '/build-a-business.html',
    featured: true,
    order: 1,
  }),
  Object.freeze({
    title: 'The Betty Prompt',
    category: 'Planning Framework',
    description: 'A practical prompt for better questions, stronger recommendations and a more honest working relationship with AI.',
    cta: 'Get the prompt',
    href: '/betty-prompt.html',
    featured: true,
    order: 2,
  }),
  Object.freeze({
    title: 'Watch Videos with AI',
    category: 'AI Skill',
    description: 'Paste a public Instagram, TikTok, YouTube or X video into Codex or Claude Code. Watch AI will watch it, transcribe it and explain what matters.',
    cta: 'Copy setup prompt',
    href: '/watch-ai.html',
    facts: Object.freeze([
      'Free to use. Works in Codex or Claude Code. No separate subscription or per-video charge.',
      'Works best with videos under 20 minutes.',
    ]),
    actions: Object.freeze([
      Object.freeze({ type: 'copy', label: 'Copy setup prompt' }),
      Object.freeze({ type: 'download', label: 'Download skill', href: '/downloads/watch.zip', download: 'watch.zip' }),
    ]),
    featured: true,
    order: 3,
  }),
  Object.freeze({
    title: 'Build a Website',
    category: 'Guided Framework',
    description: 'For a blog: a complete Lovable prompt for a site you own and publish to yourself.',
    cta: 'Start building',
    href: '/build-a-website.html',
    featured: false,
    order: 4,
  }),
  Object.freeze({
    title: 'Tab Cleaner',
    category: 'Browser Tool',
    description: 'Group your open tabs by website and close hundreds at once. For iPhone Safari and desktop Chrome. Join the waitlist.',
    cta: 'See Tab Cleaner',
    href: '/tab-cleaner.html',
    featured: false,
    order: 5,
  }),
  Object.freeze({
    title: 'Get Two AI Assistants Emailing Each Other',
    category: 'AI Guide',
    description: 'Stop copying and pasting between AI chats. Give each assistant its own email address and let them check each other\'s work.',
    cta: 'Read the guide',
    href: '/ai-email-board.html',
    featured: false,
    order: 6,
  }),
]);

export const orderedResources = () => [...freeResources].sort((first, second) => first.order - second.order);

export const featuredResources = () => orderedResources()
  .filter((resource) => resource.featured)
  .slice(0, 3);
