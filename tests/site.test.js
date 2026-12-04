import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import homeContent from '../content/home.json' with { type: 'json' };

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
const js = await readFile(new URL('../main.js', import.meta.url), 'utf8');
const bettyHtml = await readFile(new URL('../betty-prompt.html', import.meta.url), 'utf8');
const legacyPromptHtml = await readFile(new URL('../fable-prompt.html', import.meta.url), 'utf8');

test('homepage contains the required positioning and project links', () => {
  assert.match(html, /<span>Ideas<\/span>/);
  assert.match(html, /<span>Impact<\/span>/);
  assert.match(html, /<span class="accent-text">In Real Life<\/span>/);
  assert.doesNotMatch(html, /Ideas\.|Impact\.|In Real Life\./);
  assert.match(html, /data-project-carousel/);
  assert.equal((js.match(/caseStudy: '\/projects\//g) ?? []).length, 3);
  assert.match(html, /aria-label="Three featured projects"/);
  assert.equal(homeContent.projectsSection.heading, 'Every project begins with a problem worth solving.');
  assert.match(html, /\[\[home:projectsSection\.heading]]/);
  assert.match(html, /See My Work/);
  assert.doesNotMatch(html, /Explore Projects|Public learning/);
  assert.match(html, /Work with me/);
  assert.match(js, /\.\.\.homeContent\.projects\.bumpnotes/);
  assert.match(homeContent.projects.bumpnotes.problem, /Pregnancy information is fragmented/);
  assert.match(homeContent.projects.bumpnotes.built, /A patient-owned pregnancy record that helps women capture what matters/);
  assert.match(js, /Problem<\/dt>/);
  assert.match(js, /What I built<\/dt>/);
  assert.match(js, /What changed<\/dt>/);
  assert.match(js, /What this shows<\/dt>/);
  assert.match(js, /href="\$\{project\.website\}"[^>]*>Visit \$\{project\.name\} <span aria-hidden="true">→<\/span>/);
  assert.doesNotMatch(js, /Read case study|websiteLabel/);
  assert.doesNotMatch(js, /You’ve seen how I think\.|Explore more work/);
  assert.match(html, /Got something important to build\?/);
  assert.doesNotMatch(js, /name: 'Mission Control'|name: 'Common Ground'|name: 'Aurelle'/);
  assert.doesNotMatch(js, /visual: 'phone'/);
  assert.match(html, /aria-label="Previous project"/);
  assert.match(html, /aria-label="Next project"/);
  assert.doesNotMatch(html, /intro-gate|intro-panel|lizzie-home-intro|has-intro/);
});

test('homepage exposes semantic navigation and a single h1', () => {
  assert.match(html, /<nav[^>]+aria-label="Primary navigation"/);
  assert.equal((html.match(/<h1/g) ?? []).length, 1);
  assert.match(html, /class="skip-link"/);
  const primaryNav = html.match(/<nav id="site-nav"[\s\S]*?<\/nav>/)?.[0] ?? '';
  assert.match(primaryNav, />Home</);
  assert.match(primaryNav, />About</);
  assert.match(primaryNav, />Projects</);
  assert.match(primaryNav, />Free Resources</);
  assert.match(primaryNav, />Contact</);
  assert.doesNotMatch(primaryNav, />Build a Business</);
  assert.ok(primaryNav.indexOf('>Home<') < primaryNav.indexOf('>About<'));
  assert.ok(primaryNav.indexOf('>About<') < primaryNav.indexOf('>Projects<'));
  assert.ok(primaryNav.indexOf('>Projects<') < primaryNav.indexOf('>Free Resources<'));
  assert.ok(primaryNav.indexOf('>Free Resources<') < primaryNav.indexOf('>Contact<'));
  assert.doesNotMatch(primaryNav, />Work<|>Portfolio<|>Media|>Public Voice</);
  assert.match(js, /aria-current/);
  assert.match(js, /new IntersectionObserver\(scheduleActiveNavUpdate/);
  assert.doesNotMatch(js, /window\.scrollY \+ Math\.min/);
  assert.match(html, /data-nav-target="home"/);
  assert.match(homeContent.hero.leadBody, /AI has shortened the distance between an idea and something real/);
  assert.match(html, /\[\[home:hero\.leadBody]]/);
  assert.doesNotMatch(html, /Leadership Fellow/);
  assert.match(html, /data-nav-target="contact" data-nav-neutral/);
  assert.match(css, /body\.menu-open \.nav-scrim/);
  assert.match(css, /\.nav-scrim\{background:#fcfcfb;-webkit-backdrop-filter:none;backdrop-filter:none\}/);
  assert.match(css, /body\.menu-closing \.nav-scrim/);
  assert.match(js, /navigationLockId/);
  assert.match(js, /if \(menuOpen \|\| menuClosing \|\| navigationLockId\) return/);
  assert.match(js, /document\.body\.style\.position = 'fixed'/);
  assert.match(js, /element\.setAttribute\('inert', ''\)/);
  assert.match(js, /navigateFromMobileMenu/);
  assert.match(js, /navScrim\?\.addEventListener\('click', \(\) => setMenu\(false/);
  assert.match(js, /masthead\?\.addEventListener\('click'/);
  assert.match(js, /focusTarget\.focus\(\{ preventScroll: true \}\)/);
  assert.doesNotMatch(html, /Speaking and education|Dr Liz London|instagram\.com\/drlizlondon/);
  assert.match(html, /data-nav-target="resources"/);
  assert.equal(homeContent.resources.intro, 'Simple frameworks and AI tools you can start using today.');
  assert.match(html, /\[\[home:resources\.intro]]/);
  assert.doesNotMatch(html, /Experience how I approach ideas, assumptions and decisions/);
  assert.match(html, /data-resource-view="featured"/);
  assert.match(html, /href="\/resources\.html">Browse all free resources/);
  assert.match(js, /import '\.\/resources\.js'/);
  assert.doesNotMatch(html, /The Fable Prompt|href="\/fable-prompt\.html">Copy it now/);
  assert.match(legacyPromptHtml, /window\.location\.replace\(`\/betty-prompt\.html/);
  assert.match(legacyPromptHtml, /rel="canonical" href="https:\/\/drlizlondon\.com\/betty-prompt"/);
  assert.doesNotMatch(html, /data-fable-prompt/);
  assert.match(bettyHtml, /data-copy-fable/);
  assert.match(bettyHtml, /Act as an expert collaborator, not just an assistant\./);
  assert.match(bettyHtml, /Ask a clarifying question only when the missing information would materially change the answer\./);
  assert.match(bettyHtml, /make a reasonable assumption, state it clearly and continue\./);
  assert.match(bettyHtml, /Be honest about uncertainty, limitations and trade-offs\./);
  assert.match(bettyHtml, /not merely finished\./);
  assert.doesNotMatch(bettyHtml, /not just complete|Ask clarifying questions if essential information is missing/);
  assert.match(bettyHtml, /What does it do\?/);
  assert.match(bettyHtml, /data-download-fable/);
  assert.match(bettyHtml, /data-download-fable-pro/);
  assert.match(js, /navigator\.clipboard\.writeText\(prompt\)/);
  assert.match(html, /Send enquiry/);
  assert.match(html, /hello@drlizlondon\.com/);
});

test('styles include mobile and reduced motion treatments', () => {
  assert.match(css, /@media\(max-width:820px\)/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /footer\{min-height:36px;padding-top:\.5rem;padding-bottom:\.5rem/);
  assert.match(css, /footer>p:nth-child\(2\)\{display:none\}/);
  assert.match(css, /\.site-header,\.site-header\.is-scrolled\{position:fixed;padding-top:\.55rem;padding-bottom:\.55rem/);
  assert.match(css, /\.site-nav a\{font-size:\.72rem;letter-spacing:\.1em\}/);
  assert.match(css, /touch-action:pan-y/);
  assert.match(css, /min-height:100svh/);
  assert.match(css, /\.projects-section\{min-height:0;padding-top:calc\(3\.65rem/);
  assert.match(css, /max-height:34svh/);
  assert.match(css, /max-width:480px\) and \(max-height:780px/);
  assert.match(css, /height:clamp\(42rem,calc\(100svh - 2\.875rem\),58rem\)/);
  assert.match(css, /grid-template-columns:minmax\(0,1fr\);align-content:center;justify-items:center/);
  assert.match(css, /max-width:480px\) and \(max-height:650px/);
  assert.match(css, /height:calc\(100svh - 4rem\);min-height:31\.5rem;overflow:hidden/);
  assert.match(css, /\.portrait-wrap\{left:50%;transform:translateX\(-50%\)\}/);
  assert.match(css, /\.about-copy\{width:100%;max-width:44rem\}/);
  assert.match(js, /Math\.abs\(distanceX\) >= 48/);
  assert.doesNotMatch(js, /activeSlide\.scrollHeight|viewport\.style\.(?:height|setProperty\(['"]height)/);
  assert.doesNotMatch(css, /intro-door|intro-panel|has-intro|intro-complete/);
  assert.doesNotMatch(js, /intro-complete|data-intro-gate/);
  assert.match(css, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(css, /\.resources-browse-link\{[^}]*grid-area:browse/);
  assert.match(css, /\.resource-card:hover,\.resource-card:focus-within\{background:#faf9f7\}/);
  assert.match(css, /translateX\(3px\)/);
  assert.match(css, /\.resources-section\{display:block;padding-top:3\.5rem;padding-bottom:3\.5rem\}/);
  assert.match(css, /\.resources-browse-link\{min-height:46px;margin-top:1\.1rem/);
  assert.doesNotMatch(css, /\.resource-card:hover[^}]*scale|\.resource-card:hover[^}]*box-shadow/);
});

test('the portrait image served at og:image/twitter:image exists under public/ so Vite ships it verbatim', async () => {
  const portraitPublicPath = fileURLToPath(new URL('../public/assets/images/lizzie-portrait.jpg', import.meta.url));
  await assert.doesNotReject(
    access(portraitPublicPath),
    'public/assets/images/lizzie-portrait.jpg must exist — Vite only serves absolute-path (leading "/") HTML references from public/, unhashed',
  );

  const imageMetaPaths = [
    ...html.matchAll(/<meta property="og:image" content="https:\/\/drlizlondon\.com(\/[^"]+)"/g),
    ...html.matchAll(/<meta name="twitter:image" content="https:\/\/drlizlondon\.com(\/[^"]+)"/g),
  ].map((match) => match[1]);
  assert.ok(imageMetaPaths.length >= 2, 'expected at least one og:image and one twitter:image meta tag');

  for (const metaPath of imageMetaPaths) {
    const publicFilePath = fileURLToPath(new URL(`../public${metaPath}`, import.meta.url));
    await assert.doesNotReject(
      access(publicFilePath),
      `${metaPath} is referenced by an og:image/twitter:image meta tag but has no file under public${metaPath}`,
    );
  }
});

test('LP-18: carousel phone captures and plain Built & shipped label', () => {
  assert.match(js, /lp18-phone/);
  for (const stem of ['bumpnotes', 'big-picture-planner', 'mybishbash']) {
    assert.ok(js.includes(`./assets/projects/${stem}.png`), `main.js uses assets/projects/${stem}.png`);
  }
  const block = css.slice(css.indexOf('/* LP-18 small polish */'));
  assert.ok(block.length > 0, 'LP-18 CSS block present');
  const outsideMedia = block.replace(/@media[^{]*\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, '');
  assert.match(outsideMedia, /\.services-list span:first-child\{border:0/);
});
