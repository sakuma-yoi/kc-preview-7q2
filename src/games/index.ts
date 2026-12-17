// 新しい脳トレを作ったら、ここと src/data/games.ts に登録する
// いったん外した脳トレ（お会計チャレンジ register・仲間はずれ探し oddone・海苔の切り絵 nori）は登録していない。コードは ./quiz.tsx・./nori.tsx に残してある

import type { ComponentType } from 'react'
import { Anagram, Memo, Pairs } from './board'
import { Diff } from './mirror'
import type { GameProps } from './common'
import { Change, Discount, Value } from './money'
import { Cups, Sweeper } from './puzzle'
import { Cube } from './cube'
import { BoxNet } from './boxnet'
import { Unshuffle } from './unshuffle'
import { Bento, Range } from './quiz'

export const GAME_COMPONENTS: Record<string, ComponentType<GameProps>> = {
  freezer: Bento,
  diff: Diff,
  pairs: Pairs,
  memo: Memo,
  range: Range,
  change: Change,
  discount: Discount,
  value: Value,
  anagram: Anagram,
  sweeper: Sweeper,
  cups: Cups,
  unshuffle: Unshuffle,
  boxnet: BoxNet,
  cube: Cube,
}
