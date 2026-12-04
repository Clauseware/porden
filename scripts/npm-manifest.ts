// Writes dist/package.json for the package in the current directory: the manifest npm users get.
// The workspace manifest points at TypeScript source, which only this repository can load.
// Usage: bun npm-manifest.ts [entry], where dist/<entry>.js is the package's only export (default: index).
import { existsSync } from 'node:fs';
import { z } from 'zod';

const Manifest = z.object({
  name: z.string(),
  version: z.string(),
  description: z.string(),
  license: z.string(),
  repository: z.strictObject({ type: z.literal('git'), url: z.string(), directory: z.string() }),
  homepage: z.url(),
  dependencies: z.record(z.string(), z.string()),
});
const read = async (path: string) => Manifest.parse(await Bun.file(path).json());

const entry = process.argv[2] ?? 'index';
const source = await read('package.json');
if (!existsSync(`dist/${entry}.js`) || !existsSync(`dist/${entry}.d.ts`))
  throw new Error(`${source.name}: dist/${entry}.js and dist/${entry}.d.ts must be built first.`);

// A workspace dependency is published too, so it is pinned to that package's own version.
const dependencies: Record<string, string> = {};
for (const [name, range] of Object.entries(source.dependencies))
  dependencies[name] =
    range === 'workspace:*' ? (await read(`../${name.split('/')[1]}/package.json`)).version : range;

await Bun.write(
  'dist/package.json',
  `${JSON.stringify(
    {
      name: source.name,
      version: source.version,
      description: source.description,
      license: source.license,
      repository: source.repository,
      homepage: source.homepage,
      type: 'module',
      exports: { '.': { types: `./${entry}.d.ts`, default: `./${entry}.js` } },
      dependencies,
    },
    null,
    2,
  )}\n`,
);
for (const file of ['README.md', '../../LICENSE'])
  if (existsSync(file)) await Bun.write(`dist/${file.split('/').pop()}`, Bun.file(file));
