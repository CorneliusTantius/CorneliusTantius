// Draws activity.svg and languages.svg from GitHub's own numbers. Run by .github/workflows/stats.yml.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'

const LOGIN = 'CorneliusTantius'
const query = `{ user(login: "${LOGIN}") {
  contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { contributionCount } } } }
  repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) { nodes { languages(first: 20) { edges { size node { name } } } } }
} }`

const longestStreak = (days) => {
  let best = 0, run = 0
  for (const count of days) best = Math.max(best, run = count ? run + 1 : 0)
  return best
}
assert.equal(longestStreak([1, 0, 2, 3, 1, 0]), 3)

const response = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}` }, body: JSON.stringify({ query }) })
const { data, errors } = await response.json()
if (!data?.user) throw new Error(`GitHub answered ${response.status}: ${JSON.stringify(errors)}`)

const card = (label, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 340" role="img" aria-label="${label}">
<style>text{font:500 21px ui-sans-serif,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;fill:#eeeeef}.dim{font-weight:400;fill:#9b9b9e}.big{font-size:54px;font-weight:700;letter-spacing:-1px}.end{text-anchor:end}</style>
<rect x="1" y="1" width="638" height="338" rx="24" fill="#161617" stroke="#2a2a2c" stroke-width="2"/>
${body}
</svg>
`

const { totalContributions, weeks } = data.user.contributionsCollection.contributionCalendar
const days = weeks.flatMap((week) => week.contributionDays.map((day) => day.contributionCount))
const sums = weeks.map((week) => week.contributionDays.reduce((sum, day) => sum + day.contributionCount, 0))
const total = totalContributions.toLocaleString('en-US')
const streak = longestStreak(days), busiest = Math.max(...days)
const top = Math.max(...sums, 1), step = 576 / weeks.length, size = (step - 2.5).toFixed(2)
// One column of pixels for each week, ten high for the busiest one.
const columns = sums.map((sum, x) => Array.from({ length: Math.max(1, Math.ceil(sum / top * 10)) }, (_, y) => `<rect x="${(32 + x * step).toFixed(2)}" y="${(264 - y * step).toFixed(2)}" width="${size}" height="${size}" fill="${sum ? '#cfcfd1' : '#2a2a2c'}"/>`).join('')).join('')
writeFileSync('activity.svg', card(`${total} contributions in the last year, longest streak ${streak} days, busiest day ${busiest}`, `<text class="big" x="32" y="76">${total}</text><text class="dim" x="32" y="112">contributions in the last year</text>
${columns}
<text class="dim" x="32" y="312">Longest streak ${streak} days</text><text class="dim end" x="608" y="312">Busiest day ${busiest}</text>`))

const sizes = {}
for (const repo of data.user.repositories.nodes) for (const { size, node } of repo.languages.edges) sizes[node.name] = (sizes[node.name] ?? 0) + size
const all = Object.values(sizes).reduce((sum, size) => sum + size, 0)
const most = Object.entries(sizes).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, size]) => ({ name, share: size / all * 100 }))
writeFileSync('languages.svg', card(`Languages in public repos: ${most.map(({ name, share }) => `${name} ${share.toFixed(0)}%`).join(', ')}`, `<text class="dim" x="32" y="52">Languages in public repos</text>
${most.map(({ name, share }, i) => `<text x="32" y="${108 + i * 60}">${name}</text><text class="dim end" x="608" y="${108 + i * 60}">${share.toFixed(0)}%</text><rect x="32" y="${120 + i * 60}" width="${Math.max(8, share * 5.76).toFixed(1)}" height="8" rx="4" fill="#cfcfd1"/>`).join('\n')}`))
