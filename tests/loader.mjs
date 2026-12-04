import { readFileSync } from 'node:fs';
import { dirname, resolve as pathResolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rootDir = pathResolve(dirname(fileURLToPath(import.meta.url)), '..');

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const targetPath = pathResolve(rootDir, 'src', specifier.slice(2));
    for (const candidate of [
      `${targetPath}.ts`,
      `${targetPath}.tsx`,
      pathResolve(targetPath, 'index.ts'),
      pathResolve(targetPath, 'index.tsx'),
    ]) {
      try {
        readFileSync(candidate);
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      } catch {
        // continue
      }
    }
  }
  if (
    (specifier.startsWith('./') || specifier.startsWith('../')) &&
    context.parentURL &&
    !specifier.endsWith('.ts') &&
    !specifier.endsWith('.js') &&
    !specifier.endsWith('.mjs')
  ) {
    const parentPath = dirname(fileURLToPath(context.parentURL));
    const targetPath = pathResolve(parentPath, specifier);
    for (const candidate of [
      `${targetPath}.ts`,
      `${targetPath}.tsx`,
      pathResolve(targetPath, 'index.ts'),
    ]) {
      try {
        readFileSync(candidate);
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      } catch {
        // continue
      }
    }
  }
  return nextResolve(specifier, context);
}
