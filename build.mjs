import { realpathSync } from 'node:fs';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const site = join(realpathSync(root), 'site');
const { groups, articles } = JSON.parse(await readFile(join(root, 'guides.json'), 'utf8'));
const reference = JSON.parse(await readFile(join(root, 'reference.json'), 'utf8'));
const title = 'Dungeon Ranker Wiki';
const wikiUrl = 'https://shadedkinstudios.github.io/wiki/';
const gameUrl = new URL('../dungeon-ranker/', wikiUrl).href;
const privacyUrl = new URL('../privacy/', wikiUrl).href;
const version = '1.0.8 (238)';
const playUrl = 'https://play.google.com/store/apps/details?id=com.shadedkinstudios.dungeonranker';
const statusIcons = ['shield', 'stun', 'poison', 'bleed', 'burn'];
const assets = [
  'mark.png', 'everdeep.png', 'lastlight.png', 'archives-banner.webp', 'site.css', 'search.js',
  ...statusIcons.map(icon => `statuses/${icon}.svg`),
  ...reference.classes.map(({ id }) => `portraits/${id}.webp`),
  ...new Set(articles.flatMap(article => article.sections.flatMap(section => section.image ? [section.image.file] : [])))
];
const escape = (value) => value.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);
const href = (slug) => `${slug}.html`;
const canonical = slug => slug ? wikiUrl + href(slug) : wikiUrl;
const headingId = (heading) => heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const statusIcon = icon => `<img class="status-icon" src="assets/statuses/${icon}.svg" width="24" height="24" alt="">`;
const inline = (value, icons = []) => escape(value).replace(/\*\*([^*]+)\*\*/g, (_, label) => {
  const icon = headingId(label);
  const strong = `<strong>${label}</strong>`;
  return icons.includes(icon) ? `<span class="status-term">${statusIcon(icon)}${strong}</span>` : strong;
});
const sectionId = (section) => headingId(section.key ?? section.title);
const nameOrder = (first, second) => first.title.localeCompare(second.title, 'en');

const classPages = reference.classes.map(ranker => ({
  slug: `class-${ranker.id}`,
  title: ranker.title,
  category: 'Class reference',
  portrait: `portraits/${ranker.id}.webp`,
  summary: ranker.role,
  keywords: `${ranker.title} ${ranker.resource} class ranker`,
  related: ['classes', 'rankers', 'combat', 'effects'],
  sections: [
    { title: 'Class mechanics', paragraphs: [ranker.plan, ranker.passive, 'Base stats are shown before equipment and Legacy bonuses. The resource values show the starting amount and the cap.'], facts: ranker.facts },
    { title: 'Starting abilities', links: ranker.starters.map(key => ({
      title: ranker.abilities.find(ability => ability.key === key).title,
      slug: `class-${ranker.id}`,
      section: key
    })) },
    ...(ranker.discovery.title ? [{ title: 'Discovery Challenge', paragraphs: [`**${ranker.discovery.title}**`, ranker.discovery.rule], facts: [['Goal', ranker.discovery.target]] }] : []),
    ...ranker.abilities.map(ability => ({ ...ability, kind: 'ability' }))
  ],
  classPage: true
})).sort(nameOrder);

const collectionPages = reference.collections.map(collection => ({
  ...collection,
  category: 'Mechanics reference',
  sections: collection.sections.map(section => ({
    ...section,
    headingIcon: collection.slug === 'effect-catalog' && statusIcons.includes(section.key) ? section.key : undefined
  })).sort(nameOrder),
  related: ['mechanics', ...collection.related],
  catalog: true
}));

articles.push({
  slug: 'classes', title: 'All Rankers', category: 'Class reference',
  summary: 'Browse every class and look up its stats, resource rules, starting abilities, and full ability kit.',
  keywords: 'all class classes ranker roster hero abilities',
  sections: [{ title: 'Classes', links: classPages.map(ranker => ({
    slug: ranker.slug, title: ranker.title, subtitle: ranker.summary
  })), cardLinks: true }],
  related: ['rankers', 'common-actions', 'mechanics']
}, {
  slug: 'mechanics', title: 'Mechanics reference', category: 'Reference',
  summary: 'Look up the rules and effects shown in class details, combat tooltips, equipment, and the Archives.',
  keywords: 'reference help archives collection encyclopedia',
  sections: [{ title: 'Combat and character rules', links: ['classes', 'stats', 'effects', 'common-actions'].map(slug => ({ slug })) },
    { title: 'Collection and expedition reference', paragraphs: ['These catalogs include names and effects you may first encounter during play.'], links: collectionPages
      .filter(collection => collection.slug !== 'common-actions')
      .map(collection => ({ slug: collection.slug })), cardLinks: true }],
  related: ['lastlight', 'progression', 'glossary']
}, ...classPages, ...collectionPages);

