// 箱の展開図（v1.20〜、海苔の切り絵と入れかえ）：商品の絵が描かれた箱を見て、組み立てるとその箱になる展開図を選ぶ

import { useEffect, useMemo, useRef, useState } from 'react'
import catalog from '#catalog'
import type { Product } from '../data/products'
import { BOXNET, PACE } from '../data/levels'
import { randInt, shuffle } from '../lib/util'
import { Stage, useRounds, type GameProps, type Grade } from './common'

/* ---------- 立方体の向きの計算 ---------- */

type V = [number, number, number]
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const neg = (a: V): V => [-a[0], -a[1], -a[2]]
const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const eq = (a: V, b: V) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
const vk = (v: V) => v.join(',')

const AXES: V[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
]
/** n に垂直な4つの向き */
const tangents = (n: V) => AXES.filter((a) => !eq(a, n) && !eq(a, neg(n)))

/** 箱の面：p＝描く商品（goods の番号）、up＝絵の上の向き */
type Face = { p: number; up: V }
/** 箱：外向きの向き（"x,y,z"）ごとの面 */
type Box = Map<string, Face>

/** 回転（3×3の行列を、向きを変える関数として持つ）。箱の向きは全部で24通り */
type Rot = (v: V) => V
const ROTS: Rot[] = (() => {
  const rx: Rot = ([x, y, z]) => [x, -z, y]
  const ry: Rot = ([x, y, z]) => [z, y, -x]
  const key = (f: Rot) => [f([1, 0, 0]), f([0, 1, 0]), f([0, 0, 1])].map(vk).join(';')
  const out: Rot[] = [(v) => v]
  const seen = new Set([key(out[0])])
  for (let i = 0; i < out.length; i++)
    for (const g of [rx, ry]) {
      const f = out[i]
      const h: Rot = (v) => g(f(v))
      const k = key(h)
      if (!seen.has(k)) (seen.add(k), out.push(h))
    }
  return out
})()

/* ---------- 展開図 ---------- */

type Cell = [number, number]
/** 展開図のマス：x・y＝場所、p＝商品、a＝絵の向き（0・90・180・270度、右回り） */
type NetCell = { x: number; y: number; p: number; a: number }
type Net = NetCell[]

/** マスごとの向き：n＝外向き、u＝画面の上にあたる向き、r＝画面の右にあたる向き */
type Frame = { n: V; u: V; r: V }

/**
 * 展開図を折って、マスごとに箱のどの向きの面になるかを決める。
 * 右のマスへ折ると、その面は今の右の向きになり、右は今の内向きになる（上・下・左も同じように）
 */
function roll(cells: Cell[], root: Frame): (Frame | null)[] {
  const out: (Frame | null)[] = cells.map(() => null)
  out[0] = root
  const queue = [0]
  while (queue.length) {
    const i = queue.shift()!
    const f = out[i]!
    const [x, y] = cells[i]
    const next: [number, number, Frame][] = [
      [x + 1, y, { n: f.r, u: f.u, r: neg(f.n) }],
      [x - 1, y, { n: neg(f.r), u: f.u, r: f.n }],
      [x, y - 1, { n: f.u, u: neg(f.n), r: f.r }],
      [x, y + 1, { n: neg(f.u), u: f.n, r: f.r }],
    ]
    for (const [nx, ny, nf] of next) {
      const j = cells.findIndex((c) => c[0] === nx && c[1] === ny)
      if (j >= 0 && !out[j]) {
        out[j] = nf
        queue.push(j)
      }
    }
  }
  return out
}

/** 6マスの形のうち、折ると箱になるもの（横4マス・縦3マスまで）。はじめに1回だけ数え上げる */
const SHAPES: Cell[][] = (() => {
  const norm = (cs: Cell[]): Cell[] => {
    const mx = Math.min(...cs.map((c) => c[0]))
    const my = Math.min(...cs.map((c) => c[1]))
    return cs.map(([x, y]) => [x - mx, y - my] as Cell).sort((a, b) => a[1] - b[1] || a[0] - b[0])
  }
  const key = (cs: Cell[]) => cs.map((c) => c.join(',')).join(' ')
  let level = new Map<string, Cell[]>([[key([[0, 0]]), [[0, 0]]]])
  for (let size = 1; size < 6; size++) {
    const next = new Map<string, Cell[]>()
    for (const cs of level.values())
      for (const [x, y] of cs)
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          if (cs.some((c) => c[0] === x + dx && c[1] === y + dy)) continue
          const n = norm([...cs, [x + dx, y + dy]])
          next.set(key(n), n)
        }
    level = next
  }
  const root: Frame = { n: [0, 0, 1], u: [0, 1, 0], r: [1, 0, 0] }
  return [...level.values()].filter((cs) => {
    const w = Math.max(...cs.map((c) => c[0])) + 1
    const h = Math.max(...cs.map((c) => c[1])) + 1
    if (w > 4 || h > 3) return false
    const fr = roll(cs, root)
    return new Set(fr.map((f) => vk(f!.n))).size === 6
  })
})()

