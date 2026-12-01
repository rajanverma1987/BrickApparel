export function renameBrand(value) {
  if (typeof value !== 'string') return value
  return value
    .replaceAll('Brick Apparel', 'Bkic Apparel')
    .replaceAll('BrickApparel', 'Bkic Apparel')
    .replaceAll('BkickApparel', 'Bkic Apparel')
}

export function renameBrandDeep(value) {
  if (typeof value === 'string') return renameBrand(value)
  if (Array.isArray(value)) return value.map(renameBrandDeep)
  if (!value || typeof value !== 'object') return value

  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, renameBrandDeep(child)])
  )
}
