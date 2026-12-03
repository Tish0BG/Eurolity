const unique = new Set([1, 3, 4, 7, 8, 10])
export const eventArt = (index: number) =>
  '/art/' +
  (unique.has(index) ? 'event-' + index : 'era-' + Math.floor(index / 2)) +
  '.webp'
