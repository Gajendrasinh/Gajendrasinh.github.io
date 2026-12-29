// Writes README.md and its images so the repository front page mirrors the website.
// Nothing here contains copy: words come from content/*.json, colours from src/styles/tokens.css.
//
//   node scripts/readme.mjs           write README.md and docs/readme/*.svg
//   node scripts/readme.mjs --check   exit 1 if the committed files are out of date
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from './lib/content.mjs';
import { esc, fill, pad2 } from '../src/templates/helpers.mjs';
import { buildTokens } from '../src/templates/page.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = 'docs/readme';
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,'Helvetica Neue',Arial,sans-serif";

/* ---------------------------------------------------------------- helpers */

/** Colour tokens of one theme, read from the stylesheet the site itself uses. */
export function readPalette(css, theme) {
  const start = theme === 'dark' ? css.indexOf(':root[data-theme="dark"]{') : css.indexOf(':root{');
  if (start < 0) throw new Error(`tokens.css has no ${theme} block`);
  const block = css.slice(start, css.indexOf('}', start));
  const light = theme === 'dark' ? readPalette(css, 'light') : {};
  const found = Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{3,8})\b/g)].map((m) => [m[1], m[2]]));
  return { ...light, ...found };
}

/** Rough text width in px. System fonts differ a little, so layouts leave room around it. */
const width = (text, size, weight = 400) => text.length * size * (weight >= 600 ? 0.57 : 0.52);

/** Break text into lines of at most `max` characters. */
function wrap(text, max) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && (line + ' ' + word).length > max) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

/** Content string -> plain text (inline syntax removed). */
const plain = (text, tokens) => fill(text, tokens).replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/__([^_]+)__/g, '$1').replace(/\*([^*]+)\*/g, '$1');

/** Content string -> HTML that GitHub keeps: links, bold for gradient text, backticks as code. */
function html(text, tokens) {
  let out = esc(fill(text, tokens));
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  out = out.replace(/__([^_]+)__/g, '<b>$1</b>');
  out = out.replace(/\*([^*]+)\*/g, '$1');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const svgOpen = (w, h, label) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}" font-family="${FONT}">`;

/** An image with a night version, switched by GitHub's own theme. */
const themed = (name, alt, attrs = 'width="100%"') => `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="${ASSETS}/${name}-dark.svg">
  <img src="${ASSETS}/${name}-light.svg" alt="${esc(alt)}" ${attrs}>
</picture>`;

/* ----------------------------------------------------------------- images */

function heroSvg({ hero, profile, site }, tokens, c, theme, avatar) {
  const W = 1200;
  const H = 640;
  const dark = theme === 'dark';
  const [titleA, titleB] = (() => {
    const text = fill(hero.title, tokens);
    const at = text.indexOf('*', text.indexOf('*') + 1) + 1; // break after the muted "&", as the site does
    return [text.slice(0, at).trim(), text.slice(at).trim()];
  })();
  const titleSpan = (part) => esc(part).replace(/\*([^*]+)\*/g, `<tspan fill="${c.tone}">$1</tspan>`);
  const [whoName, whoRest] = (() => {
    const text = fill(hero.who, tokens);
    const m = text.match(/^__([^_]+)__(.*)$/);
    return m ? [m[1], m[2]] : ['', text];
  })();
  const pillW = Math.round(width(profile.availability, 17, 500) + 52);
  const host = new URL(site.url).host;
  const urlW = Math.round(width(host, 19, 500) + 56);
  const tagline = wrap(hero.tagline, 42);
  const avatarH = 552;
  const avatarW = Math.round((avatarH * hero.video.width) / hero.video.height);
  return `${svgOpen(W, H, plain(`${hero.who}. ${hero.title} ${hero.tagline}`, tokens))}
  <defs>
    <linearGradient id="g" gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="1160" y2="0"><stop offset="0" stop-color="${c.g1}"/><stop offset=".38" stop-color="${c.g2}"/><stop offset=".7" stop-color="${c.g3}"/><stop offset="1" stop-color="${c.g4}"/></linearGradient>
    <linearGradient id="n" gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="${40 + Math.round(width(whoName, 21, 600))}" y2="0"><stop offset="0" stop-color="${c.b1}"/><stop offset=".38" stop-color="${c.b2}"/><stop offset=".7" stop-color="${c.b3}"/><stop offset="1" stop-color="${c.b4}"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".56" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="shade"><stop offset="0" stop-color="#000" stop-opacity="${dark ? 0.6 : 0.2}"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  </defs>
  <text x="600" y="172" text-anchor="middle" font-size="110" font-weight="600" fill="url(#g)" textLength="1120" lengthAdjust="spacingAndGlyphs">${esc(hero.roles[0])}</text>
  ${dark ? '<ellipse cx="600" cy="360" rx="250" ry="290" fill="url(#glow)"/>' : ''}
  <ellipse cx="600" cy="${64 + avatarH - 22}" rx="150" ry="16" fill="url(#shade)"/>
  <image href="${avatar}" x="${600 - avatarW / 2}" y="64" width="${avatarW}" height="${avatarH}"/>
  <rect x="40" y="278" width="${pillW}" height="34" rx="17" fill="${c.f6}"/>
  <circle cx="58" cy="295" r="4.5" fill="${c.ok}"/>
  <text x="72" y="301" font-size="17" font-weight="500" fill="${c['f-fg']}">${esc(profile.availability)}</text>
  <text x="40" y="358" font-size="21" font-weight="600"><tspan fill="url(#n)">${esc(whoName)}</tspan><tspan fill="${c['ink-soft']}">${esc(whoRest)}</tspan></text>
  <text font-size="58" font-weight="600" letter-spacing="-1.8" fill="${c.ink}"><tspan x="40" y="420">${titleSpan(titleA)}</tspan><tspan x="40" y="484">${titleSpan(titleB)}</tspan></text>
  <text font-size="19" fill="${c['ink-soft']}">${tagline.map((line, i) => `<tspan x="40" y="${526 + i * 26}">${esc(line)}</tspan>`).join('')}</text>
  <rect x="${W - 40 - urlW}" y="556" width="${urlW}" height="46" rx="23" fill="${c.accent}"/>
  <text x="${W - 40 - urlW / 2}" y="586" text-anchor="middle" font-size="19" font-weight="500" fill="${c['on-accent'] ?? '#FFFFFF'}">${esc(host)}</text>
</svg>
`;
}

