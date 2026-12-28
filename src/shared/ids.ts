export function createId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10)
  return `${prefix}_${Date.now().toString(36)}_${rand}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9+./\s-]/g, ' ').replace(/\s+/g, ' ').trim()
}

export function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(' ')
    .map((token) => token.trim())
    .filter((token) => token.length > 1)
}
