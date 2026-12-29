/** The standalone HTML embeds the same assets; Vite development uses local files. */
export function assetUrl(filename) {
  return globalThis.__ACADEMY_ASSETS__?.[filename] || `/assets/${filename}`;
}