function skillsSvg({ skills }, c, label) {
  const COLS = 7;
  const TILE_W = 162;
  const TILE_H = 116;
  const GAP = 11;
  const TOP = 62;
  const rows = Math.ceil(skills.items.length / COLS);
  const W = COLS * TILE_W + (COLS - 1) * GAP;
  const H = TOP + rows * TILE_H + (rows - 1) * GAP;
  const family = new Map(skills.families.map((f, i) => [f.id, i + 1]));
  let x = 0;
  const chips = skills.families.map((f, i) => {
    const w = Math.round(width(f.name, 15) + 46);
    const chip = `<g transform="translate(${x},0)"><rect width="${w}" height="36" rx="18" fill="${c.surface}"/><circle cx="19" cy="18" r="4.5" fill="${c[`c${i + 1}`]}"/><text x="32" y="23" font-size="15" fill="${c.ink}">${esc(f.name)}</text></g>`;
    x += w + 8;
    return chip;
  });
  const tiles = skills.items.map((item, i) => {
    const tx = (i % COLS) * (TILE_W + GAP);
    const ty = TOP + Math.floor(i / COLS) * (TILE_H + GAP);
    return `<g transform="translate(${tx},${ty})" fill="${c['f-fg']}"><rect width="${TILE_W}" height="${TILE_H}" rx="18" fill="${c[`f${family.get(item.family)}`]}"/><text x="14" y="25" font-size="12" opacity=".78">${pad2(i + 1)}</text><text x="14" y="74" font-size="34" font-weight="600" letter-spacing="-1">${esc(item.symbol)}</text><text x="14" y="99" font-size="13" opacity=".85">${esc(item.name)}</text></g>`;
  });
  return `${svgOpen(W, H, label)}
  ${chips.join('\n  ')}
  ${tiles.join('\n  ')}
</svg>
`;
}

