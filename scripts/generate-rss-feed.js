const fs = require('fs');
const path = require('path');

const manifestPath = path.join(__dirname, '..', 'src', 'notebooks-manifest.json');
const configPath = path.join(__dirname, '..', 'src', 'blog-config.json');
const outputPath = path.join(__dirname, '..', 'public', 'rss.xml');

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRssDate(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return new Date().toUTCString();
  }
  return date.toUTCString();
}

function loadJson(filePath, label) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`${label} not found at ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function buildRssFeed({ config, notebooks }) {
  const siteUrl = config.siteUrl.replace(/\/$/, '');
  const feedUrl = `${siteUrl}/rss.xml`;
  const channelLink = `${siteUrl}/blog`;
  const latestBuildDate = notebooks.length > 0
    ? toRssDate(notebooks[0].lastModified)
    : new Date().toUTCString();

  const items = notebooks.map((notebook) => {
    const postUrl = `${siteUrl}/notebook/${encodeURIComponent(notebook.filename)}`;
    const description = notebook.description || notebook.title;

    return [
      '    <item>',
      `      <title>${escapeXml(notebook.title)}</title>`,
      `      <link>${escapeXml(postUrl)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(postUrl)}</guid>`,
      `      <pubDate>${toRssDate(notebook.lastModified)}</pubDate>`,
      `      <description>${escapeXml(description)}</description>`,
      '    </item>',
    ].join('\n');
  }).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(config.blogTitle)}</title>`,
    `    <link>${escapeXml(channelLink)}</link>`,
    `    <description>${escapeXml(config.blogDescription)}</description>`,
    `    <language>en-us</language>`,
    `    <lastBuildDate>${latestBuildDate}</lastBuildDate>`,
    config.authorEmail
      ? `    <managingEditor>${escapeXml(config.authorEmail)} (${escapeXml(config.authorName)})</managingEditor>`
      : null,
    config.authorEmail
      ? `    <webMaster>${escapeXml(config.authorEmail)} (${escapeXml(config.authorName)})</webMaster>`
      : null,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].filter(Boolean).join('\n');
}

function generateRssFeed() {
  const config = loadJson(configPath, 'Blog config');
  const manifest = loadJson(manifestPath, 'Notebooks manifest');
  const notebooks = manifest.notebooks || [];
  const rss = buildRssFeed({ config, notebooks });

  fs.writeFileSync(outputPath, rss);
  console.log(`Generated RSS feed with ${notebooks.length} item(s): ${outputPath}`);
}

if (require.main === module) {
  generateRssFeed();
}

module.exports = { generateRssFeed };
