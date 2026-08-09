import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const run = (command, args, options = {}) =>
  execFileSync(command, args, { cwd: root, encoding: 'utf8', ...options }).trim()
const hashFile = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')

const commit = run('git', ['rev-parse', 'HEAD'])
const shortCommit = commit.slice(0, 12)
const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const verificationPath = join(root, 'dist/submission/production-profile-verification.json')
if (!existsSync(verificationPath)) {
  throw new Error('Production verification report is missing. Run pnpm verify:production first.')
}
const verification = JSON.parse(readFileSync(verificationPath, 'utf8'))
if (verification.commit !== commit) {
  throw new Error('Production verification report does not match the current commit.')
}

const tracked = execFileSync('git', ['ls-tree', '-r', '--name-only', '-z', commit], { cwd: root })
  .toString('utf8')
  .split('\0')
  .filter(Boolean)
const temp = mkdtempSync(join(tmpdir(), 'kakisteps-submission-'))
const packageRoot = join(temp, 'kakisteps-sg')
const outDir = join(root, 'dist/submission')
const archive = join(outDir, `KakiSteps-SG-v${packageJson.version}-source-${shortCommit}.zip`)
const checksumPath = `${archive}.sha256`

try {
  const sourceTar = join(temp, 'source.tar')
  execFileSync(
    'git',
    ['archive', '--format=tar', '--prefix=kakisteps-sg/', '-o', sourceTar, commit],
    { cwd: root, stdio: 'inherit' }
  )
  execFileSync('tar', ['-xf', sourceTar, '-C', temp], { stdio: 'inherit' })
  rmSync(sourceTar)

  const sums = tracked
    .map((relative) => `${hashFile(join(packageRoot, relative))}  ${relative}`)
    .sort()
    .join('\n')
  writeFileSync(join(packageRoot, 'SOURCE_FILE_SHA256SUMS.txt'), `${sums}\n`)

  const manifest = {
    product: 'KakiSteps SG',
    version: packageJson.version,
    commit,
    branch: run('git', ['branch', '--show-current']),
    createdAt: new Date().toISOString(),
    trackedSourceFiles: tracked.length,
    productionRuntime: verification.productionRuntime,
    verification: verification.assertions,
    credentialsIncluded: false,
    excludedLocalState: [
      '.git',
      '.env and credentials',
      'node_modules',
      'SQLite databases',
      'WhatsApp auth state',
      'Playwright/test output',
      'local logs and caches'
    ]
  }
  writeFileSync(
    join(packageRoot, 'SUBMISSION_PACKAGE_MANIFEST.json'),
    `${JSON.stringify(manifest, null, 2)}\n`
  )
  writeFileSync(
    join(packageRoot, 'PRODUCTION_PROFILE_VERIFICATION.json'),
    `${JSON.stringify(verification, null, 2)}\n`
  )

  mkdirSync(outDir, { recursive: true })
  rmSync(archive, { force: true })
  execFileSync('zip', ['-qry', archive, basename(packageRoot)], { cwd: temp, stdio: 'inherit' })

  const entries = run('unzip', ['-Z1', archive]).split('\n')
  const forbidden = entries.filter((entry) =>
    /(?:^|\/)(?:\.git|node_modules|test-results|playwright-report|whatsapp-auth)(?:\/|$)|^kakisteps-sg\/(?:data|output)(?:\/|$)|\.sqlite(?:-(?:shm|wal))?$|(?:^|\/)\.env$/i.test(entry)
  )
  if (forbidden.length)
    throw new Error(`Forbidden local files found in archive: ${forbidden.join(', ')}`)

  const checksum = hashFile(archive)
  writeFileSync(checksumPath, `${checksum}  ${basename(archive)}\n`)
  const result = {
    archive,
    sha256: checksum,
    bytes: statSync(archive).size,
    sourceFiles: tracked.length,
    archiveEntries: entries.length,
    commit
  }
  writeFileSync(join(outDir, 'LATEST_SUBMISSION.json'), `${JSON.stringify(result, null, 2)}\n`)
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
} finally {
  rmSync(temp, { recursive: true, force: true })
}