groups.push({ title: 'Reference', guides: ['classes', 'mechanics'] });
articles.find(article => article.slug === 'rankers').sections.unshift({
  title: 'Class directory', paragraphs: ['Look up base stats, resource rules, and ability effects for any of the 24 Rankers.'],
  links: [{ slug: 'classes' }]
});
const referenceLinks = {
  combat: ['common-actions', 'effect-catalog', 'elite-traits'],
  effects: ['effect-catalog'],
  expeditions: ['augments', 'supplies', 'relics', 'elite-traits'],
  equipment: ['named-gear', 'relics'],
  lastlight: ['mechanics', 'supplies', 'bestiary'],
  progression: ['contracts']
};
for (const [slug, destinations] of Object.entries(referenceLinks)) {
  articles.find(article => article.slug === slug).sections.push({
    title: 'Look up the details', links: destinations.map(destination => ({ slug: destination }))
  });
}
const bySlug = new Map(articles.map(article => [article.slug, article]));

function guideList(active = '') {
  return groups.map(group => `<div class="nav-group"><p>${escape(group.title)}</p><ul>${group.guides.map(slug => {
    const article = bySlug.get(slug);
    return `<li><a href="${href(slug)}"${slug === active ? ' aria-current="page"' : ''}>${escape(article.title)}</a></li>`;
  }).join('')}</ul></div>`).join('');
}