/** 絵の上の向き → 展開図のマスでの向き（度） */
const angleOf = (up: V, f: Frame) => (eq(up, f.u) ? 0 : eq(up, f.r) ? 90 : eq(up, neg(f.u)) ? 180 : 270)
/** 展開図のマスでの向き（度） → 絵の上の向き */
const upOf = (a: number, f: Frame): V => (a === 0 ? f.u : a === 90 ? f.r : a === 180 ? neg(f.u) : neg(f.r))

/** 箱を、形 shape・いちばん初めのマスの向き root で開く */
function unfold(box: Box, shape: Cell[], root: Frame): Net {
  const fr = roll(shape, root)
  return shape.map(([x, y], i) => {
    const f = fr[i]!
    const face = box.get(vk(f.n))!
    return { x, y, p: face.p, a: angleOf(face.up, f) }
  })
}

/** 展開図を折って箱にする（向きはどれでもよい） */
function fold(net: Net): Box {
  const fr = roll(
    net.map((c) => [c.x, c.y]),
    { n: [0, 0, 1], u: [0, 1, 0], r: [1, 0, 0] },
  )
  return new Map(net.map((c, i) => [vk(fr[i]!.n), { p: c.p, up: upOf(c.a, fr[i]!) }]))
}

/** 見えている3面（上・左前・右前）。right・down＝外から見たときの右と下 */
const VIEW: { n: V; right: V; down: V }[] = [
  { n: [0, 1, 0], right: [1, 0, 0], down: [0, 0, 1] },
  { n: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] },
  { n: [1, 0, 0], right: [0, 0, -1], down: [0, -1, 0] },
]

/** 折った箱を回すと、見えている3面が見本と同じになるか */
function looksSame(b: Box, target: Box) {
  return ROTS.some((rot) => {
    const turned = new Map([...b].map(([k, f]) => [vk(rot(k.split(',').map(Number) as V)), { p: f.p, up: rot(f.up) }]))
    return VIEW.every((v) => {
      const a = turned.get(vk(v.n))!
      const t = target.get(vk(v.n))!
      return a.p === t.p && eq(a.up, t.up)
    })
  })
}

const randomFrame = (): Frame => {
  const n = AXES[randInt(6)]
  const ts = tangents(n)
  const u = ts[randInt(4)]
  return { n, u, r: cross(u, n) }
}
const netKey = (net: Net) =>
  net
    .map((c) => `${c.x},${c.y},${c.p},${c.a}`)
    .sort()
    .join(' ')

/** まちがいの展開図を作る：2つの面を入れかえる（swap）か、1つの面の絵の向きを変える（rotate） */
function mutate(net: Net, kind: 'swap' | 'rotate'): Net {
  const x = net.map((c) => ({ ...c }))
  if (kind === 'swap') {
    const [i, j] = shuffle([...x.keys()]).slice(0, 2)
    const t = { p: x[i].p, a: x[i].a }
    x[i].p = x[j].p
    x[i].a = x[j].a
    x[j].p = t.p
    x[j].a = t.a
  } else {
    const c = x[randInt(x.length)]
    c.a = (c.a + 90 * (1 + randInt(3))) % 360
  }
  return x
}

function makeQuestion(level: number) {
  const lv = BOXNET[level]
  for (;;) {
    const box: Box = new Map(shuffle(AXES).map((n, i) => [vk(n), { p: i, up: tangents(n)[randInt(4)] }]))
    const shape = SHAPES[randInt(SHAPES.length)]
    const right = unfold(box, shape, randomFrame())
    const seen = new Set([netKey(right)])
    const wrong: Net[] = []
    for (let n = 0; n < 200 && wrong.length < lv.options - 1; n++) {
      // 形をそろえるレベルは正解と同じ形から、そろえないレベルはほかの形で開いたものから作る
      const base = lv.mixed ? unfold(box, SHAPES[randInt(SHAPES.length)], randomFrame()) : right
      const x = mutate(base, lv.kinds[randInt(lv.kinds.length)])
      const k = netKey(x)
      if (seen.has(k) || looksSame(fold(x), box)) continue
      seen.add(k)
      wrong.push(x)
    }
    if (wrong.length < lv.options - 1) continue
    const options = shuffle([right, ...wrong])
    return { box, options, answer: options.indexOf(right) }
  }
}

/* ---------- 絵 ---------- */

/** 面の色（商品ごと）。色でも見分けられるように、はっきりした色にする */
const FACE_COLOR = ['#f2c14e', '#5cb85c', '#4a90d9', '#e8644a', '#9b6dd6', '#3fb5a8']

