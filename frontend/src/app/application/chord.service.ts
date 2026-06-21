import { Injectable } from '@angular/core'
import type { Chord } from '../domain/chord.js'

const COMMON_CHORDS: Chord[] = [
  'Am',
  'Am7',
  'Am9',
  'Amaj7',
  'A',
  'A7',
  'A9',
  'Asus2',
  'Asus4',
  'Bm',
  'Bm7',
  'Bmaj7',
  'B',
  'B7',
  'C',
  'C7',
  'C9',
  'Cmaj7',
  'Csus2',
  'Csus4',
  'Dm',
  'Dm7',
  'Dmaj7',
  'D',
  'D7',
  'D9',
  'Dsus2',
  'Dsus4',
  'Em',
  'Em7',
  'Emaj7',
  'E',
  'E7',
  'E9',
  'F',
  'F7',
  'Fmaj7',
  'Gm',
  'Gm7',
  'G',
  'G7',
  'G9',
  'Gmaj7',
  'Gsus2',
  'Gsus4',
].map((name) => ({ id: name.toLowerCase().replace(/[^a-z0-9]/g, '_'), name }))

@Injectable({ providedIn: 'root' })
export class ChordService {
  search(query: string): Chord[] {
    if (!query) return COMMON_CHORDS.slice(0, 10)
    const q = query.toLowerCase()
    return COMMON_CHORDS.filter((c) => c.name.toLowerCase().includes(q))
  }
}
