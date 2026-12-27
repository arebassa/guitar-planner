import { overridesConflict, stateOf, withState, type OverrideField } from './config-overrides'

const NOTE_COUNT: OverrideField = {
  name: 'noteCount',
  label: 'x',
  kind: 'limit',
  min: 1,
  initial: 30,
}

describe('config overrides', () => {
  it('tells inherited, no limit and own value apart', () => {
    const none = withState({}, NOTE_COUNT, 'none', 20)
    const custom = withState(none, NOTE_COUNT, 'custom', 20)

    expect([none, custom, withState(custom, NOTE_COUNT, 'inherit', 20)]).toEqual([
      { noteCount: null },
      { noteCount: 20 },
      {},
    ])
    expect([stateOf({}, 'noteCount'), stateOf(none, 'noteCount')]).toEqual(['inherit', 'none'])
  })

  it('starts from the initial value when there is nothing to copy', () => {
    expect(withState({}, NOTE_COUNT, 'custom', null)).toEqual({ noteCount: 30 })
  })

  it('spots a fret range that ends before it starts, inherited end included', () => {
    expect(overridesConflict({ fretFrom: 0, fretTo: 5 }, { fretFrom: 7 })).toBe(
      'overrides.fret_conflict',
    )
    expect(overridesConflict({ fretFrom: 0, fretTo: 5 }, { fretTo: 12 })).toBeNull()
  })

  it('spots end conditions that cannot work', () => {
    expect([
      overridesConflict({ noteCount: null }, { endCondition: 'count' }),
      overridesConflict({}, { onTimeUp: 'stop' }),
      overridesConflict({ noteCount: 3 }, { endCondition: 'first', onTimeUp: 'stop' }),
      overridesConflict({ endCondition: 'time', onTimeUp: 'stop' }, { endCondition: 'free' }),
    ]).toEqual(['overrides.count_needs_limit', 'overrides.on_time_up_needs_time', null, null])
  })
})
