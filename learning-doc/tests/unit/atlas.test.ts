import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { atlasProjects, atlasTracks, projectByPath, projectBySlug } from '../../utils/atlas'

const ATLAS_DIR = fileURLToPath(new URL('../../content/atlas', import.meta.url))

interface Frontmatter {
  project: string
  track: string
  stack: string[]
  status: string
  compare?: string[]
}

const entries = readdirSync(ATLAS_DIR)
  .filter((f) => f.endsWith('.md'))
  .map((file) => {
    const text = readFileSync(join(ATLAS_DIR, file), 'utf8')
    const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)
    if (!m) throw new Error(`${file} has no frontmatter`)
    return { file, slug: file.replace(/\.md$/, ''), fm: parse(m[1]!) as Frontmatter }
  })

describe('atlas registry', () => {
  it('has unique slugs and paths', () => {
    const slugs = atlasProjects.map((p) => p.slug)
    const paths = atlasProjects.map((p) => p.path)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('only uses declared tracks', () => {
    const ids = new Set(atlasTracks.map((t) => t.id))
    for (const p of atlasProjects) expect(ids.has(p.track), p.path).toBe(true)
  })

  it('resolves projects by path and slug', () => {
    for (const p of atlasProjects) {
      expect(projectByPath(p.path)).toBe(p)
      expect(projectBySlug(p.slug)).toBe(p)
    }
  })

  it('points every compare entry at a project that exists', () => {
    const known = new Set(atlasProjects.map((p) => p.path.toLowerCase()))
    for (const p of atlasProjects) {
      for (const c of p.compare) expect(known.has(c.toLowerCase()), `${p.path} compares ${c}`).toBe(true)
    }
  })
})

describe('atlas registry against content/atlas frontmatter', () => {
  it('has exactly one content entry per registry slug', () => {
    expect(entries.map((e) => e.slug).sort()).toEqual(atlasProjects.map((p) => p.slug).sort())
  })

  for (const entry of entries) {
    describe(entry.file, () => {
      const project = atlasProjects.find((p) => p.slug === entry.slug)

      it('names the registry path as its project', () => {
        expect(project, `no registry entry for ${entry.slug}`).toBeDefined()
        expect(entry.fm.project).toBe(project?.path)
      })

      it('agrees on track, status, stack and compare', () => {
        expect(project).toBeDefined()
        if (!project) return
        expect(entry.fm.track).toBe(project.track)
        expect(entry.fm.status).toBe(project.status)
        expect(entry.fm.stack).toEqual(project.stack)
        expect(entry.fm.compare ?? []).toEqual(project.compare)
      })
    })
  }
})
