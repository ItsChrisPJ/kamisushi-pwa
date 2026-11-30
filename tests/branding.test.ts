import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { BRAND_CONFIG } from '../src/config/brand.ts';
import { MENU_ITEMS } from '../src/config/menu.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

// La marca anterior se arma por partes para que este archivo no la contenga.
const PREVIOUS_BRAND = new RegExp(['hap', 'py'].join(''), 'i');

const TEXT_EXTENSIONS = new Set(
  '.ts .css .html .js .json .md .txt .xml .yaml .webmanifest'.split(' '),
);
const SKIPPED_DIRS = new Set(['node_modules', 'dist', '.git', '.claude', '.vercel', '.vite']);

const LEGACY_PATTERNS = [
  PREVIOUS_BRAND,
  /rinc[oó]n\s*italiano/i,
  /rinconitaliano/i,
  /Arturo\s+Prat\s+1377/i,
  /56971223025/,
];

function collectFiles(dir: string, exts: Set<string>): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIPPED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.has(path.extname(entry.name).toLowerCase())) {
      results.push(full);
    }
  }
  return results;
}

test('branding: sin referencias heredadas en código fuente, HTML ni PWA', () => {
  const targetFiles = [
    path.join(ROOT_DIR, 'index.html'),
    path.join(ROOT_DIR, 'package.json'),
    path.join(ROOT_DIR, 'public', 'manifest.webmanifest'),
    path.join(ROOT_DIR, 'public', 'sw.js'),
    path.join(ROOT_DIR, 'public', 'robots.txt'),
    path.join(ROOT_DIR, 'public', 'sitemap.xml'),
    ...collectFiles(path.join(ROOT_DIR, 'src'), new Set(['.ts', '.css'])),
  ];

  for (const filePath of targetFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const pattern of LEGACY_PATTERNS) {
      assert.equal(
        pattern.test(content),
        false,
        `Referencia heredada (${pattern}) encontrada en ${path.relative(ROOT_DIR, filePath)}`,
      );
    }
  }
});

test('branding: ningún archivo ni nombre de archivo del repositorio usa la marca anterior', () => {
  const offenders = collectFiles(ROOT_DIR, TEXT_EXTENSIONS)
    .filter(
      (filePath) =>
        PREVIOUS_BRAND.test(path.relative(ROOT_DIR, filePath)) ||
        PREVIOUS_BRAND.test(fs.readFileSync(filePath, 'utf8')),
    )
    .map((filePath) => path.relative(ROOT_DIR, filePath));

  assert.deepEqual(offenders, []);
});

test('branding: dominio oficial y canales de atención configurados', () => {
  assert.equal(BRAND_CONFIG.domainUrl, 'https://www.kamisushi.cl');
  assert.equal(BRAND_CONFIG.customerService.whatsappPhone, '56934464720');
  assert.equal(BRAND_CONFIG.customerService.email, 'servicioalcliente@sushikamisushi.cl');

  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('https://www.kamisushi.cl/'));
  assert.ok(indexHtml.includes('servicioalcliente@sushikamisushi.cl'));
});

test('assets: todas las imágenes de menu.ts existen en public/assets/', () => {
  for (const item of MENU_ITEMS) {
    const relativeAsset = item.img.replace(/^\.\//, '');
    const fullAssetPath = path.join(ROOT_DIR, 'public', relativeAsset);
    assert.ok(
      fs.existsSync(fullAssetPath),
      `Falta imagen ${relativeAsset} para producto ${item.id}`,
    );
  }
});
