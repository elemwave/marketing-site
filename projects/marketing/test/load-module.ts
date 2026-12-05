/**
 * Loads the module a test covers when the test runs, not when it is collected,
 * so a test written before its module exists fails on an assertion rather than
 * on a missing import. The specifier is held in a variable, which the bundler
 * leaves alone; pass an `@/` alias, since a relative one would resolve against
 * this file rather than the test.
 */
export async function loadModule<T>(specifier: string): Promise<Partial<T>> {
  const loaded: unknown = await import(/* @vite-ignore */ specifier).catch(() => ({}));
  return loaded as Partial<T>;
}
