// Maintainer-only builds. Copy this directory to an external working directory,
// run npm ci --ignore-scripts, then node build.mjs. Hugo never runs this script.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

// Packages whose npm tarball carries no license file: the text comes from the
// upstream repository at the recorded commit, kept beside this script.
const licenseFiles = {
  pmtiles: { file: 'licenses/pmtiles.LICENSE', source: 'https://github.com/protomaps/PMTiles/blob/7f60940615abeb7f8ea0a655732b220cfa352c26/LICENSE' },
  '@protomaps/basemaps': { file: 'licenses/protomaps-basemaps.LICENSE.md', source: 'https://github.com/protomaps/basemaps/blob/42ffaaa4a85a41bfcb23e43cc0f5b492a5eca123/LICENSE.md' },
};
// Packages whose published dist already inlines another package, which
// esbuild therefore never sees as an input of its own.
const inlined = { pmtiles: ['fflate'], rbush: ['quickselect'] };

const common = { bundle: true, minify: true, target: 'es2022', legalComments: 'linked', metafile: true };
await mkdir('out', { recursive: true });
const builds = [
  ['markmap', {
    stdin: { contents: `export { parse } from '@markmap/parse';
export { walkTree, toPlainText } from '@markmap/core';
export { Markmap, resolveViewOptions } from '@markmap/view';
export { defaultContentPlugins, createCanvasMeasurer } from '@markmap/render';
export { mathContent, remarkMath } from '@markmap/plugin-math';`, resolveDir: process.cwd() },
    format: 'esm', splitting: true, outdir: 'out/markmap', entryNames: 'markmap', chunkNames: '[name]-[hash]',
  }],
  ['pako', {
    stdin: { contents: `export { deflateRaw } from 'pako';`, resolveDir: process.cwd() },
    format: 'iife', globalName: 'pako', outfile: 'out/pako/pako_deflate.min.js',
  }],
  // Leaflet stays the page's own global `L`; protomaps-leaflet reads it only
  // when a layer is created, so the bundle imports nothing from it.
  ['protomaps-leaflet', {
    stdin: { contents: `export { leafletLayer } from 'protomaps-leaflet';`, resolveDir: process.cwd() },
    format: 'iife', globalName: 'protomapsL', outfile: 'out/protomaps-leaflet/protomaps-leaflet.min.js',
  }],
  ['external-svg-loader', {
    entryPoints: ['node_modules/external-svg-loader/svg-loader.js'],
    format: 'iife', outfile: 'out/external-svg-loader/svg-loader.min.js',
  }],
];
for (const [name, options] of builds) {
  await rm(`out/${name}`, { recursive: true, force: true });
  const result = await build({ ...common, ...options });
  const packages = new Map();
  const dirs = [];
  for (const input of Object.keys(result.metafile.inputs)) {
    const match = input.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
    if (match) dirs.push(match[1]);
  }
  for (let i = 0; i < dirs.length; i++) {
    const dir = dirs[i];
    if (packages.has(dir)) continue;
    const pkg = JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf8'));
    for (const inner of inlined[pkg.name] || []) dirs.push(path.join('node_modules', inner));
    const override = licenseFiles[pkg.name];
    if (override) {
      const text = `${path.basename(override.file)} (${override.source})\n${await readFile(override.file, 'utf8')}`;
      packages.set(dir, { name: pkg.name, version: pkg.version, license: pkg.license, text });
      continue;
    }
    let files = (await readdir(dir)).filter(file => /^(licen[cs]e|copying|notice)(\.|$)/i.test(file)).sort();
    // format publishes its copyright and license reference in the README.
    if (!files.length) files = (await readdir(dir)).filter(file => /^readme(\.|$)/i.test(file));
    if (!files.length && /^@mathjax\/mathjax-.*-font$/.test(pkg.name)) files = ['../src/LICENSE'];
    if (!files.length) throw new Error(`No license for bundled package ${pkg.name}`);
    const licenses = await Promise.all(files.map(async file => `${file}\n${await readFile(path.join(dir, file), 'utf8')}`));
    packages.set(dir, { name: pkg.name, version: pkg.version, license: pkg.license || pkg.licenses?.map(x => x.type).join(' AND '), text: licenses.join('\n') });
  }
  const entries = [...packages.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  await writeFile(`out/${name}/LICENSES.txt`, entries.map(p => `${p.name} ${p.version} (${p.license})\n${p.text}`).join('\n\n'));
  await writeFile(`out/${name}/PACKAGES.json`, JSON.stringify(entries.map(({text, ...p}) => p), null, 2) + '\n');
  console.log(`${name}: ${entries.length} bundled packages, ${Object.keys(result.metafile.outputs).length} files`);
}
