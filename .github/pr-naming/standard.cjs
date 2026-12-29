'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')

const types = new Set('feat fix docs refactor perf ci build chore test style revert'.split(' '))
const files = ['README.md', 'VERSION', 'fixtures.json', 'standard.cjs']
const manifest = 'SHA256SUMS'

function valid(field, value, extra) {
  if (field === 'branch') {
    if (value.endsWith('.lock')) return false
    if (/^release\/v\d+\.\d+\.\d+$/.test(value)) return true
    const match = /^([a-z][a-z0-9-]*)\/[a-z0-9]+(?:[._-][a-z0-9]+)*$/.exec(value)
    return !!match && (types.has(match[1]) || extra.has(match[1]))
  }
  const match = /^([a-z][a-z0-9-]*)(?:\([\w@./-]+(?:, ?[\w@./-]+)*\))?!?: (\S.*)$/.exec(value)
  return !!match && value === value.trimEnd() && !/[\x00-\x1f\x7f]/.test(value) &&
    (types.has(match[1]) || extra.has(match[1]))
}

function fail(message, status = 1) {
  throw { message, status }
}

function validate(branch, title, extra = new Set()) {
  if (branch !== undefined && !valid('branch', branch, extra)) return 'Expected type/topic or release/vX.Y.Z'
  if (title !== undefined && !valid('title', title, extra)) return 'Expected type(scope): summary or type: summary'
  if (branch?.startsWith('release/') && title !== undefined &&
      title !== 'chore(release): prepare ' + branch.slice(8)) return 'Expected chore(release): prepare with the branch version'
}

function check(args) {
  const values = new Map()
  const extra = new Set()
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i], value = args[i + 1]
    if (value === undefined) fail('Missing option value', 2)
    if (flag === '--type' && /^[a-z][a-z0-9-]*$/.test(value) && value !== 'release') {
      extra.add(value)
    } else if (['--branch', '--title'].includes(flag) && !values.has(flag)) {
      values.set(flag, value)
    } else fail('Invalid or duplicate option', 2)
  }
  if (!values.size) fail('Supply --branch or --title', 2)
  const error = validate(values.get('--branch'), values.get('--title'), extra)
  if (error) fail(error)
}

function read(dir, name) {
  const file = path.join(dir, name)
  const stat = fs.lstatSync(file, { throwIfNoEntry: false })
  if (!stat?.isFile() || stat.nlink !== 1) fail('Missing or unsafe snapshot file')
  return fs.readFileSync(file)
}

function integrity(dir) {
  const expected = files.map(name => createHash('sha256').update(read(dir, name)).digest('hex') + '  ' + name + '\n').join('')
  if (!read(dir, manifest).equals(Buffer.from(expected))) fail('Checksum mismatch')
}

function snapshot(command, dir) {
  if (!dir) fail('Supply a dedicated directory', 2)
  if (command === 'sync') fs.mkdirSync(dir, { recursive: true })
  if (!fs.lstatSync(dir, { throwIfNoEntry: false })?.isDirectory()) fail('Expected a snapshot directory')
  const entries = fs.readdirSync(dir)
  const names = [...files, manifest]
  if (command === 'sync') {
    if (fs.realpathSync(dir) === fs.realpathSync(__dirname)) fail('Choose a separate destination', 2)
    if (entries.length) {
      if (entries.length !== names.length) fail('Expected an empty directory or intact snapshot')
      integrity(dir)
    }
    const target = path.resolve(dir)
    const stage = fs.mkdtempSync(path.join(path.dirname(target), '.naming-stage-'))
    const next = path.join(stage, 'next')
    const previous = path.join(stage, 'previous')
    try {
      fs.mkdirSync(next)
      for (const name of names) fs.writeFileSync(path.join(next, name), read(__dirname, name))
      snapshot('verify', next)
      fs.renameSync(target, previous)
      try {
        fs.renameSync(next, target)
      } catch (error) {
        fs.renameSync(previous, target)
        throw error
      }
    } finally {
      if (!fs.existsSync(previous)) fs.rmSync(stage, { recursive: true, force: true })
    }
    fs.rmSync(stage, { recursive: true })
  }
  if (fs.readdirSync(dir).length !== names.length ||
      names.some(name => !read(dir, name).equals(read(__dirname, name)))) fail('Snapshot differs from trusted source')
}

function test() {
  const fixtures = JSON.parse(read(__dirname, 'fixtures.json'))
  for (const field of ['branch', 'title', 'pair']) {
    for (const result of ['pass', 'fail']) {
      const cases = fixtures[field][result]
      if (!Array.isArray(cases) || !cases.length) fail('Missing fixtures')
      for (const value of cases) {
        const error = field === 'pair' ? validate(...value) :
          field === 'branch' ? validate(value) : validate(undefined, value)
        if (!!error !== (result === 'fail')) fail('Unexpected ' + field + ' fixture result')
      }
    }
  }
}

function run([command, ...args]) {
  if (command === 'check') return check(args)
  if (command === 'test' && !args.length) {
    integrity(__dirname)
    return test()
  }
  if ((command === 'verify' && args.length <= 1) || (command === 'sync' && args.length === 1)) {
    integrity(__dirname)
    if (args.length) snapshot(command, args[0])
    return
  }
  fail('Use check, test, sync <directory> or verify [directory]', 2)
}

try {
  run(process.argv.slice(2))
  console.error('PR naming standard passed')
} catch (error) {
  console.error(error.status ? error.message : error.code ? 'File operation failed' : 'Invalid fixture data')
  process.exitCode = error.status || (error.code ? 2 : 1)
}