function resultsSvg({ results }, c, label) {
  const COLS = 3;
  const TILE_W = 388;
  const TILE_H = 250;
  const GAP = 18;
  const rows = Math.ceil(results.items.length / COLS);
  const W = COLS * TILE_W + (COLS - 1) * GAP;
  const H = rows * TILE_H + (rows - 1) * GAP;
  const tiles = results.items.map((item, i) => {
    const tx = (i % COLS) * (TILE_W + GAP);
    const ty = Math.floor(i / COLS) * (TILE_H + GAP);
    const text = wrap(item.text, 46);
    return `<g transform="translate(${tx},${ty})"><rect width="${TILE_W}" height="${TILE_H}" rx="28" fill="${c.surface}"/><text x="30" y="46" font-size="${item.context.length > 46 ? 11.5 : 14}" fill="${c['ink-soft']}">${esc(item.context)}</text><text x="30" y="126" font-size="72" font-weight="600" letter-spacing="-3" fill="${c.ink}">${esc(item.prefix)}${item.value.toLocaleString('en')}<tspan font-size="30" dy="-30" dx="3" letter-spacing="0" fill="${c.tone}">${esc(item.suffix)}</tspan></text><text x="30" y="168" font-size="20" font-weight="600" fill="${c.ink}">${esc(item.title)}</text><text font-size="15" fill="${c['ink-soft']}">${text.map((line, n) => `<tspan x="30" y="${196 + n * 22}">${esc(line)}</tspan>`).join('')}</text></g>`;
  });
  return `${svgOpen(W, H, label)}
  ${tiles.join('\n  ')}
</svg>
`;
}

/** A pill button. One look for both themes: the site's blue, white label. */
function buttonSvg(label, c) {
  const w = Math.round(width(label, 15, 500) + 44);
  return `${svgOpen(w, 40, label)}<rect width="${w}" height="40" rx="20" fill="${c.accent}"/><text x="${w / 2}" y="25.5" text-anchor="middle" font-size="15" font-weight="500" fill="#FFFFFF">${esc(label)}</text></svg>
`;
}

/* ----------------------------------------------------------------- README */

/**
 * Returns every file the README needs, keyed by path relative to the repository root.
 * `tokensCss` is the text of src/styles/tokens.css; `avatar` is the hero still as a data URI.
 */