function page({ slug, name, description, body, pageClass = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${canonical(slug)}">
  <meta name="robots" content="index,follow">${slug ? '' : '\n  <meta name="google-site-verification" content="npL_vK-C_pBitFqpPfdvlv183YChDnToc9-_rFUj1bQ" />'}
  <meta name="theme-color" content="#101416">
  <title>${name ? `${escape(name)} | ${title}` : `${title} | Classes, combat and player guides`}</title>
  <link rel="icon" href="assets/mark.png">
  <link rel="stylesheet" href="assets/site.css">
  <script src="assets/search-index.js" defer></script>
  <script src="assets/search.js" defer></script>
</head>
<body class="${pageClass}">
  <a class="skip" href="#main">Skip to content</a>
  <header class="masthead"><div class="shell masthead-inner">
    <a href="index.html" class="brand"><img src="assets/mark.png" width="38" height="38" alt=""><span>Dungeon Ranker <small>Wiki</small></span></a>
    <nav aria-label="Primary navigation"><a href="index.html#guides">Guides</a><a href="classes.html">Classes</a><a href="mechanics.html">Reference</a></nav>
    <div class="search" hidden>
      <label class="sr-only" for="wiki-search">Search guides</label>
      <input id="wiki-search" type="search" name="q" placeholder="Search the wiki…" autocomplete="off" aria-controls="search-panel" aria-describedby="search-help" aria-keyshortcuts="/">
      <kbd aria-hidden="true">/</kbd><span id="search-help" class="sr-only">Type to search, then Tab through results. Escape closes results.</span>
      <div id="search-panel" class="search-panel" hidden><p id="search-status" role="status"></p><ul id="search-results"></ul></div>
    </div>
  </div></header>
  ${body}
  <footer class="shell footer">
    <a href="index.html">Dungeon Ranker Wiki</a><span>Version ${version}</span>
    <a href="${gameUrl}">Game details &amp; trailer</a>
    <a href="${playUrl}">Dungeon Ranker on Google Play</a>
  </footer>
</body>
</html>`;
}

const featured = ['getting-started', 'classes', 'combat', 'mechanics', 'expeditions', 'equipment'];
const home = page({
  description: 'Choose your first Ranker, compare all 24 classes and their abilities, and learn how to read enemy intent, equip gear and explore the Everdeep in Dungeon Ranker.',
  pageClass: 'home',
  body: `<main id="main" tabindex="-1">
    <section class="hero" aria-labelledby="welcome">
      <div class="hero-art" aria-hidden="true"></div>
      <div class="shell hero-inner"><div class="hero-copy">
        <p class="eyebrow">Shadedkin Studios · Player wiki</p>
        <h1 id="welcome">Dungeon<br>Ranker</h1>
        <p>Learn to read a fight, build your Ranker, and prepare for the Everdeep. Discover what waits below on your own terms.</p>
        <div class="hero-actions"><a class="button primary" href="getting-started.html">Start here</a><a class="button secondary" href="#guides">Browse guides</a></div>
      </div></div>
    </section>
    <div class="shell home-content">
      <section aria-labelledby="featured"><div class="heading-rule"><h2 id="featured">Player guides</h2><span></span></div>
        <div class="cards">${featured.map(slug => {
          const guide = bySlug.get(slug);
          return `<a class="card" href="${href(slug)}"><span class="card-type">${escape(guide.category)}</span><h3>${escape(guide.title)}</h3><p>${escape(guide.summary)}</p></a>`;
        }).join('')}</div>
      </section>
      <section id="guides" aria-labelledby="directory"><div class="heading-rule"><h2 id="directory">All guides</h2><span></span></div><nav class="directory" aria-label="All guides">${guideList()}</nav></section>
    </div>
  </main>`
});

function sectionHtml(section) {
  const content = section.paragraphs?.map(paragraph => `<p>${inline(paragraph, section.statusIcons)}</p>`).join('') ?? '';
  const items = section.items?.map(item => `<li>${inline(item, section.statusIcons)}</li>`).join('');
  const facts = section.facts?.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('');
  const links = section.links?.map(link => {
    const destination = bySlug.get(link.slug);
    const url = href(link.slug) + (link.section ? `#${headingId(link.section)}` : '');
    const subtitle = link.subtitle ?? (section.cardLinks ? destination.summary : '');
    const thumb = section.cardLinks && destination.portrait ? `<img class="class-thumbnail" src="assets/${escape(destination.portrait)}" width="64" height="64" alt="" loading="lazy" decoding="async">` : '';
    return `<li><a href="${url}">${thumb}<span class="link-copy">${escape(link.title ?? destination.title)}${subtitle ? `<span class="link-subtitle">${escape(subtitle)}</span>` : ''}</span></a></li>`;
  }).join('');
  const heading = section.headingIcon ? `<span class="status-term">${statusIcon(section.headingIcon)}${escape(section.title)}</span>` : escape(section.title);
  const support = section.support ? `<p><a href="mailto:shadedkinstudios@gmail.com">Email Shadedkin Studios</a> · <a href="${privacyUrl}">Privacy policy</a> · <a href="${privacyUrl}#delete-data">Request data deletion</a></p>` : '';
  const body = `<h2>${heading}</h2>${facts ? `<dl class="reference-facts">${facts}</dl>` : ''}${content}${items ? `<ul>${items}</ul>` : ''}${support}
    ${links ? `<ul class="reference-links${section.cardLinks ? ' link-grid' : ''}">${links}</ul>` : ''}`;
  if (!section.image) return `<section id="${sectionId(section)}"${section.kind ? ` class="reference-record ${section.kind}"` : ''}>${body}</section>`;
  const { file, alt, caption, width = 720, height = 1280 } = section.image;
  return `<section class="illustrated" id="${sectionId(section)}"><div>${body}</div>
    <figure class="game-capture"><a href="assets/${escape(file)}" aria-label="Open full screenshot: ${escape(section.title)}"><img src="assets/${escape(file)}" width="${width}" height="${height}" alt="${escape(alt)}" loading="lazy" decoding="async"></a><figcaption>${escape(caption)}</figcaption></figure>
  </section>`;
}

