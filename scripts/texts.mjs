// アプリに出てくる文章を取り出す・直した文章をソースにもどす
//
//   node scripts/texts.mjs extract [出力.json]   … 文章の一覧（JSON）を作る
//   node scripts/texts.mjs apply 直した文章.json  … [{ key, before, after }] の after をソースに書きもどす
//
// 対象：画面の文章・脳トレの説明・お知らせ・商品の文章・アプリ名（src/brand*.json）
// 対象外：読み上げ用の文章（aria-label・alt）、プログラムの中で目印に使っている言葉（ジャンル名・種類・カテゴリ名など）
// key は「ファイル#その中で何番目の文章か」。文章を直してもならびは変わらないので、そのまま使える
// 数字や名前が入るところは〔1〕〔2〕…の目印にしている（直すときも残す）

import fs from 'node:fs'
import path from 'node:path'
import { parse } from '@babel/parser'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
/** ひらがな・カタカナ・漢字が入っている文章だけを対象にする */
const JA = /[぀-ヿ㐀-鿿]/
/** 目印に使っている言葉（ここで変えるとプログラムが動かなくなるので出さない） */
const KEYWORDS = new Set(['ごはん', 'おかず', '麺', '軽食', 'デザート', 'やさい', 'くだもの', '冷凍', 'チルド', '記憶', '計算', '観察', '言葉', 'すべて'])
/** この名前の項目に入っている言葉も目印なので出さない */
const SKIP_PROPS = new Set(['genre', 'type', 'category', 'kind', 'unit', 'id', 'genres'])
/** 読み上げ用・見た目用の属性 */
const SKIP_ATTRS = new Set(['aria-label', 'alt', 'className', 'key', 'role'])

/** ファイルから、どの画面の文章か */
const PLACE_BY_FILE = {
  'src/App.tsx': '全体（上の帯・下のタブ）',
  'src/screens/Home.tsx': 'ホーム',
  'src/screens/Games.tsx': '脳トレの一覧',
  'src/screens/Play.tsx': '脳トレのはじめと結果',
  'src/screens/Zukan.tsx': '図鑑',
  'src/screens/Coupon.tsx': 'クーポン',
  'src/screens/Settings.tsx': '設定',
  'src/components/ProductDetail.tsx': '商品の詳しい画面',
  'src/components/AgeChart.tsx': '脳年齢グラフ',
  'src/data/games.ts': '脳トレの名前と遊び方',
  'src/data/config.ts': 'くじ・クーポン・ごほうび',
  'src/data/shelves.ts': '買い物リスト暗記の売り場',
  'src/data/value.ts': '損得勘定',
  'src/store.ts': 'お知らせ（ごほうびなど）',
  'src/games/common.tsx': '脳トレ共通',
  'src/games/money.tsx': '脳トレ：お釣りマスター',
  'src/games/cube.tsx': '脳トレ：フローズンキューブ',
  'src/games/mirror.tsx': '脳トレ：うらさがし',
  'src/games/boxnet.tsx': '脳トレ：箱の展開図',
  'src/components/Referral.tsx': 'お友達紹介',
  'src/lib/date.ts': '日付・曜日の表示',
  'src/lib/util.ts': '値段・時間の表示',
  'src/catalog/private.ts': '商品（本物・公開しない）',
  'src/catalog/sample.ts': '商品（仮・公開版）',
  'src/brand.json': 'アプリ名とあいさつ（公開版）',
  'src/brand.private.json': 'アプリ名とあいさつ（本物・公開しない）',
}
/** 関数の名前から、どの脳トレの文章か */
const GAME_BY_FUNC = {
  Bento: 'お弁当の具材記憶', BentoBox: 'お弁当の具材記憶', Register: 'お会計チャレンジ', Range: 'レンジ時間の計算', OddOne: '仲間はずれ探し',
  Diff: 'うらさがし', DiffRound: 'うらさがし', Pairs: '商品神経衰弱', PairsRound: '商品神経衰弱', Memo: '買い物リスト暗記', MemoRound: '買い物リスト暗記',
  Anagram: '商品名シャッフル', AnagramRound: '商品名シャッフル', Change: 'お釣りマスター', Discount: '割引計算', Value: '損得勘定',
  Sweeper: '霜とりスイーパー', Cups: '計量カップ', moveLabel: '計量カップ', Unshuffle: '逆算シャッフル', Nori: '海苔の切り絵', HowToFold: '海苔の切り絵', BoxNet: '箱の展開図', Cube: 'フローズンキューブ',
}
/** 項目の名前を、わかりやすい言葉に */
const LABELS = {
  name: '名前', shortName: '呼び名', copy: 'ひとこと', desc: '説明', amount: '内容量', cook: '調理方法', summary: 'ひとこと説明', rule: '遊び方',
  label: 'ラベル', targetLabel: '使える商品', text: '文章', generic: '売り場の一般の商品', title: '見出し', note: '注意書き',
}
/** 本物の商品の表（private.ts の rows）の列 */
const ROW_COLS = ['', '商品名', '呼び名', '絵文字', 'ジャンル', '内容量', '値段', '説明', '楽天']

