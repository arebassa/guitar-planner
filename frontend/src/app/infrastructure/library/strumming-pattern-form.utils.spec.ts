import { describe, it, expect } from 'vitest'
import { FormGroup } from '@angular/forms'
import {
  createStrummingPatternFormControls,
  extractStrummingPatternPayload,
} from './strumming-pattern-form.utils'

describe('extractStrummingPatternPayload', () => {
  it('drops the strokes left outside a grid that shrank', () => {
    const form = new FormGroup(createStrummingPatternFormControls())
    form.patchValue({
      name: 'x',
      bars: 1,
      pattern: [
        { beat: 15, stroke: 'down' },
        { beat: 16, stroke: 'up' },
      ],
    })
    expect(extractStrummingPatternPayload(form).pattern).toEqual([{ beat: 15, stroke: 'down' }])
  })
})
