// Fonctions mathématiques au résultat identique au bit près dans tous les navigateurs. La norme ne le garantit
// que pour + − × ÷ et sqrt ; en ligne, le moindre écart de Math.sin ou Math.hypot ferait diverger les deux parties.
const { PI } = Math

export const hypot = (x: number, y: number) => Math.sqrt(x * x + y * y)

export function sin(a: number) {
  a -= 2 * PI * Math.round(a / (2 * PI))
  if (a > PI / 2) a = PI - a
  else if (a < -PI / 2) a = -PI - a
  const s = a * a
  let sum = 0
  for (let n = 17; n >= 3; n -= 2) sum = (s / (n * (n - 1))) * (1 - sum) // Taylor, du plus petit terme au plus grand
  return a * (1 - sum)
}
export const cos = (a: number) => sin(a + PI / 2)

export function atan2(y: number, x: number) {
  const ax = Math.abs(x), ay = Math.abs(y), big = Math.max(ax, ay)
  if (!big) return 0
  const t = Math.min(ax, ay) / big, far = t > 0.4142
  const u = far ? (t - 1) / (t + 1) : t, s = u * u // ramené sous tan(π/8) pour converger vite
  let sum = 0
  for (let n = 23; n >= 1; n -= 2) sum = 1 / n - s * sum
  let a = u * sum + (far ? PI / 4 : 0)
  if (ay > ax) a = PI / 2 - a
  if (x < 0) a = PI - a
  return y < 0 ? -a : a
}
