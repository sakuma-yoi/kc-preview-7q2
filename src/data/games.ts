// 脳トレの設定と、各ゲームに登場する商品の初期設定

import catalog from '#catalog'
import { PRODUCTS, shortName } from './products'

export type Category = '記憶' | '計算' | '観察' | '言葉'
export const CATEGORIES: Category[] = ['記憶', '計算', '観察', '言葉']

export type Game = {
  id: string
  name: string
  category: Category
  summary: string
  rule: string
  questions: number
  minutes: number
  icon: string
  /** 最初から遊べるか */
  free?: boolean
  /** 遊ぶのに必要な商品の数 */
  minProducts: number
}

export const GAMES: Game[] = [
  { id: 'freezer', name: 'お弁当の具材記憶', category: '記憶', summary: '数秒見たお弁当の中身を答える', rule: 'お弁当の中身を数秒だけ見せます。ふたが閉まったら、入っていたおかずを答えてください。正解が続くと、おかずが増えたり「入っていなかったおかず」を聞かれたりします。', questions: 5, minutes: 1, icon: '🍱', free: true, minProducts: 8 },
  { id: 'diff', name: 'うらさがし', category: '観察', summary: '回した形の中から、裏返しを1つ見つける', rule: '下に並んだ形は、上の見本をくるっと回したものです。1つだけ「裏返し」の形が混ざっているので、それを見つけてタップしてください。1問につき2回まで選べます。正解が続くと、形のマスと選択肢が増え、回す角度も細かくなります。', questions: 5, minutes: 2, icon: '🔍', minProducts: 0 },
  { id: 'pairs', name: '商品神経衰弱', category: '記憶', summary: '商品のペアをそろえる', rule: '最初の数秒、ペアの片方だけが表になります。覚えたら、カードを2枚ずつめくって同じ商品のペアをそろえてください。少ない回数でそろえるほど高得点で、次はカードが増えます。', questions: 3, minutes: 2, icon: '🃏', minProducts: 6 },
  { id: 'memo', name: '買い物リスト暗記', category: '記憶', summary: 'メモを覚えて、売り場から探す', rule: '買い物メモを数秒で覚えます。メモが消えたら、冷凍・チルドの売り場をまわって、メモの商品を全部かごに入れてください。正解が続くと、メモの品数が増えます。', questions: 4, minutes: 2, icon: '📝', minProducts: 9 },
  { id: 'range', name: 'レンジ時間の計算', category: '計算', summary: 'W数がちがうときの温め時間を答える', rule: 'パッケージには「500Wで3分」のように書いてあります。家のレンジのW数だと何分何秒になるか、＋−ボタンで時間を合わせてください（秒は10秒ずつ）。', questions: 5, minutes: 1, icon: '⏲️', minProducts: 4 },
  { id: 'change', name: 'お釣りマスター', category: '計算', summary: 'お釣りの枚数が少なくなるように払う', rule: 'レジの金額を見て、お金をタップして払います。出す枚数とお釣りの枚数が、合わせていちばん少なければ満点です。どのお金も何枚でも出せます。', questions: 5, minutes: 2, icon: '💴', minProducts: 4 },
  { id: 'discount', name: '割引計算', category: '計算', summary: '割引シールのあとのお値段を答える', rule: '値札と割引シール（半額・〇円引・〇%OFF・〇割引）を見て、割引のあとのお値段を4つの中から選んでください。正解が続くと、シールが2枚になることもあります。', questions: 5, minutes: 1, icon: '🏷️', minProducts: 4 },
  { id: 'value', name: '損得勘定', category: '計算', summary: '大きさと値段から、お得なほうを選ぶ', rule: '大きさと値段のちがう商品をくらべて、いちばんお得なものを、時間内にぱっと選んでください。答えたあとに100gあたりの値段が出ます。', questions: 5, minutes: 1, icon: '⚖️', minProducts: 1 },
  { id: 'sweeper', name: '霜とりスイーパー', category: '観察', summary: '数字をヒントに、霜の下の商品をよける', rule: '冷凍庫の霜の下に商品がかくれています。霜のマスをタップして選び、下のボタンで「削る」か「旗を立てる」を選びます。削ったマスの数字は、まわり8マスにかくれている商品の数です。数字をヒントに、商品を割らないように霜だけを全部削ってください。数字をタップすると、まわりの旗の数が数字と同じならまわりの霜をまとめて削り、のこりの霜が全部商品だとわかるとき（数字−旗の数＝霜の数）はまとめて旗を立てます。はじめからいくつかのマスは削ってあり、数字だけで最後まで解けるようになっています。', questions: 3, minutes: 3, icon: '⛏️', minProducts: 3 },
  { id: 'unshuffle', name: '逆算シャッフル', category: '記憶', summary: '入れかわった冷蔵庫の、元の場所を当てる', rule: '扉の閉まった冷蔵庫が並んでいます。行や列ごとに何回か入れかわるので、動きをよく見ていてください。扉が開いたら、指定された商品が最初どこにあったかを、最初の並びの盤でタップして答えます。入れかえは1回だけ見直せますが、判定が1段階下がります。', questions: 5, minutes: 2, icon: '🔀', minProducts: 9 },
  { id: 'boxnet', name: '箱の展開図', category: '観察', summary: '商品の箱を見て、組み立てるとその箱になる展開図を選ぶ', rule: '商品の絵が描かれた箱を、斜め上から見ています。下の展開図のうち、組み立てるとこの箱になるものを選んでください。となりあう面の組み合わせと、絵の向き（白い帯がふたの側）がそろっているものが正解です。正解が続くと選択肢が増え、絵の向きだけがちがうものや、形のちがう展開図がまざります。', questions: 5, minutes: 2, icon: '📦', minProducts: 6 },
  { id: 'cube', name: 'フローズンキューブ', category: '観察', summary: '回されたキューブの色をそろえる', rule: '面ごとに色と商品の絵が描かれたキューブが、何回か回されています。見えている3つの面の軸の先にある矢印ボタン（↻右回し・↺左回し）で回して、6つの面の色をそろえてください。少ない回数で、目安の時間内にもどせるほど高得点です。', questions: 3, minutes: 3, icon: '🧊', minProducts: 6 },
  { id: 'cups', name: '計量カップ', category: '計算', summary: '2つのカップで、鍋の水を決まった量にする', rule: '大きさのちがう2つのカップで水を量って、鍋の水をちょうど指定の量にしてください。カップをタップして選んでから、蛇口（水をいっぱいに入れる）・鍋（注ぐ）・もう1つのカップ（移す）・流し（捨てる）をタップします。1回動かすたびに、カップを選び直します。少ない手順で、目安の時間内に作れるほど高得点です。', questions: 5, minutes: 2, icon: '🥛', minProducts: 0 },
  { id: 'anagram', name: '商品名シャッフル', category: '言葉', summary: 'バラバラの文字を商品名に並べ替える', rule: 'バラバラになった文字を順番にタップして、商品の名前を作ってください。1問につき2回まで挑戦できます。', questions: 5, minutes: 2, icon: '🔤', minProducts: 5 },
]

