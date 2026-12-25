// Genera pagine HTML SEO dalle sole notizie pubblicate.
// Eseguire: node scripts/build-news-seo.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const exec = promisify(execFile);

// Social previews are generated as static HTML for WhatsApp and other crawlers.
const origin = 'https://www.vollaunitedacademy.com';
const api = 'https://ceitsxrbpabphfplahve.supabase.co';
const key = 'sb_publishable_NVDBiMpRUshpXEEV8viKRg_pw6bVV8b';
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const jsonForScript = value => JSON.stringify(value).replace(/</g, '\\u003c');
const isSlug = s => /^[a-z0-9-]+$/i.test(s);
const iso = value => value ? new Date(value).toISOString() : undefined;
const articlePath = item => '/notizie/' + (item.slug || item.id) + '.html';
const archive = /<!-- news:archive -->[\s\S]*?<!-- \/news:archive -->/;
const dateFormat = new Intl.DateTimeFormat('it-IT', {
  day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Europe/Rome'
});

function publicationTime(item, className) {
  const published = item.published_at || item.created_at;
  return '<time class="' + className + '" datetime="' + iso(published) + '">' +
    dateFormat.format(new Date(published)) + '</time>';
}

function archiveCard(item) {
  return '<a class="vu-home-news-card" href="' + escapeHtml(articlePath(item)) + '">' +
    (item.cover_url
      ? '<div class="vu-home-news-media"><img class="vu-home-news-blur" src="' + escapeHtml(item.cover_url) + '" alt="" aria-hidden="true" loading="lazy"><img class="vu-home-news-thumb" src="' + escapeHtml(item.cover_url) + '" alt="' + escapeHtml(item.title) + '" loading="lazy"></div>'
      : '<div class="vu-home-news-placeholder">VOLLA UNITED</div>') +
    '<div class="vu-home-news-copy"><span class="vu-home-news-date">' + escapeHtml(item.category || 'News') + '</span>' +
    publicationTime(item, 'vu-home-news-date') + '<h2>' + escapeHtml(item.title) + '</h2><p>' +
    escapeHtml(item.excerpt || (item.content || '').slice(0,180)) +
    '</p><span class="vu-home-news-more">LEGGI LA NEWS →</span></div></a>';
}

async function getPublishedNews() {
  const all = [];
  for(let offset=0; ; offset+=500) {
    const query = new URLSearchParams({
      select: 'id,slug,title,excerpt,content,cover_url,image_urls,category,published_at,created_at,updated_at',
      published: 'eq.true', order: 'published_at.desc', limit: '500', offset: String(offset)
    });
    const res = await fetch(api + '/rest/v1/news_articles?' + query, {
      headers: {'apikey': key, 'Authorization': 'Bearer ' + key}
    });
    if(!res.ok) throw new Error('Lettura notizie fallita: HTTP ' + res.status + ' ' + (await res.text()).slice(0,500));
    const page = await res.json();
    all.push(...page);
    if(page.length < 500) break;
  }
  return all.filter(item => isSlug(item.slug || item.id));
}

// A compact JPEG for WhatsApp/Open Graph, not the original article cover.
const socialDirectory = 'notizie/social';
const socialDefault = origin + '/assets/volla-google-logo-1200.png';
const maxCoverBytes = 16_000_000;
async function socialPreview(item) {
  const cover = item.cover_url || item.image_urls?.[0];
  if (!cover) return socialDefault;
  let source;
  try { source = new URL(cover); } catch { return socialDefault; }
  // Download only published images in this site's public news bucket.
  if(source.origin !== api || !source.pathname.startsWith('/storage/v1/object/public/volla-news/')) {
    return source.protocol === 'https:' ? source.href : socialDefault;
  }
  const key = createHash('sha256').update('v1:' + source.href).digest('hex').slice(0,24);
  const filename = path.join(socialDirectory, key + '.jpg');
  const publicUrl = origin + '/' + filename;
  try {
    const cached = await fs.stat(filename);
    if(cached.isFile() && cached.size > 0 && cached.size < 500_000) return publicUrl;
  } catch (error) {
    if(error.code !== 'ENOENT') throw error;
  }
  const scratch = await fs.mkdtemp(path.join(os.tmpdir(), 'vu-social-'));
  try {
    const response = await fetch(source, {redirect:'error', signal:AbortSignal.timeout(12_000)});
    const type = response.headers.get('content-type')?.split(';')[0];
    const extensions = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
    if(!response.ok || !extensions[type] || !response.body ||
       Number(response.headers.get('content-length')) > maxCoverBytes) throw new Error('Copertina non disponibile o non supportata');
    const parts = [];
    let size = 0;
    for await(const part of response.body) {
      size += part.length;
      if(size > maxCoverBytes) throw new Error('Copertina troppo grande');
      parts.push(part);
    }
    const input = path.join(scratch, 'cover.' + extensions[type]);
    const output = path.join(scratch, 'preview.jpg');
    await fs.writeFile(input,Buffer.concat(parts,size));
    for (const quality of [86,74,62,50,40]) {
      await exec('convert',[
        '-limit','memory','128MiB','-limit','map','256MiB','-limit','disk','512MiB','-limit','thread','2',
        input + '[0]','-auto-orient','-strip','-resize','1200x1200>',
        '-background','white','-alpha','remove','-alpha','off',
        '-gravity','center','-extent','300x75<','-interlace','Plane','-quality',String(quality),output
      ],{timeout:15_000});
      const result = await fs.readFile(output);
      if(result.length > 0 && result.length < 500_000) {
        await fs.writeFile(filename,result);
        return publicUrl;
      }
    }
    throw new Error('Anteprima oltre il limite di peso');
  } catch (error) {
    if(error.code === 'ENOENT') throw error;
    console.warn('Copertina social non disponibile per ' + (item.slug || item.id) + ': ' + error.message.split('\n')[0]);
    return socialDefault;
  } finally { await fs.rm(scratch,{recursive:true,force:true}); }
}

