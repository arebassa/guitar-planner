import { describe, it, expect } from 'vitest'
import { VariationListComponent } from './variation-list.component'
import type { MetronomePreset } from '../../domain/metronome-preset'

const PRESET: MetronomePreset = {
  id: 'mp-1',
  name: 'Click básico',
  mode: 'basic',
  timeSignature: '4/4',
  beats: [],
  rampEnabled: false,
  rampMode: null,
  rampOffsetBpm: null,
  startBpm: null,
  maxBpm: null,
  rampTrigger: null,
  rampInterval: null,
  rampIncrementBpm: null,
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
}

describe('VariationListComponent', () => {
  describe('presetName', () => {
    it('returns null when the id is null', () => {
      const comp = new VariationListComponent()
      comp.metronomePresets = [PRESET]
      expect(comp.presetName(null)).toBeNull()
    })

    it('returns null when the id does not match any loaded preset', () => {
      const comp = new VariationListComponent()
      comp.metronomePresets = [PRESET]
      expect(comp.presetName('missing')).toBeNull()
    })

    it('returns the preset name when the id matches', () => {
      const comp = new VariationListComponent()
      comp.metronomePresets = [PRESET]
      expect(comp.presetName('mp-1')).toBe('Click básico')
    })
  })
})