function listFiles() {
  const out = []
  const walk = (d) => {
    for (const f of fs.readdirSync(path.join(ROOT, d))) {
      const p = path.join(d, f)
      if (fs.statSync(path.join(ROOT, p)).isDirectory()) {
        if (!['assets', 'fonts'].includes(f)) walk(p)
      } else if (/\.(ts|tsx)$/.test(f) && !f.endsWith('.d.ts')) out.push(p.split(path.sep).join('/'))
    }
  }
  walk('src')
  return out.sort()
}

const clean = (s) => s.replace(/\s+/g, ' ').trim()

/** 子どもの節 */
function children(n) {
  const out = []
  for (const k of Object.keys(n)) {
    if (['parent', 'loc', 'start', 'end', 'extra', 'leadingComments', 'trailingComments', 'innerComments'].includes(k)) continue
    const v = n[k]
    if (Array.isArray(v)) v.forEach((x) => x && typeof x.type === 'string' && out.push(x))
    else if (v && typeof v.type === 'string') out.push(v)
  }
  return out
}

/** JSX の要素の中身を、だいたいの見た目の文章にする（{…} は式） */
function jsxContext(el, src) {
  const parts = []
  const visit = (n) => {
    if (n.type === 'JSXText') parts.push(n.value)
    else if (n.type === 'JSXExpressionContainer') {
      const e = n.expression
      if (!e || e.type === 'JSXEmptyExpression') return
      parts.push(e.type === 'StringLiteral' ? e.value : '{…}')
    } else if (n.type === 'JSXElement') {
      if (n.openingElement.selfClosing) {
        if (src.slice(n.openingElement.name.start, n.openingElement.name.end) === 'br') parts.push(' / ')
      } else n.children.forEach(visit)
    } else if (n.type === 'JSXFragment') n.children.forEach(visit)
  }
  el.children.forEach(visit)
  return clean(parts.join(''))
}

function nearestName(node) {
  for (let n = node; n; n = n.parent) {
    if ((n.type === 'FunctionDeclaration' || n.type === 'VariableDeclarator') && n.id && n.id.type === 'Identifier' && /^[A-Z]|moveLabel/.test(n.id.name)) return n.id.name
  }
  return ''
}

/** JSX の文字の見え方（React と同じ：改行をふくむ空白は消え、行は1つの空白でつながる） */
function jsxClean(raw) {
  const lines = raw.split(/\r\n|\n|\r/)
  let last = 0
  lines.forEach((l, i) => /[^ \t]/.test(l) && (last = i))
  let out = ''
  lines.forEach((line, i) => {
    let t = line.replace(/\t/g, ' ')
    if (i !== 0) t = t.replace(/^[ ]+/, '')
    if (i !== lines.length - 1) t = t.replace(/[ ]+$/, '')
    if (t) {
      if (i !== last) t += ' '
      out += t
    }
  })
  return out
}

/** 文の中に入れたままにする、小さな飾りの要素（<b>…</b> など） */
const INLINE = new Set(['b', 'strong', 'small', 'i', 'em', 'u', 's', 'mark'])
const hasJsx = (n) => {
  if (!n || typeof n !== 'object') return false
  if (n.type === 'JSXElement' || n.type === 'JSXFragment') return true
  return children(n).some(hasJsx)
}
const tagName = (el, src) => src.slice(el.openingElement.name.start, el.openingElement.name.end)
const isInline = (el, src) => INLINE.has(tagName(el, src)) && !el.children.some((c) => c.type === 'JSXElement' && tagName(c, src) !== 'br')

/**
 * JSX の要素の中を、ひとつながりの文に分ける。文字と {数字など} と <b>…</b> がならんでいるところが1つの文。
 * {…} や <b>…</b> は〔1〕〔2〕…の目印にする（<b> の中の文字は、べつの行になる）
 */
