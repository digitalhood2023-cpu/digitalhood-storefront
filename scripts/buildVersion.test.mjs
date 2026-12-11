import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseBuildCommit, formatBuildStamp } from './write-build-version.mjs'

const sha = 'abcde01234abcde01234abcde01234abcde01234'
test('version stamp prefers the actual Git checkout over an unrelated CI environment', () => {
  assert.deepEqual(chooseBuildCommit({
    gitOutput: sha.toUpperCase() + '\n',
    environment: { GITHUB_SHA: 'f'.repeat(40) },
  }), { sha, source: 'git' })
})

test('falls back to explicit validated source revision or records unavailability', () => {
  assert.deepEqual(chooseBuildCommit({ environment: { SOURCE_COMMIT: sha } }), { sha, source: 'environment' })
  assert.deepEqual(chooseBuildCommit({ gitOutput: 'not-a-hash', environment: { SOURCE_COMMIT: 'sensitive-token' } }), {
    sha: 'unknown', source: 'unavailable',
  })
})

test('format is minimal, unambiguous, UTC-only and excludes secrets', () => {
  const formatted = formatBuildStamp({sha, source:'git'}, '2026-12-11T05:00:00.000Z')
  assert.equal(formatted, 'commit_sha=' + sha + '\nbuilt_at_utc=2026-12-11T05:00:00.000Z\ncommit_source=git\n')
  assert.doesNotMatch(formatted, /token|password|secret|email|hostname/i)
  assert.throws(() => formatBuildStamp({sha:'untrusted', source:'git'}, '2026-12-11'), /SHA/)
  assert.throws(() => formatBuildStamp({sha, source:'git'}, 'nonsense'), /timestamp/)
})