export function renderReadme(content, { tokensCss, avatar }) {
  const { site, profile, hero, about, projects, results, experience, skills, certifications, services, contact, readme } = content;
  const base = site.url.replace(/\/?$/, '/');
  const host = new URL(base).host;
  const tokens = { ...buildTokens(profile), site: base, host };
  const palette = { light: readPalette(tokensCss, 'light'), dark: readPalette(tokensCss, 'dark') };
  const files = {};
  const buttons = new Map();
  const button = (label, href) => {
    const name = `btn-${slug(label)}`;
    buttons.set(name, label);
    return `<a href="${esc(href)}"><img src="${ASSETS}/${name}.svg" alt="${esc(label)}" height="40"></a>`;
  };
  const urls = {
    resume: base + profile.resume.file,
    whatsapp: `https://wa.me/${profile.phone.whatsapp}`,
    email: `mailto:${profile.email}`,
    ...Object.fromEntries(Object.entries(profile.links).map(([key, link]) => [key, link.url])),
  };
  /** Where a button from content leads when it is shown in the README. */
  const target = (item) => {
    if (item.kind === 'section') return `#${item.section}`;
    if (item.kind === 'link') return urls[item.link];
    if (item.kind === 'whatsapp') return item.message ? `${urls.whatsapp}?text=${encodeURIComponent(item.message)}` : urls.whatsapp;
    return urls[item.kind];
  };
  const actions = (items) => `<p>${items.map((item) => button(item.label, target(item))).join('&nbsp;')}</p>`;
  /** Section heading the way the site sets it: a small label above a large line. */
  const head = (id, section) => `<a id="${id}"></a>\n<sub>${esc(section.eyebrow)}</sub>\n\n## ${plain(section.heading, tokens)}${section.intro ? `\n\n<p>${html(section.intro, tokens)}</p>` : ''}`;

  const alt = {
    banner: fill(readme.bannerAlt, { ...tokens, title: plain(hero.title, tokens) }),
    skills: fill(readme.skillsAlt, { count: skills.items.length, families: skills.families.length, list: skills.items.map((item) => item.name).join(', ') }),
    results: fill(readme.resultsAlt, { list: results.items.map((item) => `${item.prefix}${item.value.toLocaleString('en')}${item.suffix} ${item.title.toLowerCase()} (${item.context})`).join('; ') }),
  };
  for (const theme of ['light', 'dark']) {
    files[`${ASSETS}/hero-${theme}.svg`] = heroSvg(content, tokens, palette[theme], theme, avatar);
    files[`${ASSETS}/skills-${theme}.svg`] = skillsSvg(content, palette[theme], alt.skills);
    files[`${ASSETS}/results-${theme}.svg`] = resultsSvg(content, palette[theme], alt.results);
  }

  const sections = {
    about: () => `${head('about', about)}

<img src="public/${esc(profile.photo.file)}" alt="${esc(profile.photo.alt)}" width="150" align="right">

<p>${html(about.lead, tokens)}</p>
<p>${html(about.body, tokens)}</p>

<table>
<tr><th align="left">${esc(about.roles.label)}</th><th align="left">${esc(about.facts.label)}</th></tr>
<tr><td valign="top" width="55%">
${about.roles.items.map((item) => `<p><b>${esc(item.title)}</b><br>${html(item.text, tokens)}</p>`).join('\n')}
</td><td valign="top">
<table>
${about.facts.items.map((item) => `<tr><td>${esc(item.label)}</td><td><b>${esc(item.value)}</b></td></tr>`).join('\n')}
</table>
</td></tr>
</table>

> **${esc(about.quote)}**

${actions(about.actions)}`,

    work: () => `${head('work', projects)}

${projects.items.map((item) => `<details${item.open ? ' open' : ''}>
<summary><b>${esc(item.title)}</b>&nbsp; <sub>${esc(item.label)}</sub></summary>
<br>
<table>
<tr><td valign="top" width="64%">
<p><b>${esc(projects.labels.need)}</b> ${html(item.need, tokens)}</p>
<p><b>${esc(projects.labels.built)}</b> ${html(item.built, tokens)}</p>
<ul>
${item.highlights.map((h) => `<li>${esc(h)}</li>`).join('\n')}
</ul>
<p>${item.tech.map((t) => `<code>${esc(t)}</code>`).join(' ')}</p>${item.link ? `\n<p><a href="${esc(item.link.url)}">${esc(item.link.label)} ›</a></p>` : ''}
</td><td valign="top">
<p><sub>${esc(item.metricsLabel)}</sub></p>
${item.metrics.map((m) => `<p><b>${esc(m.value)}</b><br><sub>${esc(m.label)}</sub></p>`).join('\n')}
</td></tr>
</table>
</details>`).join('\n\n')}

<p><sub>${html(projects.note, tokens)}</sub></p>`,

    results: () => `${head('results', results)}

${themed('results', alt.results)}`,

    experience: () => `${head('experience', experience)}

<table>
${experience.items.map((item) => `<tr><td valign="top" align="center" width="130">
<h3>${esc(item.year)}</h3>
<sub>${esc(item.sector)}</sub>
</td><td valign="top">
<b>${esc(item.title)}</b><br>
${esc(item.organisation)} · ${esc(item.detail)}<br>
<sub>${esc(item.period)}</sub>
<p>${html(item.text, tokens)}</p>
<p>${item.tags.map((tag) => (tag.highlight ? `<code><b>${esc(tag.label)}</b></code>` : `<code>${esc(tag.label)}</code>`)).join(' ')}</p>
</td></tr>`).join('\n')}
</table>`,

    skills: () => `${head('skills', { ...skills, intro: null })}

${themed('skills', alt.skills)}

<details>
<summary>${esc(plain(skills.heading, tokens).replace(/[.:]+$/, ""))}: ${skills.families.map((f) => esc(f.name)).join(' · ')}</summary>
<br>
<table>
${skills.families.map((f) => `<tr><td valign="top"><b>${esc(f.name)}</b></td><td>${skills.items.filter((item) => item.family === f.id).map((item) => esc(item.name)).join(' · ')}</td></tr>`).join('\n')}
</table>
</details>`,

    certifications: () => `${head('certifications', certifications)}

<table>
${certifications.items.map((item) => `<tr><td><sub>${esc(item.issuer)}</sub></td><td><b>${esc(item.title)}</b><br><sub>${esc(item.meta)}</sub></td><td>${item.url ? `<a href="${esc(item.url)}" title="${esc(fill(certifications.verify.description, { title: item.title }))}">${esc(certifications.verify.label)} ›</a>` : ''}</td></tr>`).join('\n')}
</table>`,

    services: () => {
      const cell = (item) => `<td valign="top" width="50%">
<b>${esc(item.title)}</b>
<p>${html(item.text, tokens)}</p>
<ul>
${item.points.map((point) => `<li>${esc(point)}</li>`).join('\n')}
</ul>
</td>`;
      const rows = [];
      for (let i = 0; i < services.items.length; i += 2) rows.push(`<tr>${services.items.slice(i, i + 2).map(cell).join('')}</tr>`);
      return `${head('services', services)}

<table>
${rows.join('\n')}
</table>

${actions(services.actions.map((item) => (item.kind === 'section' && item.section === 'contact' ? { ...item, kind: 'email' } : item)))}`;
    },

    contact: () => {
      const row = (item) => {
        if (item.kind === 'email') return [item.label, `<a href="${urls.email}">${esc(profile.email)}</a>`, button(item.send, `${urls.email}?subject=${encodeURIComponent(fill(item.subject, tokens))}`)];
        if (item.kind === 'whatsapp') return [item.label, esc(profile.phone.display), button(item.action, urls.whatsapp)];
        if (item.kind === 'link') return [item.label, `<a href="${esc(urls[item.link])}">${esc(profile.links[item.link].display)}</a>`, button(item.action, urls[item.link])];
        return [item.label, esc(profile.resume.downloadName), button(item.action, urls.resume)];
      };
      const heading = contact.heading.map((part) => part.text).join(' ');
      return `<a id="contact"></a>
<sub>${esc(contact.eyebrow)}</sub>

## ${heading}

<p><b>🟢 ${esc(profile.availability)}</b></p>
<p>${html(contact.intro, tokens)}</p>

<table>
${contact.rows.map(row).map(([label, value, action]) => `<tr><td><sub>${esc(label)}</sub></td><td>${value}</td><td align="right">${action}</td></tr>`).join('\n')}
</table>`;
    },
  };

  const repo = readme.repository;
  const body = `<!-- Generated by scripts/readme.mjs from content/*.json. Edit the content, then run: npm run readme -->

<p align="center">
  <a href="${base}">${themed('hero', alt.banner).replace(/\n/g, '\n  ')}</a>
</p>

<p align="center">
  ${button(readme.liveSite, base)}&nbsp;
  ${hero.actions.filter((item) => item.kind !== 'section').map((item) => button(item.label, target(item))).join('&nbsp;\n  ')}&nbsp;
  ${Object.keys(profile.links).map((key) => button(about.actions.find((item) => item.link === key)?.label ?? key, urls[key])).join('&nbsp;\n  ')}
</p>

<p align="center">
  ${site.navigation.items.map((item) => `<a href="#${item.section}">${esc(item.label)}</a>`).join(' &nbsp;·&nbsp; ')}
</p>

<p align="center">
  <sub>${esc(hero.clients.label)}</sub><br>
  <b>${hero.clients.names.map(esc).join(' &nbsp;·&nbsp; ')}</b>
</p>

---

${site.sections.map((id) => sections[id]()).join('\n\n---\n\n')}

---

<sub>${esc(repo.eyebrow)}</sub>

## ${plain(repo.heading, tokens)}

<p>${html(repo.text, tokens)}</p>
<ul>
${repo.points.map((point) => `<li>${esc(point)}</li>`).join('\n')}
</ul>
<p><b>${esc(repo.commandsLabel)}</b></p>
<table>
${repo.commands.map((command) => `<tr><td><code>${esc(command.run)}</code></td><td>${esc(command.note)}</td></tr>`).join('\n')}
</table>
<p>${esc(repo.guide.text)} <a href="${esc(repo.guide.file)}">${esc(repo.guide.label)} ›</a></p>

---

<p align="center"><sub>${html(site.footer.left, tokens)} &nbsp;·&nbsp; ${html(site.footer.right, tokens)}</sub></p>
`;

  for (const [name, label] of buttons) files[`${ASSETS}/${name}.svg`] = buttonSvg(label, palette.light);
  files['README.md'] = body;
  return files;
}

/** Reads what the README needs from disk and returns the rendered files. */
export async function buildReadme(root = ROOT) {
  const content = await loadContent(path.join(root, 'content'));
  const tokensCss = await readFile(path.join(root, 'src/styles/tokens.css'), 'utf8');
  const still = await readFile(path.join(root, 'public', content.hero.video.still));
  return renderReadme(content, { tokensCss, avatar: `data:image/png;base64,${still.toString('base64')}` });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = await buildReadme();
  if (process.argv.includes('--check')) {
    const stale = [];
    for (const [file, text] of Object.entries(files)) {
      const current = await readFile(path.join(ROOT, file), 'utf8').catch(() => null);
      if (current !== text) stale.push(file);
    }
    if (stale.length) {
      console.error(`Out of date: ${stale.join(', ')}\nRun: npm run readme`);
      process.exit(1);
    }
    console.log('README is up to date.');
  } else {
    await mkdir(path.join(ROOT, ASSETS), { recursive: true });
    for (const [file, text] of Object.entries(files)) await writeFile(path.join(ROOT, file), text);
    console.log(`Wrote README.md and ${Object.keys(files).length - 1} images in ${ASSETS}/`);
  }
}