/** 面1枚（0〜1の正方形）。上の辺に帯を描いて、絵の向きがわかるようにする */
function FaceArt({ p, a, goods, clip }: { p: number; a: number; goods: Product[]; clip: string }) {
  const g = goods[p]
  const url = catalog.icons[g.id] ?? catalog.images[g.id]
  return (
    <>
      <rect x={0.03} y={0.03} width={0.94} height={0.94} rx={0.1} fill={FACE_COLOR[p]} />
      <g transform={`rotate(${a} 0.5 0.5)`}>
        <rect x={0.14} y={0.24} width={0.72} height={0.62} rx={0.1} fill="#fff" />
        {/* 上の帯（箱のふたの側） */}
        <rect x={0.14} y={0.1} width={0.72} height={0.1} rx={0.05} fill="#fff" opacity={0.85} />
        {url ? (
          <image href={url} x={0.2} y={0.29} width={0.6} height={0.52} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} />
        ) : (
          <text x={0.5} y={0.56} fontSize={0.42} textAnchor="middle" dominantBaseline="central">
            {g.icon}
          </text>
        )}
      </g>
    </>
  )
}

function ClipDef({ id }: { id: string }) {
  return (
    <defs>
      <clipPath id={id} clipPathUnits="userSpaceOnUse">
        <rect x={0.2} y={0.29} width={0.6} height={0.52} rx={0.08} />
      </clipPath>
    </defs>
  )
}

/** 斜め上から見た図（等角投影） */
const proj = (v: V): [number, number] => [(v[0] - v[2]) * 0.866, (v[0] + v[2]) * 0.5 - v[1]]

/** 見本の箱（見えている3面） */
function BoxView({ box, goods, id }: { box: Box; goods: Product[]; id: string }) {
  return (
    <svg className="boxnet-box" viewBox="-2 -2.2 4 4.4" aria-hidden="true">
      <ClipDef id={id} />
      {VIEW.map((v) => {
        const face = box.get(vk(v.n))!
        // 面の左上の角と、右・下の向き（大きさ2）を図の上に写す
        const [ox, oy] = proj(add(add(v.n, neg(v.right)), neg(v.down)))
        const [ax, ay] = proj(mul(v.right, 2))
        const [bx, by] = proj(mul(v.down, 2))
        const a = angleOf(face.up, { n: v.n, u: neg(v.down), r: v.right })
        return (
          <g key={vk(v.n)} transform={`matrix(${ax} ${ay} ${bx} ${by} ${ox} ${oy})`}>
            <rect x={0} y={0} width={1} height={1} className="boxnet-face" />
            <FaceArt p={face.p} a={a} goods={goods} clip={id} />
          </g>
        )
      })}
    </svg>
  )
}

/** 展開図 */
function NetView({ net, goods, id }: { net: Net; goods: Product[]; id: string }) {
  const w = Math.max(...net.map((c) => c.x)) + 1
  const h = Math.max(...net.map((c) => c.y)) + 1
  return (
    <svg viewBox={`-0.1 -0.1 ${w + 0.2} ${h + 0.2}`} aria-hidden="true">
      <ClipDef id={id} />
      {net.map((c) => (
        <g key={`${c.x},${c.y}`} transform={`translate(${c.x} ${c.y})`}>
          <rect x={0} y={0} width={1} height={1} className="boxnet-cell" />
          <FaceArt p={c.p} a={c.a} goods={goods} clip={id} />
        </g>
      ))}
    </svg>
  )
}

/* ---------- ゲーム ---------- */

export function BoxNet({ products, onDone }: GameProps) {
  const r = useRounds(5, onDone, PACE.boxnet, BOXNET.length)
  const q = useMemo(() => {
    const pool = shuffle(products)
    const goods = Array.from({ length: 6 }, (_, i) => pool[i % pool.length])
    return { ...makeQuestion(r.level), goods }
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => r.see([...new Set(q.goods.map((p) => p.id))]), [q]) // eslint-disable-line react-hooks/exhaustive-deps
  const [picked, setPicked] = useState<number | null>(null)
  const started = useRef(performance.now())
  useEffect(() => {
    setPicked(null)
    started.current = performance.now()
  }, [q])

  const choose = (i: number) => {
    if (picked !== null) return
    setPicked(i)
    const sec = (performance.now() - started.current) / 1000
    // 正解で早ければ◎、時間がかかれば○、まちがいは✕
    const grade: Grade = i === q.answer ? (sec <= BOXNET[r.level].fastSec ? 'great' : 'good') : 'bad'
    const base = Math.round(100 / r.total)
    r.answer(grade === 'great' ? base : grade === 'good' ? Math.round(base * 0.75) : 0, grade, 3000)
  }

  return (
    <Stage
      r={r}
      question="組み立てると、この箱になる展開図はどれ？"
      coach="展開図を頭の中で折って、箱にしてみましょう。となりあう面と、絵の向き（白い帯がふたの側）がそろっているものを選んでください"
    >
      <div className="boxnet-target">
        <BoxView box={q.box} goods={q.goods} id={`bt${r.round}`} />
      </div>
      <div className={`boxnet-opts n${q.options.length}`}>
        {q.options.map((net, i) => (
          <button
            key={i}
            className={`boxnet-opt ${picked !== null && i === q.answer ? 'right' : ''} ${picked === i && i !== q.answer ? 'wrong' : ''}`}
            onClick={() => choose(i)}
            disabled={picked !== null}
            aria-label={`${i + 1}番の展開図`}
          >
            <NetView net={net} goods={q.goods} id={`bo${r.round}-${i}`} />
          </button>
        ))}
      </div>
    </Stage>
  )
}