function articlePage(article) {
  const related = article.related.map(slug => `<a class="related-link" href="${href(slug)}">${escape(bySlug.get(slug).title)}</a>`).join('');
  const parent = article.classPage ? ['classes', 'All Rankers'] : article.catalog ? ['mechanics', 'Mechanics reference'] : ['index', 'Wiki home'];
  const filter = article.catalog ? `<div class="page-filter" hidden><label for="page-filter">Filter ${escape(article.title.toLowerCase())}</label><input type="search" id="page-filter" aria-controls="reference-records"><p role="status"></p></div>` : '';
  const description = article.classPage ? `Explore the ${article.title} class in Dungeon Ranker. Check base stats, ${article.title} mechanics, starting skills and all 20 abilities.` : article.summary;
  return page({ slug: article.slug, name: article.title, description, body: `<main class="shell reading-layout" id="main" tabindex="-1">
    <nav class="side-nav" aria-label="Guide directory">${guideList(article.slug)}</nav>
    <details class="mobile-nav"><summary>All guides</summary><nav aria-label="Guide directory">${guideList(article.slug)}</nav></details>
    <article class="entry">
      <a class="crumb" href="${href(parent[0])}">${parent[1]}</a>
      <header class="entry-head${article.portrait ? ' class-heading' : ''}"><div><p class="eyebrow">${escape(article.category)}</p><h1>${escape(article.title)}</h1><p class="lede">${escape(article.summary)}</p></div>${article.portrait ? `<img class="class-portrait" src="assets/${escape(article.portrait)}" alt="${escape(article.title)} in the standard Ranker appearance" width="512" height="512" decoding="async">` : ''}</header>
      ${article.slug === 'mechanics' ? '<div class="archives-banner"><img src="assets/archives-banner.webp" alt="Candlelit bookcases and display cabinets in the Lastlight Archives." width="768" height="1152" decoding="async"></div>' : ''}
      ${article.catalog ? filter : `<nav class="contents" aria-label="On this page"><p>On this page</p><ul>${article.sections.map(section => `<li><a href="#${sectionId(section)}">${escape(section.title)}</a></li>`).join('')}</ul></nav>`}
      <div id="reference-records"${article.discoveryCatalog ? ' data-nosnippet' : ''}>${article.sections.map(sectionHtml).join('\n')}</div>
      ${article.slug === 'lastlight' ? '<figure><img src="assets/lastlight.png" alt="A lantern-lit Lastlight square beneath a stone gate, with market stalls along the road." width="1024" height="1536" loading="lazy"><figcaption>Lastlight, as depicted in Dungeon Ranker’s town art.</figcaption></figure>' : ''}
      <aside class="related" aria-label="Related guides"><h2>Related guides</h2>${related}</aside>
    </article>
  </main>` });
}

const listed = groups.flatMap(group => group.guides);
if (new Set(listed).size !== listed.length || listed.some(slug => !bySlug.has(slug)) || bySlug.size !== articles.length ||
    reference.classes.length !== 24 || reference.classes.some(ranker => ranker.abilities.length !== 20)) {
  throw new Error('Invalid guide directory or incomplete class reference.');
}
for (const article of articles) {
  const ids = article.sections.map(sectionId);
  if (!/^[a-z0-9-]+$/.test(article.slug) || article.slug === 'index' ||
      !ids.length || ids.includes('') || new Set(ids).size !== ids.length ||
      article.related.some(slug => !bySlug.has(slug) || slug === article.slug) ||
      article.sections.some(section => section.image && (!/^captures\/[a-z0-9-]+\.webp$/.test(section.image.file) || !section.image.alt || !section.image.caption ||
        [section.image.width ?? 720, section.image.height ?? 1280].some(size => !Number.isInteger(size) || size <= 0))) ||
      article.sections.some(section => section.statusIcons?.some(icon => !statusIcons.includes(icon))) ||
      article.sections.some(section => section.links?.some(link => !bySlug.has(link.slug) ||
        (link.section && !bySlug.get(link.slug).sections.some(destination => sectionId(destination) === headingId(link.section)))))) {
    throw new Error(`Invalid route, heading or related guide in ${article.slug}.`);
  }
}

const searchIndex = articles.flatMap(article => [
  { title: article.title, summary: article.summary, url: href(article.slug), body: article.keywords },
  ...article.sections.map(section => ({
    title: section.title, summary: article.title, url: `${href(article.slug)}#${sectionId(section)}`,
    ...(article.discoveryCatalog ? { exactName: true } : {
      body: [...(section.paragraphs ?? []), ...(section.items ?? []), ...(section.facts ?? []).flat()].join(' ')
    })
  }))
]);

// Advertise only canonical pages. Section links stay in the local search index.
const urls = [wikiUrl, ...articles.map(article => canonical(article.slug))];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url><loc>${escape(url)}</loc></url>`).join('\n')}
</urlset>
`;

// Rebuild the generated directory so removed pages and assets cannot linger.
try {
  if (realpathSync(site) !== site) throw new Error('The generated site directory must not be a link.');
  await rm(site, { recursive: true });
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
await Promise.all(['captures', 'portraits', 'statuses'].map(directory => mkdir(join(site, 'assets', directory), { recursive: true })));
await Promise.all([
  writeFile(join(site, 'index.html'), home),
  writeFile(join(site, 'sitemap.xml'), sitemap),
  writeFile(join(site, '.nojekyll'), ''),
  writeFile(join(site, 'assets', 'search-index.js'), `window.wikiSearchIndex = ${JSON.stringify(searchIndex)};\n`),
  ...articles.map(article => writeFile(join(site, href(article.slug)), articlePage(article))),
  ...assets.map(file => copyFile(join(root, 'assets', file), join(site, 'assets', file)))
]);
console.log(`Built ${urls.length} pages, including ${classPages.length} classes, and ${searchIndex.length} search entries in ${site}`);