/**
 * いったん外した脳トレ。遊ぶ画面には出ないが、コードは残してある（お会計チャレンジ・仲間はずれ探しは src/games/quiz.tsx、海苔の切り絵は src/games/nori.tsx。海苔の切り絵は v1.20 で箱の展開図と入れかえ）。
 * 戻すときは GAMES に移し、src/games/index.ts の GAME_COMPONENTS に登録する（仲間はずれ探しは NEW_GAME_ORDER にも）
 */
export const RETIRED_GAMES: Game[] = [
  { id: 'nori', name: '海苔の切り絵', category: '観察', summary: '折って切った海苔のうち、開くと模様になるものを選ぶ', rule: '紋切りのように、海苔を何枚にも重ねて扇の形に折り、切りました。開くと上の模様になるものを、下の折った海苔から選んでください。扇の両側の点線は折り目で、切った形が鏡に映したように広がり、ぐるっと一周つながります。正解が続くと、重ねる枚数（4・6・8・10・12枚）と切り込みが増えます。', questions: 5, minutes: 2, icon: '🍙', minProducts: 0 },
  { id: 'register', name: 'お会計チャレンジ', category: '計算', summary: 'レジの合計金額を暗算', rule: 'レジに通る商品の値段をたして、合計を答えます。はじめは「何百円台か」だけでOK。正解が続くと、合計金額そのものを答える問題になります。', questions: 5, minutes: 2, icon: '🧾', free: true, minProducts: 4 },
  { id: 'oddone', name: '仲間はずれ探し', category: '観察', summary: '1つだけ違う商品を探す', rule: '並んだ商品の中から、1つだけ違うものを見つけてください。2回まで押せます。正解が続くと数が増え、似た商品や、少しだけ違うものを探す問題になります。', questions: 8, minutes: 1, icon: '👀', minProducts: 4 },
]

/** 今遊べる脳トレか（外した脳トレではないか） */
export const isActiveGame = (id: string) => GAMES.some((g) => g.id === id)

/** 外した脳トレも探す（前に遊んだ記録の表示用） */
export const gameById = (id: string) => (GAMES.find((g) => g.id === id) ?? RETIRED_GAMES.find((g) => g.id === id))!

/** あたらしい脳トレが届く順番（分類がかたよらないように並べる） */
export const NEW_GAME_ORDER = ['diff', 'anagram', 'discount', 'pairs', 'range', 'value', 'sweeper', 'change', 'unshuffle', 'boxnet', 'memo', 'cups', 'cube']

const all = PRODUCTS.map((p) => p.id)

/** ゲームごとの登場商品（初期設定）。運営メニューから変更できる */
export const DEFAULT_GAME_PRODUCTS: Record<string, string[]> = {
  // お弁当に入りそうな商品だけ（src/catalog/ に書く）
  freezer: catalog.bento,
  register: all,
  // 商品を使わない（図形だけ）
  diff: [],
  pairs: all,
  memo: all,
  // レンジで温める商品だけ
  range: PRODUCTS.filter((p) => p.rangeSec).map((p) => p.id),
  oddone: all,
  change: all,
  discount: all,
  value: all,
  // 名前が6文字以下の商品だけ
  anagram: PRODUCTS.filter((p) => [...shortName(p)].length <= 6).map((p) => p.id),
  sweeper: all,
  // 商品を使わない
  cups: [],
  unshuffle: all,
  // 商品を使わない
  nori: [],
  boxnet: all,
  cube: all,
}

/** そのゲームに登場させてよい商品か */
export const allowedInGame = (gameId: string, productId: string) =>
  gameId === 'range' || gameId === 'anagram' || gameId === 'freezer' ? DEFAULT_GAME_PRODUCTS[gameId].includes(productId) : true
