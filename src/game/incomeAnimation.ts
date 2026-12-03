import { incomeRows } from '../engine/economy'
import { resources, capacity, type GameState } from '../engine/model'

/** Screen-space tokens follow the visible positions, including a zoomed map. */
export function animateIncome(s: GameState) {
  const area = document.querySelector('.table-map')?.getBoundingClientRect()
  if (!area) return
  const p = s.players[0]
  const remaining = Object.fromEntries(
    resources.map((r) => [r, capacity(s) - p.stock[r]])
  )
  for (const [index, row] of incomeRows(s, p).entries()) {
    const source = row.city
      ? document
          .querySelector('[data-city="' + CSS.escape(row.city) + '"]')
          ?.getBoundingClientRect()
      : area
    if (!source) continue
    for (const r of resources) {
      const amount = Math.min(remaining[r], row.values[r] ?? 0)
      if (amount <= 0) continue
      const icon = document.querySelector('[data-resource="' + r + '"] svg')
      if (!icon) continue
      remaining[r] -= amount
      const end = icon.getBoundingClientRect(),
        token = icon.cloneNode(true) as SVGSVGElement
      const x = Math.max(
        area.left,
        Math.min(area.right, source.left + source.width * 0.5)
      )
      const y = Math.max(
        area.top,
        Math.min(area.bottom, source.top + source.height * 0.5)
      )
      token.setAttribute('aria-hidden', 'true')
      Object.assign(token.style, {
        position: 'fixed',
        pointerEvents: 'none',
        left: x - 13 + 'px',
        top: y - 13 + 'px',
        width: '26px',
        height: '26px',
        zIndex: '90',
        opacity: '0',
      })
      document.body.appendChild(token)
      const dx = end.left + end.width / 2 - x,
        dy = end.top + end.height / 2 - y
      const animation = token.animate(
        [
          { opacity: 0, transform: 'scale(.7)' },
          { offset: 0.17, opacity: 1, transform: 'translateY(-15px)' },
          {
            opacity: 0.9,
            transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.8)',
          },
        ],
        { duration: 720, delay: index * 38, easing: 'ease-in-out' }
      )
      animation.finished.finally(() => token.remove()).catch(() => {})
    }
  }
}
