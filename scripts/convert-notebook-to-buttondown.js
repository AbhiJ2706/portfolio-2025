#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.join(__dirname, '..');
const BLOG_CONFIG_PATH = path.join(PROJECT_ROOT, 'src', 'blog-config.json');
const OVERRIDES_PATH = path.join(PROJECT_ROOT, 'src', 'notebook-overrides.json');
const DEFAULT_NOTEBOOKS_DIR = path.join(PROJECT_ROOT, 'public', 'notebooks');
const DEFAULT_OUTPUT_DIR = path.join(PROJECT_ROOT, 'newsletters');

const IMAGE_STRATEGIES = new Set(['hosted', 'local', 'upload-hint']);

function printUsage() {
  console.log(`Usage: node scripts/convert-notebook-to-buttondown.js <notebook.ipynb> [options]

Options:
  --images=<strategy>   How to handle plot/image outputs (default: hosted)
                          hosted      Save PNGs under public/ and use absolute site URLs
                          local       Save PNGs next to the markdown file (relative paths)
                          upload-hint Save PNGs locally and add upload reminders in markdown
  --output=<dir>        Output directory (default: newsletters/<notebook-slug>/)
  --no-code             Omit code cells (narrative markdown + figures only)
  --no-stdout           Omit stdout/stderr from code cells
  --no-code-labels      Do not add "Code (python)" labels before code blocks
  --help                Show this message

Examples:
  npm run convert-notebook -- public/notebooks/editor_1.ipynb
  npm run convert-notebook -- public/notebooks/SnakeRL2.ipynb --images=local
`);
}

function parseArgs(argv) {
  const options = {
    notebookPath: null,
    images: 'hosted',
    outputDir: null,
    includeCode: true,
    includeStdout: true,
    codeLabels: true,
  };

  argv.forEach((arg) => {
    if (arg === '--help' || arg === '-h') {
      printUsage();
      process.exit(0);
    }
    if (arg === '--no-code') {
      options.includeCode = false;
      return;
    }
    if (arg === '--no-stdout') {
      options.includeStdout = false;
      return;
    }
    if (arg === '--no-code-labels') {
      options.codeLabels = false;
      return;
    }
    if (arg.startsWith('--images=')) {
      options.images = arg.slice('--images='.length);
      return;
    }
    if (arg.startsWith('--output=')) {
      options.outputDir = path.resolve(arg.slice('--output='.length));
      return;
    }
    if (!arg.startsWith('-') && !options.notebookPath) {
      options.notebookPath = path.resolve(arg);
    }
  });

  if (!options.notebookPath) {
    printUsage();
    process.exit(1);
  }

  if (!IMAGE_STRATEGIES.has(options.images)) {
    console.error(`Unknown image strategy "${options.images}". Use hosted, local, or upload-hint.`);
    process.exit(1);
  }

  return options;
}

function loadJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) {
    return null;
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function joinSource(source) {
  if (Array.isArray(source)) {
    return source.join('');
  }
  return source || '';
}

function slugify(value) {
  return value.replace(/\.ipynb$/i, '');
}

function getNotebookTitle(notebook, filename) {
  const overrides = loadJsonIfExists(OVERRIDES_PATH);
  const overrideTitle = overrides?.notebookOverrides?.[filename]?.title;
  if (overrideTitle) {
    return overrideTitle;
  }

  const metadataTitle = notebook.metadata?.title;
  if (metadataTitle && !metadataTitle.includes('ipykernel')) {
    return metadataTitle;
  }

  const firstMarkdownCell = notebook.cells?.find((cell) => cell.cell_type === 'markdown');
  if (firstMarkdownCell?.source) {
    const source = joinSource(firstMarkdownCell.source);
    for (const line of source.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.startsWith('#')) {
        return trimmed.replace(/^#+\s+/, '').trim();
      }
    }
  }

  return slugify(filename).replace(/[_-]+/g, ' ');
}

function getCodeLanguage(cell, defaultLanguage) {
  return cell.metadata?.language || defaultLanguage || 'python';
}

function detectNotebookLanguage(notebook) {
  return notebook.metadata?.language_info?.name
    || notebook.metadata?.kernelspec?.language
    || 'python';
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeImage(base64Data, outputPath) {
  ensureDir(path.dirname(outputPath));
  fs.writeFileSync(outputPath, Buffer.from(base64Data, 'base64'));
}

function getImageMime(output) {
  if (output.data?.['image/png'] || output['image/png']) {
    return { mime: 'image/png', ext: 'png', data: output.data?.['image/png'] || output['image/png'] };
  }
  if (output.data?.['image/jpeg'] || output['image/jpeg']) {
    return { mime: 'image/jpeg', ext: 'jpg', data: output.data?.['image/jpeg'] || output['image/jpeg'] };
  }
  return null;
}

function getTextOutput(output) {
  const data = output.data || output;
  if (data['text/html']) {
    return null;
  }
  if (data['text/plain']) {
    return joinSource(data['text/plain']).trimEnd();
  }
  if (output.text) {
    return joinSource(output.text).trimEnd();
  }
  if (output.traceback) {
    return joinSource(output.traceback).trimEnd();
  }
  return null;
}

function createImageWriter({ slug, images, outputDir, siteUrl }) {
  let imageIndex = 0;
  const hostedAssetsDir = path.join(DEFAULT_NOTEBOOKS_DIR, 'newsletter-assets', slug);
  const localMediaDir = path.join(outputDir, 'media');

  return function writePlotImage() {
    imageIndex += 1;
    const filename = `figure-${String(imageIndex).padStart(3, '0')}.png`;

    return {
      filename,
      save(base64Data) {
        if (images === 'hosted') {
          const diskPath = path.join(hostedAssetsDir, filename);
          writeImage(base64Data, diskPath);
          const publicPath = `/notebooks/newsletter-assets/${slug}/${filename}`;
          return {
            diskPath,
            markdownPath: `${siteUrl.replace(/\/$/, '')}${publicPath}`,
            uploadHint: null,
          };
        }

        const diskPath = path.join(localMediaDir, filename);
        writeImage(base64Data, diskPath);

        if (images === 'upload-hint') {
          return {
            diskPath,
            markdownPath: null,
            uploadHint: filename,
          };
        }

        return {
          diskPath,
          markdownPath: `media/${filename}`,
          uploadHint: null,
        };
      },
    };
  };
}

function formatImageMarkdown({ alt, markdownPath, uploadHint }) {
  if (uploadHint) {
    return [
      `![${alt}](media/${uploadHint})`,
      '',
      `_Upload \`${uploadHint}\` in Buttondown (Media library or drag-and-drop), then replace the image URL above._`,
    ].join('\n');
  }

  return `![${alt}](${markdownPath})`;
}

function formatCodeBlock(source, language) {
  const fence = '```';
  return `${fence}${language}\n${source.trimEnd()}\n${fence}`;
}

function convertNotebook(notebook, options, context) {
  const lines = [];
  const language = detectNotebookLanguage(notebook);
  const nextImage = createImageWriter(context);

  notebook.cells.forEach((cell) => {
    if (cell.cell_type === 'markdown') {
      const markdown = joinSource(cell.source).trimEnd();
      if (markdown) {
        lines.push(markdown, '');
      }
      return;
    }

    if (cell.cell_type !== 'code') {
      return;
    }

    const source = joinSource(cell.source).trimEnd();
    if (options.includeCode && source) {
      if (options.codeLabels) {
        lines.push(`**Code (${getCodeLanguage(cell, language)})**`, '');
      }
      lines.push(formatCodeBlock(source, getCodeLanguage(cell, language)), '');
    }

    if (!cell.outputs || cell.outputs.length === 0) {
      return;
    }

    cell.outputs.forEach((output) => {
      const image = getImageMime(output);
      if (image) {
        const imageWriter = nextImage();
        const saved = imageWriter.save(image.data);
        const alt = `Figure ${imageWriter.filename.replace(/\D/g, '')}`;
        lines.push(formatImageMarkdown({
          alt,
          markdownPath: saved.markdownPath,
          uploadHint: saved.uploadHint,
        }), '');
        return;
      }

      if (!options.includeStdout) {
        return;
      }

      const text = getTextOutput(output);
      if (text) {
        lines.push(formatCodeBlock(text, 'text'), '');
      }
    });
  });

  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }

  return `${lines.join('\n')}\n`;
}

function buildFrontmatter({ title, description, canonicalUrl }) {
  return [
    '',
  ].filter(Boolean).join('\n');
}

function buildImageNotes(images) {
  if (images === 'hosted') {
    return [
      '<!--',
      'Images were extracted to public/notebooks/newsletter-assets/<notebook>/',
      'and referenced with absolute URLs from src/blog-config.json.',
      'Deploy the site before sending so subscribers can load the images.',
      '-->',
      '',
    ].join('\n');
  }

  if (images === 'local') {
    return [
      '<!--',
      'Images are in ./media next to this file.',
      'If you use the Buttondown CLI, move this file into emails/ and media/ into the CLI media folder,',
      'then reference them with ../media/<filename>.',
      '-->',
      '',
    ].join('\n');
  }

  return [
    '<!--',
    'Images were extracted to ./media with placeholder markdown links.',
    'Upload each PNG in Buttondown, then replace the image URLs before sending.',
    '-->',
    '',
  ].join('\n');
}

function convertNotebookFile(options) {
  const notebookPath = options.notebookPath;
  if (!fs.existsSync(notebookPath)) {
    console.error(`Notebook not found: ${notebookPath}`);
    process.exit(1);
  }

  const filename = path.basename(notebookPath);
  const slug = slugify(filename);
  const blogConfig = loadJsonIfExists(BLOG_CONFIG_PATH) || { siteUrl: 'https://example.com' };
  const overrides = loadJsonIfExists(OVERRIDES_PATH);
  const override = overrides?.notebookOverrides?.[filename] || {};

  const outputDir = options.outputDir || path.join(DEFAULT_OUTPUT_DIR, slug);
  ensureDir(outputDir);

  const notebook = JSON.parse(fs.readFileSync(notebookPath, 'utf8'));
  const title = getNotebookTitle(notebook, filename);
  const description = override.description || null;
  const canonicalUrl = `${blogConfig.siteUrl.replace(/\/$/, '')}/notebook/${encodeURIComponent(filename)}`;

  const markdownBody = convertNotebook(notebook, options, {
    slug,
    images: options.images,
    outputDir,
    siteUrl: blogConfig.siteUrl,
  });

  const output = [
    buildFrontmatter({ title, description, canonicalUrl }),
    buildImageNotes(options.images),
    markdownBody,
  ].join('\n');

  const outputPath = path.join(outputDir, `${slug}.buttondown.md`);
  fs.writeFileSync(outputPath, output);

  console.log(`Converted ${filename}`);
  console.log(`  Markdown: ${outputPath}`);
  if (options.images === 'hosted') {
    console.log(`  Images:   ${path.join(DEFAULT_NOTEBOOKS_DIR, 'newsletter-assets', slug)}`);
    console.log('  Strategy: hosted URLs (deploy site before sending)');
  } else {
    console.log(`  Images:   ${path.join(outputDir, 'media')}`);
    console.log(`  Strategy: ${options.images}`);
  }
  console.log(`  Title:    ${title}`);
}

if (require.main === module) {
  const options = parseArgs(process.argv.slice(2));
  convertNotebookFile(options);
}

module.exports = { convertNotebookFile, convertNotebook };