function jsxRuns(el, src) {
  const runs = []
  let cur = []
  const flush = () => {
    if (cur.length) runs.push(cur)
    cur = []
  }
  for (const c of el.children) {
    if (c.type === 'JSXText') cur.push({ t: 'text', node: c })
    else if (c.type === 'JSXExpressionContainer') {
      if (c.expression.type === 'JSXEmptyExpression') continue
      if (hasJsx(c.expression)) flush()
      else cur.push({ t: 'mark', node: c })
    } else if (c.type === 'JSXElement' && isInline(c, src)) cur.push({ t: 'mark', node: c })
    else flush()
  }
  flush()
  const out = []
  for (const run of runs) {
    // 前後の空白だけの文字はのぞく
    while (run.length && run[0].t === 'text' && !jsxClean(run[0].node.value).trim()) run.shift()
    while (run.length && run[run.length - 1].t === 'text' && !jsxClean(run[run.length - 1].node.value).trim()) run.pop()
    if (!run.length) continue
    let n = 0
    const text = run
      .map((p) => (p.t === 'text' ? jsxClean(p.node.value) : `〔${++n}〕`))
      .join('')
      .trim()
    if (!JA.test(text.replace(/〔\d+〕/g, '')) || KEYWORDS.has(text)) continue
    out.push({ parts: run, text })
  }
  return out
}

const propName = (n, src) => (n.key ? (n.key.type === 'Identifier' ? n.key.name : n.key.type === 'StringLiteral' ? n.key.value : src.slice(n.key.start, n.key.end)) : '')

