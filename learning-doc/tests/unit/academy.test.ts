import { describe, expect, it } from 'vitest'
import {
  academyCourses,
  academyDisciplines,
  courseById,
  formatSegment,
  parseLessonPath,
} from '../../utils/academy'

describe('parseLessonPath', () => {
  it('splits a lesson path into course, group, lesson and order', () => {
    expect(parseLessonPath('/courses/rust/part_1/lesson_12')).toEqual({
      course: 'rust',
      group: 'part_1',
      lesson: 'lesson_12',
      order: 12,
    })
  })

  it('has an empty group for a course-level lesson and order 0 without digits', () => {
    expect(parseLessonPath('courses/golang/intro')).toEqual({
      course: 'golang',
      group: '',
      lesson: 'intro',
      order: 0,
    })
  })

  it('keeps nested groups joined and rebuilds the same path', () => {
    const path = '/courses/docker/a/b/lesson_3'
    const ref = parseLessonPath(path)
    expect(ref?.group).toBe('a/b')
    expect(`/courses/${ref?.course}/${ref?.group}/${ref?.lesson}`).toBe(path)
  })

  it('rejects paths outside /courses or too short', () => {
    expect(parseLessonPath('/atlas/foo/bar')).toBeNull()
    expect(parseLessonPath('/courses/rust')).toBeNull()
  })
})

describe('academy registry', () => {
  it('has unique course ids, each in a declared discipline', () => {
    const ids = academyCourses.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    const disciplines = new Set(academyDisciplines.map((d) => d.id))
    for (const c of academyCourses) expect(disciplines.has(c.discipline), c.id).toBe(true)
  })

  it('looks courses up by id', () => {
    for (const c of academyCourses) expect(courseById(c.id)).toBe(c)
    expect(courseById('nope')).toBeUndefined()
  })

  it('formats path segments for display', () => {
    expect(formatSegment('lesson_one')).toBe('Lesson One')
    expect(formatSegment('getting-started')).toBe('Getting Started')
  })
})
