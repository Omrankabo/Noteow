// Where cards hang on the corkboard before you move them. Same notes and links, same picture every time.
export const CARD = { w: 184, h: 96 }
const GAP = 44, STEP_X = CARD.w + GAP, STEP_Y = CARD.h + GAP
export interface Spot { x: number; y: number }

export function layout(ids: string[], links: [string, string][], width: number): Map<string, Spot> {
  const near = new Map(ids.map(i => [i, [] as string[]]))
  for (const [a, b] of links) { near.get(a)?.push(b); near.get(b)?.push(a) }
  const seen = new Set<string>(), groups: string[][] = []
  // Start each group at its most linked note.
  for (const id of [...ids].sort((a, b) => near.get(b)!.length - near.get(a)!.length)) {
    if (seen.has(id)) continue
    const g = [id]; seen.add(id)
    for (let i = 0; i < g.length; i++) for (const n of near.get(g[i])!) if (!seen.has(n)) { seen.add(n); g.push(n) }
    groups.push(g)
  }
  const out = new Map<string, Spot>()
  let x = 0, y = 0, row = 0
  for (const g of groups.sort((a, b) => b.length - a.length)) {
    const at = settle(g, links.filter(([a]) => g.includes(a)), width)
    const left = Math.min(...at.map(p => p.x)), top = Math.min(...at.map(p => p.y))
    const w = Math.max(...at.map(p => p.x)) - left + CARD.w, h = Math.max(...at.map(p => p.y)) - top + CARD.h
    if (x && x + w > width) { x = 0; y += row + GAP * 1.5; row = 0 }
    g.forEach((id, i) => out.set(id, { x: Math.round(x + at[i].x - left), y: Math.round(y + at[i].y - top) }))
    x += w + GAP * 2; row = Math.max(row, h)
  }
  return out
}

/** Links pull, cards push apart, then overlaps are removed. Units are card-sized steps, so wide cards get wide gaps. */
function settle(g: string[], links: [string, string][], width: number): Spot[] {
  // A group is never wider than the window. A big one grows downwards.
  const half = Math.max(0.5, (width - CARD.w) / STEP_X / 2), inside = (x: number) => Math.max(-half, Math.min(half, x))
  const n = g.length, idx = new Map(g.map((id, i) => [id, i]))
  const p = g.map((_, i) => ({ x: Math.sqrt(i) * Math.cos(i * 2.4), y: Math.sqrt(i) * Math.sin(i * 2.4) }))
  const rounds = Math.min(250, Math.ceil(3e7 / (n * n)))
  for (let r = 0; r < rounds; r++) {
    const f = p.map(() => ({ x: 0, y: 0 })), heat = 0.3 * (1 - r / rounds)
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = p[i].x - p[j].x, dy = p[i].y - p[j].y, d2 = dx * dx + dy * dy + 1e-4, k = 1.1 / d2
      f[i].x += dx * k; f[i].y += dy * k; f[j].x -= dx * k; f[j].y -= dy * k
    }
    for (const [a, b] of links) {
      const i = idx.get(a)!, j = idx.get(b)!, dx = p[i].x - p[j].x, dy = p[i].y - p[j].y, k = Math.hypot(dx, dy)
      f[i].x -= dx * k; f[i].y -= dy * k; f[j].x += dx * k; f[j].y += dy * k
    }
    // A light pull to the middle folds long chains so a group stays near one screen.
    p.forEach((q, i) => { f[i].x -= q.x * .3; f[i].y -= q.y * .3; const m = Math.hypot(f[i].x, f[i].y) || 1, s = Math.min(m, heat) / m; q.x = inside(q.x + f[i].x * s); q.y += f[i].y * s })
  }
  for (let r = 0; r < 400; r++) {
    let hit = false
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = p[j].x - p[i].x, dy = p[j].y - p[i].y, ox = 1 - Math.abs(dx), oy = 1 - Math.abs(dy)
      if (ox <= 1e-3 || oy <= 1e-3) continue
      hit = true
      if (ox < oy && r < 100) { const s = (dx < 0 ? -ox : ox) / 2; p[i].x = inside(p[i].x - s); p[j].x = inside(p[j].x + s) } else { const s = (dy < 0 ? -oy : oy) / 2; p[i].y -= s; p[j].y += s }
    }
    if (!hit) break
  }
  return p.map(q => ({ x: q.x * STEP_X, y: q.y * STEP_Y }))
}