/** そのファイルの文章を、出てくる順に集める */
function extractFile(file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8')
  const ast = parse(src, { sourceType: 'module', plugins: ['typescript', ...(file.endsWith('x') ? ['jsx'] : [])] })
  const items = []
  const skipByParent = (node) => {
    for (let child = node, n = node.parent; n; child = n, n = n.parent) {
      if (['TSLiteralType', 'ImportDeclaration', 'TSTypeAliasDeclaration', 'TSInterfaceDeclaration'].includes(n.type)) return true
      if (n.type === 'JSXAttribute' && SKIP_ATTRS.has(n.name.name)) return true
      if (n.type === 'ObjectProperty' && n.value === child && SKIP_PROPS.has(propName(n, src))) return true
      if (n.type === 'BinaryExpression' && ['===', '!==', '==', '!='].includes(n.operator)) return true
      if (n.type === 'SwitchCase' && n.test === child) return true
      if (n.type === 'TSAsExpression' && src.slice(n.typeAnnotation.start, n.typeAnnotation.end) === 'const') return true
      if (n.type === 'CallExpression' && /^console\./.test(src.slice(n.callee.start, n.callee.end))) return true
      if (['JSXElement', 'FunctionDeclaration', 'ArrowFunctionExpression', 'BlockStatement'].includes(n.type)) break
    }
    return false
  }
  const nameIn = (obj) => {
    const p = obj?.properties?.find((q) => q.type === 'ObjectProperty' && propName(q, src) === 'name' && q.value.type === 'StringLiteral')
    return p ? p.value.value : ''
  }
  const contextOf = (node) => {
    const p = node.parent
    // 本物の商品の表：['d1088', '商品名', '呼び名', …]
    if (p?.type === 'ArrayExpression' && p.elements[0]?.type === 'StringLiteral' && /^d\d+$/.test(p.elements[0].value)) {
      const i = p.elements.indexOf(node)
      return i === 1 ? '商品名' : `${p.elements[1]?.value ?? ''}：${ROW_COLS[i] ?? ''}`
    }
    for (let n = p; n; n = n.parent) {
      if (n.type === 'JSXElement' || n.type === 'JSXFragment') return jsxContext(n, src)
      if (n.type === 'ObjectProperty') {
        const key = propName(n, src)
        const label = LABELS[key] ?? key
        const owner = key === 'name' ? '' : nameIn(n.parent)
        return owner ? `${owner}：${label}` : `（${label}）`
      }
      if (n.type === 'BlockStatement' || n.type === 'Program') break
    }
    return ''
  }
  const placeOf = (node) => {
    const fn = nearestName(node)
    if (GAME_BY_FUNC[fn]) return `脳トレ：${GAME_BY_FUNC[fn]}`
    return PLACE_BY_FILE[file] ?? file.replace(/^src\//, '')
  }
  const visit = (node, parent) => {
    node.parent = parent
    let text = null
    let kind = null
    let exprs = []
    if (node.type === 'StringLiteral' && parent && !['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(parent.type)) {
      if (JA.test(node.value) && !KEYWORDS.has(node.value) && !skipByParent(node)) ((text = node.value), (kind = 'str'))
    } else if (node.type === 'TemplateLiteral' && parent?.type !== 'TaggedTemplateExpression') {
      const lits = node.quasis.map((q) => q.value.cooked ?? q.value.raw)
      if (lits.some((t) => JA.test(t)) && !skipByParent(node)) {
        // 数字や名前が入るところは〔1〕〔2〕…の目印にする
        text = lits[0] + node.expressions.map((_, i) => `〔${i + 1}〕${lits[i + 1]}`).join('')
        kind = node.expressions.length ? 'tpl' : 'str'
        exprs = node.expressions.map((e) => src.slice(e.start, e.end))
      }
    } else if (node.type === 'JSXElement' || node.type === 'JSXFragment') {
      // 要素の中の文（文字と {数字など} のならび）を、1つずつの行にする
      for (const g of jsxRuns(node, src)) {
        const first = g.parts[0].node
        const last = g.parts[g.parts.length - 1].node
        const ctx = jsxContext(node, src)
        items.push({
          node: { start: first.start, end: last.end, loc: first.loc },
          kind: 'group',
          src,
          parts: g.parts,
          text: g.text,
          exprs: [],
          marks: g.parts.filter((p) => p.t === 'mark').length,
          context: ctx && ctx !== clean(g.text.replace(/〔\d+〕/g, '{…}')) ? ctx : '',
          place: placeOf(node),
          line: first.loc.start.line,
        })
      }
    }
    if (text !== null) {
      const ctx = contextOf(node)
      items.push({ node, kind, text, exprs, context: ctx && ctx !== text ? ctx : '', place: placeOf(node), line: node.loc.start.line })
      if (kind === 'tpl') return
    }
    for (const c of children(node)) visit(c, node)
  }
  visit(ast.program, null)
  return { src, items }
}

function extractJson(file) {
  const full = path.join(ROOT, file)
  if (!fs.existsSync(full)) return []
  const obj = JSON.parse(fs.readFileSync(full, 'utf8'))
  return Object.entries(obj)
    .filter(([k, v]) => k !== '_' && typeof v === 'string' && v)
    .map(([k, v]) => ({ key: `${file}#${k}`, place: PLACE_BY_FILE[file], text: v, context: `（${k}）`, line: 0, marks: 0 }))
}

function extractAll() {
  const rows = []
  for (const file of listFiles()) {
    const { items } = extractFile(file)
    items.forEach((it, i) => rows.push({ key: `${file}#${i + 1}`, place: it.place, text: it.text, context: it.context, line: it.line, marks: it.marks ?? it.exprs.length }))
  }
  rows.push(...extractJson('src/brand.json'), ...extractJson('src/brand.private.json'))
  return rows
}

/** 直した文章を、ソースの書き方にもどす */
function encode(it, after) {
  const t = after.replace(/\r?\n/g, ' ')
  if (it.kind === 'str') return { code: `'${t.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` }
  if (it.kind === 'tpl') {
    const need = it.exprs.map((_, i) => `〔${i + 1}〕`)
    const got = t.match(/〔\d+〕/g) ?? []
    if (need.slice().sort().join() !== got.slice().sort().join()) return { error: `〔1〕などの目印（${need.join('')}）は、消さずに1回ずつ残してください` }
    const body = t.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')
    return { code: '`' + body.replace(/〔(\d+)〕/g, (_, n) => '${' + it.exprs[Number(n) - 1] + '}') + '`' }
  }
  if (it.kind === 'group') {
    const marks = it.parts.filter((p) => p.t === 'mark')
    const need = marks.map((_, i) => `〔${i + 1}〕`)
    const got = t.match(/〔\d+〕/g) ?? []
    if (need.slice().sort().join() !== got.slice().sort().join()) return { error: `〔1〕などの目印（${need.join('')}）は、消さずに1回ずつ残してください` }
    if (/[{}<>]/.test(t)) return { error: '{ } < > の文字は使えません' }
    const src = it.src
    return { code: t.trim().replace(/〔(\d+)〕/g, (_, n) => src.slice(marks[Number(n) - 1].node.start, marks[Number(n) - 1].node.end)) }
  }
  if (/[{}<>]/.test(t)) return { error: '{ } < > の文字は使えません' }
  return { code: t }
}

/** 直した文章を書きもどす。まず1つずつの文字（'…' や `…`）、そのあとで画面の文（{…} をふくむ）。文の中の {…} に文字があっても、先に直したものが残るように */
function apply(edits) {
  const report = { done: [], skipped: [] }
  const isGroup = (e) => groupKeys.has(e.key)
  const groupKeys = new Set()
  for (const e of edits) {
    const [file, n] = e.key.split('#')
    if (file.endsWith('.json') || !fs.existsSync(path.join(ROOT, file))) continue
    const it = extractFile(file).items[Number(n) - 1]
    if (it && it.kind === 'group' && it.text === e.before) groupKeys.add(e.key)
    else if (!it || it.text !== e.before) {
      const same = extractFile(file).items.filter((x) => x.text === e.before)
      if (same.length === 1 && same[0].kind === 'group') groupKeys.add(e.key)
    }
  }
  const add = (r) => (report.done.push(...r.done), report.skipped.push(...r.skipped))
  add(applyPass(edits.filter((e) => !isGroup(e))))
  // 文の中に文があるとき（<b>…</b> の中など）は、内側から順に直す
  let pending = edits.filter((e) => isGroup(e) && e.after && e.after !== e.before)
  for (let round = 0; pending.length && round < 8; round++) {
    const span = (e) => {
      const [file, n] = e.key.split('#')
      const items = extractFile(file).items
      let it = items[Number(n) - 1]
      if (!it || it.text !== e.before) it = items.filter((x) => x.text === e.before).length === 1 ? items.find((x) => x.text === e.before) : null
      return it ? { file, start: it.node.start, end: it.node.end } : null
    }
    const spans = new Map(pending.map((e) => [e, span(e)]))
    const inner = pending.filter((e) => {
      const a = spans.get(e)
      return !a || !pending.some((o) => o !== e && spans.get(o) && spans.get(o).file === a.file && spans.get(o).start >= a.start && spans.get(o).end <= a.end)
    })
    add(applyPass(inner))
    pending = pending.filter((e) => !inner.includes(e))
  }
  return report
}

function applyPass(edits) {
  const byFile = new Map()
  const report = { done: [], skipped: [] }
  for (const e of edits) {
    if (!e.after || e.after === e.before) continue
    const [file] = e.key.split('#')
    if (!byFile.has(file)) byFile.set(file, [])
    byFile.get(file).push(e)
  }
  for (const [file, list] of byFile) {
    const full = path.join(ROOT, file)
    if (!fs.existsSync(full)) {
      list.forEach((e) => report.skipped.push({ key: e.key, why: 'ファイルがない' }))
      continue
    }
    if (file.endsWith('.json')) {
      const obj = JSON.parse(fs.readFileSync(full, 'utf8'))
      for (const e of list) {
        const k = e.key.split('#')[1]
        if (obj[k] !== e.before) {
          report.skipped.push({ key: e.key, why: '元の文章が見つからない（ほかで変わっている）' })
          continue
        }
        obj[k] = e.after.replace(/\r?\n/g, ' ')
        report.done.push(e.key)
      }
      fs.writeFileSync(full, JSON.stringify(obj, null, 2) + '\n')
      continue
    }
    const { src, items } = extractFile(file)
    const reps = []
    for (const e of list) {
      let it = items[Number(e.key.split('#')[1]) - 1]
      // 順番がずれていたら、同じ文章が1つだけあればそれにする
      if (!it || it.text !== e.before) {
        const same = items.filter((x) => x.text === e.before)
        it = same.length === 1 ? same[0] : null
      }
      if (!it) {
        report.skipped.push({ key: e.key, why: '元の文章が見つからない（ほかで変わっている）' })
        continue
      }
      const r = encode(it, e.after)
      if (r.error) {
        report.skipped.push({ key: e.key, why: r.error })
        continue
      }
      let { start, end } = it.node
      if (it.kind === 'group') {
        // まわりの空白・改行はそのまま残す
        const raw = src.slice(start, end)
        if (it.parts[0].t === 'text') start += raw.match(/^\s*/)[0].length
        if (it.parts[it.parts.length - 1].t === 'text') end -= raw.match(/\s*$/)[0].length
      }
      reps.push({ start, end, code: r.code })
      report.done.push(e.key)
    }
    let out = src
    for (const r of reps.sort((a, b) => b.start - a.start)) out = out.slice(0, r.start) + r.code + out.slice(r.end)
    fs.writeFileSync(full, out)
  }
  return report
}

const [cmd, arg] = process.argv.slice(2)
if (cmd === 'extract') {
  const rows = extractAll()
  const json = JSON.stringify(rows, null, 1)
  if (arg) fs.writeFileSync(arg, json)
  else console.log(json)
  console.error(`${rows.length}件`)
} else if (cmd === 'apply') {
  console.log(JSON.stringify(apply(JSON.parse(fs.readFileSync(arg, 'utf8'))), null, 1))
} else {
  console.error('node scripts/texts.mjs extract [out.json] | apply edits.json')
  process.exit(1)
}
