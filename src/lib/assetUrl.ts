/**
 * Resolve a local `public/` asset path against Vite's `BASE_URL` so cutouts
 * work both at `/` (local/dev) and `/tamanho-do-carro/` (GitHub Pages).
 * Absolute `http(s)://` URLs are returned unchanged.
 */
export function assetUrl(
  path: string,
  baseUrl: string = import.meta.env.BASE_URL,
): string {
  const trimmed = path.trim()
  if (!trimmed) return trimmed

  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed
  }

  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  // Strip a leading public/ prefix contributors may copy from the repo tree,
  // then normalize to a path relative to the site root.
  const withoutPublic = trimmed.replace(/^\/?public\//, '')
  const relative = withoutPublic.replace(/^\/+/, '')
  return `${base}${relative}`
}
