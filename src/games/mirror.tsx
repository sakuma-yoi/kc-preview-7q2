// うらさがし（v1.18〜、v1.19 で「間違い探し」から改名）：冷凍庫の引き出しに入ったチーズなどの形。見本を回したものが並ぶ中から、1つだけ混ざった「裏返し」を選ぶ

import { useEffect, useMemo, useRef, useState } from 'react'
import { DIFF, PACE } from '../data/levels'
import { sfx } from '../lib/sfx'
import { randInt, shuffle } from '../lib/util'
import { Stage, useRounds, type GameProps, type Grade } from './common'

type Pt = [number, number]

const key = (cells: Pt[]) => {
  const minX = Math.min(...cells.map((c) => c[0]))
  const minY = Math.min(...cells.map((c) => c[1]))
  return cells
    .map(([x, y]) => [x - minX, y - minY])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map((c) => c.join(','))
    .join(' ')
}
const rot90 = (cells: Pt[]): Pt[] => cells.map(([x, y]) => [-y, x])
const mirror = (cells: Pt[]): Pt[] => cells.map(([x, y]) => [-x, y])
const rotations = (cells: Pt[]) => {
  const out = [cells]
  for (let i = 0; i < 3; i++) out.push(rot90(out[i]))
  return out.map(key)
}

/** 裏返しても、回せば元と同じになる形（左右対称など）。これは答えが作れないので出さない */
const isSymmetric = (cells: Pt[]) => {
  const own = new Set(rotations(cells))
  return rotations(mirror(cells)).some((k) => own.has(k))
}

const NB: Pt[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]

/** マスを n 個つないだ形を作る。細長すぎる形と、左右対称の形はさける */
function makeShape(n: number): Pt[] {
  for (;;) {
    const cells: Pt[] = [[0, 0]]
    const has = (x: number, y: number) => cells.some((c) => c[0] === x && c[1] === y)
    while (cells.length < n) {
      const [x, y] = cells[randInt(cells.length)]
      const [dx, dy] = NB[randInt(4)]
      if (!has(x + dx, y + dy)) cells.push([x + dx, y + dy])
    }
    const xs = cells.map((c) => c[0])
    const ys = cells.map((c) => c[1])
    const w = Math.max(...xs) - Math.min(...xs) + 1
    const h = Math.max(...ys) - Math.min(...ys) + 1
    if (Math.min(w, h) < 2 || Math.max(w, h) > 4) continue
    if (isSymmetric(cells)) continue
    return cells
  }
}

/** 形を、マスの外枠の真ん中が (0,0) になるように置く。r＝回しても枠に収まる半径 */
function center(cells: Pt[]) {
  const xs = cells.map((c) => c[0])
  const ys = cells.map((c) => c[1])
  const cx = (Math.min(...xs) + Math.max(...xs) + 1) / 2
  const cy = (Math.min(...ys) + Math.max(...ys) + 1) / 2
  const placed = cells.map(([x, y]) => [x - cx, y - cy] as Pt)
  const r = Math.max(...placed.flatMap(([x, y]) => [Math.hypot(x, y), Math.hypot(x + 1, y), Math.hypot(x, y + 1), Math.hypot(x + 1, y + 1)]))
  return { placed, r }
}

/** 選択肢の角度。step 度きざみで、なるべく0度（見本と同じ向き）の近くはさける（90度きざみで4つのときは0度も使う） */
function angles(count: number, step: number) {
  const all: number[] = []
  for (let a = 0; a < 360; a += step) all.push(a)
  const far = all.filter((a) => a >= 20 && a <= 340)
  return shuffle(far.length >= count ? far : all).slice(0, count)
}

/**
 * 図形の素材：いろいろな形に切れる食べ物。冷凍庫の引き出しに入っている見立て。
 * 1マスの中の飾りは、どれも上下左右に対称（1マスだけ見ても裏返しがわからないように）
 */
type Material = { id: 'cheese' | 'choco' | 'ice'; name: string }
export const MATERIALS: Material[] = [
  { id: 'cheese', name: 'チーズ' },
  { id: 'choco', name: '板チョコ' },
  { id: 'ice', name: '氷' },
]

/** マスどうしが接していない辺だけをつないだ輪郭 */
function outline(cells: Pt[]) {
  const has = (x: number, y: number) => cells.some((c) => Math.abs(c[0] - x) < 1e-6 && Math.abs(c[1] - y) < 1e-6)
  const segs: string[] = []
  for (const [x, y] of cells) {
    if (!has(x, y - 1)) segs.push(`M ${x} ${y} H ${x + 1}`)
    if (!has(x, y + 1)) segs.push(`M ${x} ${y + 1} H ${x + 1}`)
    if (!has(x - 1, y)) segs.push(`M ${x} ${y} V ${y + 1}`)
    if (!has(x + 1, y)) segs.push(`M ${x + 1} ${y} V ${y + 1}`)
  }
  return segs.join(' ')
}

function makeQuestion(level: number) {
  const lv = DIFF[level]
  const { placed, r } = center(makeShape(lv.cells))
  const turns = angles(lv.options, lv.step)
  const answer = randInt(lv.options)
  const options = turns.map((angle, i) => ({ angle, flipped: i === answer }))
  const material = MATERIALS[randInt(MATERIALS.length)]
  // チーズの穴の大きさ（マスごと。形といっしょに回る・裏返る）
  const holes = placed.map(() => 0.08 + Math.random() * 0.1)
  return { cells: placed, r, options, answer, material, holes }
}

