import { describe, it, expect } from 'vitest'
import { assertTestDatabase } from './assert-test-database.mjs'

const url = (database) => `postgresql://user:secret@db:5432/${database}`

describe('test database guard', () => {
  it('accepts the test database, with or without parameters', () => {
    expect(() => assertTestDatabase(url('guitar_planner_test'))).not.toThrow()
    expect(() => assertTestDatabase(url('guitar_planner_test?schema=public'))).not.toThrow()
  })

  it.each([
    url('guitar_planner'),
    url('guitar_planner_prod'),
    url('guitar_planner_test_copy'),
    url('other_test'),
    url(''),
    'not a url',
    undefined,
  ])('rejects %s', (candidate) => {
    expect(() => assertTestDatabase(candidate)).toThrow('Refusing to run')
  })

  it('never echoes the credentials', () => {
    expect(() => assertTestDatabase(url('guitar_planner'))).toThrow(/^(?!.*secret)/)
  })
})
