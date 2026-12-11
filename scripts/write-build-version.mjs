import { execFileSync } from 'node:child_process'
import { access, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const SHA = /^[a-f0-9]{40}$/i
export function chooseBuildCommit({ gitOutput = '', environment = {} } = {}) {
  const fromGit = String(gitOutput || '').trim()
  if (SHA.test(fromGit)) return { sha: fromGit.toLowerCase(), source: 'git' }
  for (const key of ['SOURCE_COMMIT', 'COMMIT_SHA', 'GITHUB_SHA']) {
    const candidate = String(environment[key] || '').trim()
    if (SHA.test(candidate)) return { sha: candidate.toLowerCase(), source: 'environment' }
  }
  return { sha: 'unknown', source: 'unavailable' }
}

export function formatBuildStamp({ sha, source }, builtAt) {
  if (sha !== 'unknown' && !SHA.test(sha)) throw new Error('Commit must be a full 40-character SHA')
  const timestamp = new Date(builtAt)
  if (Number.isNaN(timestamp.getTime())) throw new Error('Invalid build timestamp')
  if (!['git', 'environment', 'unavailable'].includes(source)) throw new Error('Invalid build source')
  return [
    'commit_sha=' + sha,
    'built_at_utc=' + timestamp.toISOString(),
    'commit_source=' + source,
    '',
  ].join('\n')
}

async function main() {
  // Build metadata contains only public provenance; no secrets, hostnames,
  // branch-specific access tokens or environment dumps are exposed.
  let commitFromGit = ''
  try {
    commitFromGit = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      timeout: 2000,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch { /* A source archive may lack Git metadata. */ }
  const selected = chooseBuildCommit({ gitOutput: commitFromGit, environment: process.env })
  const directory = resolve(process.cwd(), 'dist')
  await access(resolve(directory, 'index.html'))
  await writeFile(resolve(directory, 'build-version.txt'), formatBuildStamp(selected, Date.now()), 'utf8')
  process.stdout.write('Wrote public build provenance (' + selected.source + ').\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error('Build provenance generation failed:', error.message); process.exitCode = 1 })
}