type ShapeProps = { cells: Pt[]; r: number; material: Material; holes: number[]; angle?: number; flipped?: boolean; reveal?: boolean }

/** 図形。angle だけ回し、flipped なら裏返す。reveal で、裏返しが戻って見本と同じ向きになる */
function Shape({ cells, r, material, holes, angle = 0, flipped = false, reveal = false }: ShapeProps) {
  const pad = r * 1.08
  const transform = reveal ? 'rotate(0deg) scaleX(1)' : `rotate(${angle}deg) scaleX(${flipped ? -1 : 1})`
  const m = material.id
  return (
    <svg viewBox={`${-pad} ${-pad} ${pad * 2} ${pad * 2}`} aria-hidden="true">
      <g className={`mirror-shape m-${m} ${reveal ? 'revealing' : ''}`} style={{ transform }}>
        {/* かげ */}
        <g transform="translate(0.08 0.1)" className="mm-shadow">
          {cells.map(([x, y], i) => (
            <rect key={i} x={x - 0.01} y={y - 0.01} width={1.02} height={1.02} />
          ))}
        </g>
        {/* 本体（マスをすき間なくつなぐ） */}
        <g className="mm-body">
          {cells.map(([x, y], i) => (
            <rect key={i} x={x - 0.01} y={y - 0.01} width={1.02} height={1.02} />
          ))}
        </g>
        {/* マスごとの飾り（どれも上下左右に対称） */}
        {cells.map(([x, y], i) =>
          m === 'cheese' ? (
            <circle key={i} cx={x + 0.5} cy={y + 0.5} r={holes[i]} className="mm-deco" />
          ) : m === 'choco' ? (
            <rect key={i} x={x + 0.12} y={y + 0.12} width={0.76} height={0.76} rx={0.06} className="mm-deco" />
          ) : (
            <path key={i} d={`M ${x + 0.5} ${y + 0.3} L ${x + 0.7} ${y + 0.5} L ${x + 0.5} ${y + 0.7} L ${x + 0.3} ${y + 0.5} Z`} className="mm-deco" />
          ),
        )}
        <path d={outline(cells)} className="mm-edge" />
      </g>
    </svg>
  )
}

export function Diff({ onDone }: GameProps) {
  const r = useRounds(5, onDone, PACE.diff, DIFF.length)
  const q = useMemo(() => makeQuestion(r.level), [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const [wrong, setWrong] = useState<number | null>(null)
  const [over, setOver] = useState(false)
  const [reveal, setReveal] = useState(false)
  const started = useRef(performance.now())
  useEffect(() => {
    setWrong(null)
    setOver(false)
    setReveal(false)
    started.current = performance.now()
  }, [q])

  const choose = (i: number) => {
    if (over || i === wrong) return
    const base = Math.round(100 / r.total)
    if (i === q.answer) {
      // 1回目で時間内なら◎、時間をこえたら○、2回目なら△
      const sec = (performance.now() - started.current) / 1000
      const grade: Grade = wrong !== null ? 'fair' : sec <= DIFF[r.level].fastSec ? 'great' : 'good'
      finish(grade === 'great' ? base : grade === 'good' ? Math.round(base * 0.75) : Math.round(base * 0.4), grade)
    } else if (wrong === null) {
      // 1回目のまちがいは、もう1回選べる
      setWrong(i)
      sfx('ng')
    } else {
      setWrong(i)
      finish(0, 'bad')
    }
  }

  const finish = (points: number, grade: Grade) => {
    setOver(true)
    // 少しおいてから、裏返しの形を戻して見本と重ねる
    window.setTimeout(() => setReveal(true), 500)
    r.answer(points, grade, 3000, [])
  }

  return (
    <Stage
      r={r}
      question={`引き出しの${q.material.name}は、見本を回したものです。1つだけ「裏返し」が混ざっています。どれ？`}
      coach="見本をくるっと回した形が並んでいます。回しても見本と重ならない、裏返しの形を1つ見つけてタップしてください"
    >
      <div className="mirror-target drawer">
        <span className="drawer-handle" aria-hidden="true" />
        <p className="grid-label">見本の{q.material.name}</p>
        <Shape cells={q.cells} r={q.r} material={q.material} holes={q.holes} />
      </div>
      <div className={`mirror-opts n${q.options.length}`}>
        {q.options.map((o, i) => (
          <button
            key={i}
            className={`mirror-opt drawer ${over && i === q.answer ? 'right' : ''} ${i === wrong ? 'wrong' : ''}`}
            onClick={() => choose(i)}
            disabled={over || i === wrong}
            aria-label={`${i + 1}番の形`}
          >
            <Shape cells={q.cells} r={q.r} material={q.material} holes={q.holes} angle={o.angle} flipped={o.flipped} reveal={reveal && i === q.answer} />
          </button>
        ))}
      </div>
      <p className="hud mirror-hud">{wrong !== null && !over ? 'もう1回選べます' : ' '}</p>
    </Stage>
  )
}