function metadata(item, previewImage) {
  const url = origin + articlePath(item);
  const title = item.title + ' | Volla United Academy';
  const desc = (item.excerpt || item.content || '').replace(/\s+/g,' ').slice(0,155);
  const image = item.cover_url || item.image_urls?.[0];
  const date = iso(item.published_at || item.created_at);
  const modified = iso(item.updated_at || item.published_at || item.created_at);
  const structured = {
    '@context': 'https://schema.org', '@type': 'NewsArticle',
    headline: item.title, description: desc, mainEntityOfPage: url,
    image: image ? [image] : undefined, datePublished: date, dateModified: modified,
    author: {'@type':'Organization', name:'Volla United Academy', url:origin + '/'},
    publisher: {'@type':'Organization', name:'Volla United Academy', logo:{'@type':'ImageObject',url:origin+'/assets/volla-google-logo-1200.png'}}
  };
  return '<link rel="canonical" href="' + escapeHtml(url) + '">' +
    '<meta name="description" content="' + escapeHtml(desc) + '">' +
    '<meta name="googlebot" content="index,follow,max-image-preview:large">' +
    '<meta property="og:type" content="article">' +
    '<meta property="og:site_name" content="Volla United Academy">' +
    '<meta property="og:title" content="' + escapeHtml(item.title) + '">' +
    '<meta property="og:description" content="' + escapeHtml(desc) + '">' +
    '<meta property="og:url" content="' + escapeHtml(url) + '">' +
    '<meta property="og:image" content="' + escapeHtml(previewImage) + '">' +
    '<meta name="twitter:card" content="summary_large_image">' +
    '<meta name="twitter:title" content="' + escapeHtml(item.title) + '">' +
    '<meta name="twitter:description" content="' + escapeHtml(desc) + '">' +
    '<meta name="twitter:image" content="' + escapeHtml(previewImage) + '">' +
    '<meta property="article:published_time" content="' + escapeHtml(date) + '">' +
    '<meta property="article:modified_time" content="' + escapeHtml(modified) + '">' +
    '<meta property="og:locale" content="it_IT">' +
    '<script type="application/ld+json">' + jsonForScript(structured) + '</script>' +
    '<title>' + escapeHtml(title) + '</title>';
}

function htmlArticle(item, template, previewImage) {
  const cover = item.cover_url || item.image_urls?.[0];
  const initialContent =
    '<article class="single">' +
    publicationTime(item, 'date') +
    '<h1>' + escapeHtml(item.title) + '</h1>' +
    (item.excerpt ? '<p class="lead">' + escapeHtml(item.excerpt) + '</p>' : '') +
    (cover ? '<img src="' + escapeHtml(cover) + '" alt="' + escapeHtml(item.title) + '" style="width:100%;height:auto;margin:25px 0">' : '') +
    '<div class="bodycopy" style="white-space:pre-line">' + escapeHtml(item.content) + '</div>' +
    '<p><a href="/news.html">Torna alle notizie</a></p></article>';
  // La pagina è leggibile senza JS; con JS mantiene le funzioni di condivisione/carousel esistenti.
  const headEnd = template.indexOf('</head>');
  if (headEnd < 0) throw new Error('Template news senza head');
  const head = template.slice(0, headEnd)
    .replace(/<title>[^<]*<\/title>/gi, '')
    .replace(/<link\b[^>]*\brel="canonical"[^>]*>/gi, '')
    .replace(/<meta\b[^>]*\b(?:name="(?:description|googlebot|twitter:[^"]+)"|property="(?:og|article):[^"]+")[^>]*>/gi, '')
    .replace(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, '');
  return (head + metadata(item, previewImage) + template.slice(headEnd))
    .replace('id="news" class="grid news-list"', 'id="news" class="single"')
    .replace(archive, () => initialContent)
    .replace('<body>', '<body class="article-view">');
}


const all = await getPublishedNews();
const template = await fs.readFile('news.html','utf8');
if (!archive.test(template)) throw new Error('Segnaposto archivio news mancante');
const cards = all.map(archiveCard).join('') || '<p>Le notizie ufficiali saranno pubblicate qui a breve.</p>';
await fs.writeFile('news.html', template.replace(archive, () => '<!-- news:archive -->' + cards + '<!-- /news:archive -->'));
const directory = 'notizie';
await fs.mkdir(socialDirectory,{recursive:true});
const generated = new Set();
for(const item of all) {
  const filename = (item.slug || item.id) + '.html';
  generated.add(filename);
  await fs.writeFile(path.join(directory, filename),htmlArticle(item,template,await socialPreview(item)));
}
// Elimina esclusivamente le pagine marcate da questo generatore, non gli altri file.
for(const name of await fs.readdir(directory)){
  if(!generated.has(name) && name.endsWith('.html')){
    const contents = await fs.readFile(path.join(directory,name),'utf8');
    if(contents.includes('name="googlebot" content="index,follow,max-image-preview:large"') &&
       contents.includes('property="og:site_name" content="Volla United Academy"')){
      await fs.unlink(path.join(directory,name));
    }
  }
}
console.log('SEO: generate '+all.length+' pagine notizie.');
