// アプリのデータ（端末内に保存）と、報酬まわりのルール

import { createContext, useContext } from 'react'
import {
  FREE_COUPON_ID,
  CARD_SIZE,
  COUPON_DAYS,
  COUPONS,
  couponApplies,
  LOTTERY,
  NEW_GAME_EVERY,
  PURCHASE_STAMPS_PER_WEEK,
  REFERRAL_DAYS,
  REFERRAL_MAX,
  REFERRAL_TICKETS,
  seasonEnd,
  seasonOf,
  TICKET_WARN_DAYS,
  UNLOCK_ALL_GAMES,
  WEEK_BONUS_STAMPS,
  brainAge,
  starsOf,
  WELCOME_STAMPS,
  type CouponDef,
  type Prize,
} from './data/config'
import { DEFAULT_GAME_PRODUCTS, GAMES, NEW_GAME_ORDER, gameById, isActiveGame } from './data/games'
import { PRODUCTS, productById, purchaseStamps, type Product } from './data/products'
import { addDays, dateKey, weekDays } from './lib/date'
import { isReferralCode, newReferralCode, readThanksCode, thanksCode } from './lib/refcode'

export type GameRecord = { best: number; plays: number; last: number }
export type OwnedCoupon = { uid: string; couponId: string; issued: string; expires: string; used: boolean; code: string }

export type State = {
  v: 1
  /** 交換チケットの合計（ticketSeasons の合計と同じ） */
  tickets: number
  /** もらったシーズンごとの交換チケットの枚数（シーズン番号 → 枚数）。期限の近いものから使う */
  ticketSeasons: Record<string, number>
  /** 無料クーポンをもらった月（2026-11 の形） */
  freeCouponMonth: string | null
  /** シーズンが終わって消えたチケット（ホームで1回知らせる） */
  ticketsExpired: { n: number; until: string } | null
  /** いまのスタンプカードに押してある数 */
  stamps: number
  /** 今日の脳トレをクリアした日 */
  clearedDays: string[]
  /** いつでも遊べる脳トレ */
  owned: string[]
  /** 今日の脳トレに届いている、まだクリアしていない新しい脳トレ */
  pendingNew: string | null
  daily: { date: string; gameId: string; isNew: boolean } | null
  records: Record<string, GameRecord>
  /** 商品ごとの、見つけた脳トレ */
  seen: Record<string, string[]>
  /** 商品ごとの、出会った回数（正解した問題に出てきた回数）。図鑑の★になる */
  met: Record<string, number>
  /** 図鑑でまだ見ていない、新しく見つけた商品 */
  fresh: string[]
  /** 練習（チュートリアル）を終えた脳トレ */
  tutorials: string[]
  /** 日ごとの冷凍庫脳年齢（その日に遊んだ回の平均を出すための合計と回数） */
  ages: Record<string, { sum: number; n: number }>
  purchase: { week: string; count: number }
  coupons: OwnedCoupon[]
  weekBonus: string[]
  gameProducts: Record<string, string[]>
  /** showLevel：脳トレ中にいまのレベルを出すか（試しに表示。省略時は出す） */
  settings: { big: boolean; sound: boolean; showLevel?: boolean }
  /** 試作用：日付をずらす日数 */
  dayOffset: number
  /** アプリを使いはじめた日（紹介コードを入れられる期間の起点） */
  startedOn: string
  /** お友達紹介（お試し版） */
  referral: Referral
}

export type Referral = {
  /** この端末の紹介コード */
  code: string
  /** 入れた紹介コード（紹介してくれた人のコード。1回だけ入れられる） */
  usedCode: string | null
  /** 紹介してくれた人に見せるお礼コード */
  thanks: string | null
  /** お礼のチケットを受け取った友達（友達のコードの先頭5文字） */
  friends: string[]
}

const KEY = 'reitoko-noutore-v1'

export const initialState = (): State => ({
  v: 1,
  tickets: 0,
  ticketSeasons: {},
  ticketsExpired: null,
  freeCouponMonth: null,
  stamps: 0,
  clearedDays: [],
  owned: GAMES.filter((g) => UNLOCK_ALL_GAMES || g.free).map((g) => g.id),
  pendingNew: null,
  daily: null,
  records: {},
  seen: {},
  met: {},
  fresh: [],
  tutorials: [],
  ages: {},
  purchase: { week: '', count: 0 },
  coupons: [],
  weekBonus: [],
  gameProducts: {},
  settings: { big: false, sound: false, showLevel: true },
  dayOffset: 0,
  startedOn: dateKey(new Date()),
  referral: { code: newReferralCode(), usedCode: null, thanks: null, friends: [] },
})

export function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw)
      if (s && s.v === 1) {
        const merged: State = { ...initialState(), ...s }
        // 以前の版のデータ：見つけた商品は「1回出会った」として引き継ぐ
        for (const id of Object.keys(merged.seen)) if (merged.seen[id].length > 0) merged.met[id] ??= 1
        // 以前の版のデータ：シーズン分けのないチケットは、今のシーズンにもらったことにする
        const counted = Object.values(merged.ticketSeasons).reduce((a, b) => a + b, 0)
        if (merged.tickets > counted) {
          const now = String(seasonOf(today(merged)))
          merged.ticketSeasons[now] = (merged.ticketSeasons[now] ?? 0) + merged.tickets - counted
        }
        // 以前の版のデータ：使いはじめた日は、はじめてクリアした日（なければ今日）
        if (!s.startedOn) merged.startedOn = [...merged.clearedDays].sort()[0] ?? todayKey(merged)
        return merged
      }
    }
  } catch {
    // 保存が使えない環境では、毎回はじめから
  }
  return initialState()
}

export function save(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // 保存できなくても遊べるようにする
  }
}

export const today = (s: State) => addDays(new Date(), s.dayOffset)
export const todayKey = (s: State) => dateKey(today(s))
export const clearedToday = (s: State) => s.clearedDays.includes(todayKey(s))
export const mondayKey = (d: Date) => dateKey(weekDays(d)[0])

/** あたらしい脳トレが届くまでの、あと何日クリアが必要か（もう届かないときは null） */
export function daysToNewGame(s: State): number | null {
  const locked = NEW_GAME_ORDER.filter((id) => !s.owned.includes(id))
  if (locked.length === 0) return null
  if (s.pendingNew) return 0
  // 外した脳トレは数えない
  const got = GAMES.filter((g) => !g.free && s.owned.includes(g.id)).length
  const need = NEW_GAME_EVERY - 1 + NEW_GAME_EVERY * got
  return Math.max(0, need - s.clearedDays.length)
}

/** 交換チケットをもらう（今のシーズンの分として持つ） */
export function addTickets(s: State, n: number) {
  const now = String(seasonOf(today(s)))
  s.ticketSeasons[now] = (s.ticketSeasons[now] ?? 0) + n
  s.tickets += n
}

/** 交換チケットを使う。期限の近いもの（前のシーズンの分）から使う */
function spendTickets(s: State, n: number) {
  let left = n
  for (const k of Object.keys(s.ticketSeasons).sort((a, b) => Number(a) - Number(b))) {
    const use = Math.min(left, s.ticketSeasons[k])
    s.ticketSeasons[k] -= use
    left -= use
    if (s.ticketSeasons[k] === 0) delete s.ticketSeasons[k]
  }
  s.tickets -= n
}

/** 期限（もらった次のシーズンの終わり）をすぎたチケットを消す */
export function expireTickets(s: State) {
  const now = seasonOf(today(s))
  for (const k of Object.keys(s.ticketSeasons)) {
    if (Number(k) + 1 >= now) continue
    const n = s.ticketSeasons[k]
    delete s.ticketSeasons[k]
    s.tickets -= n
    if (n > 0) s.ticketsExpired = { n: (s.ticketsExpired?.n ?? 0) + n, until: dateKey(seasonEnd(Number(k) + 1)) }
  }
}

/** 持っているチケットの期限の一覧（期限の近い順）。warn＝まもなく期限 */
export function ticketExpiries(s: State) {
  const d = today(s)
  return Object.entries(s.ticketSeasons)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => {
      const until = seasonEnd(Number(k) + 1)
      const daysLeft = Math.round((until.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000)
      return { n, until, daysLeft, warn: daysLeft <= TICKET_WARN_DAYS }
    })
    .sort((a, b) => a.until.getTime() - b.until.getTime())
}

/** 今日の脳トレを決める（1日1回）。新しい脳トレは、クリアするまで出続ける */
export function ensureDaily(s: State) {
  expireTickets(s)
  const key = todayKey(s)
  // 海苔の切り絵は、v1.20 で箱の展開図と入れかえた（持っていた人は、箱の展開図を持っていることにする）
  if (s.owned.includes('nori') && !s.owned.includes('boxnet')) s.owned.push('boxnet')
  if (s.pendingNew === 'nori') s.pendingNew = 'boxnet'
  // 開発中は、すべての脳トレを遊べるようにする
  if (UNLOCK_ALL_GAMES) {
    for (const g of GAMES) if (!s.owned.includes(g.id)) s.owned.push(g.id)
    s.pendingNew = null
  }
  // 今日の脳トレが、いったん外した脳トレになっていたら選び直す
  if (s.daily?.date === key && isActiveGame(s.daily.gameId)) return
  if (s.pendingNew && !isActiveGame(s.pendingNew)) s.pendingNew = null
  const locked = NEW_GAME_ORDER.filter((id) => !s.owned.includes(id))
  if (!s.pendingNew && locked.length > 0 && daysToNewGame(s) === 0) s.pendingNew = locked[0]
  if (s.pendingNew) {
    s.daily = { date: key, gameId: s.pendingNew, isNew: true }
    return
  }
  let h = 0
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0
  let pool = s.owned.filter(isActiveGame)
  if (pool.length > 1 && s.daily) pool = pool.filter((id) => id !== s.daily!.gameId)
  s.daily = { date: key, gameId: pool[h % pool.length], isNew: false }
}

/** そのゲームに登場する商品 */
export function productsFor(s: State, gameId: string): Product[] {
  // 商品を差し替えたあとに残っている、もうない商品の id は数えない
  const custom = s.gameProducts[gameId]?.filter((id) => PRODUCTS.some((p) => p.id === id))
  const ids = custom && custom.length >= gameById(gameId).minProducts ? custom : DEFAULT_GAME_PRODUCTS[gameId]
  return PRODUCTS.filter((p) => ids.includes(p.id))
}

/** スタンプを押す。カードがいっぱいになったら交換チケットに変える。もらったチケット数を返す */
export function addStamps(s: State, n: number): number {
  s.stamps += n
  let got = 0
  while (s.stamps >= CARD_SIZE) {
    s.stamps -= CARD_SIZE
    addTickets(s, 1)
    got += 1
  }
  return got
}

export type PlayResult = { isBest: boolean; newProducts: string[]; starUps: string[] }

/** 1回遊んだ結果を記録する。learned は正解した問題に出てきた商品（出会った回数ぶん重複あり） */
export function recordPlay(s: State, gameId: string, score: number, learned: string[]): PlayResult {
  const r = s.records[gameId] ?? { best: 0, plays: 0, last: 0 }
  const isBest = r.plays > 0 && score > r.best
  s.records[gameId] = { best: Math.max(r.best, score), plays: r.plays + 1, last: score }
  const key = todayKey(s)
  const day = (s.ages[key] ??= { sum: 0, n: 0 })
  day.sum += brainAge(score)
  day.n += 1

  const newProducts: string[] = []
  const starUps: string[] = []
  for (const id of learned) {
    const before = s.met[id] ?? 0
    s.met[id] = before + 1
    if (before === 0) {
      newProducts.push(id)
      s.fresh.push(id)
    } else if (starsOf(before + 1) > starsOf(before) && !starUps.includes(id)) starUps.push(id)
    const list = (s.seen[id] ??= [])
    if (!list.includes(gameId)) list.push(gameId)
  }
  return { isBest, newProducts, starUps }
}

export function drawPrize(): Prize {
  let r = Math.random() * LOTTERY.reduce((sum, p) => sum + p.weight, 0)
  for (const p of LOTTERY) {
    r -= p.weight
    if (r < 0) return p
  }
  return LOTTERY[0]
}

export type Reward = { text: string; kind: 'stamp' | 'ticket' | 'game' }

/** 今日の脳トレをクリアして、くじの景品を受け取る */
export function claimDaily(s: State, prize: Prize): { rewards: Reward[]; stampsAdded: number; first: boolean } {
  const d = today(s)
  const key = dateKey(d)
  const rewards: Reward[] = []
  if (s.clearedDays.includes(key)) return { rewards, stampsAdded: 0, first: false }
  const first = s.clearedDays.length === 0
  s.clearedDays.push(key)

  let stamps = 0
  if (prize.kind === 'stamp') {
    stamps += prize.amount
    rewards.push({ kind: 'stamp', text: `くじ：スタンプ ${prize.amount}個` })
  } else {
    addTickets(s, prize.amount)
    rewards.push({ kind: 'ticket', text: `くじ：交換チケット ${prize.amount}枚` })
  }
  if (first) {
    stamps += WELCOME_STAMPS
    rewards.push({ kind: 'stamp', text: `はじめてボーナス：スタンプ ${WELCOME_STAMPS}個` })
  }
  const wk = mondayKey(d)
  if (!s.weekBonus.includes(wk) && weekDays(d).every((x) => s.clearedDays.includes(dateKey(x)))) {
    s.weekBonus.push(wk)
    stamps += WEEK_BONUS_STAMPS
    rewards.push({ kind: 'stamp', text: `1週間毎日ボーナス：スタンプ ${WEEK_BONUS_STAMPS}個` })
  }
  const full = addStamps(s, stamps)
  if (full > 0) rewards.push({ kind: 'ticket', text: `カードがいっぱい：交換チケット ${full}枚` })

  if (s.daily?.isNew && s.pendingNew === s.daily.gameId) {
    s.owned.push(s.pendingNew)
    rewards.push({ kind: 'game', text: `「${gameById(s.pendingNew).name}」がいつでも遊べるようになりました` })
    s.pendingNew = null
  }
  return { rewards, stampsAdded: stamps, first }
}

/** 今週あと何個、購入スタンプをもらえるか */
export function purchaseLeft(s: State) {
  const used = s.purchase.week === mondayKey(today(s)) ? s.purchase.count : 0
  return PURCHASE_STAMPS_PER_WEEK - used
}

/** 商品を買ったときのスタンプ。押した数と、もらったチケット数を返す */
export function purchase(s: State, productId: string) {
  const left = purchaseLeft(s)
  const n = Math.min(purchaseStamps(productById(productId)), left)
  if (n <= 0) return { stamps: 0, tickets: 0 }
  s.purchase = { week: mondayKey(today(s)), count: PURCHASE_STAMPS_PER_WEEK - left + n }
  return { stamps: n, tickets: addStamps(s, n) }
}

/** 交換チケットをクーポンに換える */
export function exchange(s: State, def: CouponDef) {
  if (s.tickets < def.cost) return false
  spendTickets(s, def.cost)
  issue(s, def)
  return true
}

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
/** 今月の無料クーポンをまだもらっていないか */
export const canClaimFree = (s: State) => s.freeCouponMonth !== monthKey(today(s))
/** 今月の無料クーポンをもらう（月に1回） */
export function claimFree(s: State) {
  if (!canClaimFree(s)) return false
  s.freeCouponMonth = monthKey(today(s))
  issue(s, COUPONS.find((c) => c.id === FREE_COUPON_ID)!)
  return true
}

/** クーポンを1枚持たせる */
function issue(s: State, def: CouponDef) {
  const d = today(s)
  const code = String(Math.floor(1e11 + Math.random() * 9e11))
  s.coupons.push({
    uid: `${Date.now()}-${code.slice(-4)}`,
    couponId: def.id,
    issued: dateKey(d),
    expires: dateKey(addDays(d, COUPON_DAYS)),
    used: false,
    code,
  })
}

/** 期限までの残り日数（今日が期限なら0、過ぎていたらマイナス） */
export function daysLeft(s: State, c: OwnedCoupon) {
  const [y, m, d] = c.expires.split('-').map(Number)
  const t = today(s)
  const a = new Date(y, m - 1, d).getTime()
  const b = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()
  return Math.round((a - b) / 86400000)
}

/** その商品に使える、持っている（まだ使える）クーポン */
export function usableCoupons(s: State, p: Product): CouponDef[] {
  return s.coupons
    .filter((c) => !c.used && daysLeft(s, c) >= 0)
    .map((c) => COUPONS.find((d) => d.id === c.couponId)!)
    .filter((d) => couponApplies(d, p))
}

/** 紹介コードを入れられる残り日数（今日が最後なら1）。0 なら期間が終わった */
export function referralDaysLeft(s: State) {
  const [y, m, d] = s.startedOn.split('-').map(Number)
  const t = today(s)
  const passed = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime() - new Date(y, m - 1, d).getTime()) / 86400000)
  return Math.max(0, REFERRAL_DAYS - passed)
}

export type ReferralResult = { ok: true } | { ok: false; reason: string }

/** 紹介された人が、紹介コードを入れる。チケットをもらい、お礼コードができる */
export function enterReferralCode(s: State, code: string): ReferralResult {
  const r = s.referral
  if (r.usedCode) return { ok: false, reason: '紹介コードは、もう入れてあります' }
  if (referralDaysLeft(s) <= 0) return { ok: false, reason: `紹介コードを入れられるのは、使いはじめて${REFERRAL_DAYS}日目までです` }
  if (!isReferralCode(code)) return { ok: false, reason: 'コードがちがうようです。もう一度たしかめてください' }
  if (code === r.code) return { ok: false, reason: '自分の紹介コードは入れられません' }
  r.usedCode = code
  r.thanks = thanksCode(code, r.code)
  addTickets(s, REFERRAL_TICKETS)
  return { ok: true }
}

/** 紹介した人が、友達のお礼コードを入れる。チケットをもらう */
export function enterThanksCode(s: State, code: string): ReferralResult {
  const r = s.referral
  const friend = readThanksCode(r.code, code)
  if (!friend) return { ok: false, reason: 'コードがちがうようです。あなたの紹介コードを入れた友達のお礼コードか、たしかめてください' }
  if (friend === r.code.slice(0, 5)) return { ok: false, reason: '自分のお礼コードは入れられません' }
  if (r.friends.includes(friend)) return { ok: false, reason: 'このお礼コードは、もう受け取っています' }
  if (r.friends.length >= REFERRAL_MAX) return { ok: false, reason: `お礼のチケットは、友達${REFERRAL_MAX}人までです` }
  r.friends.push(friend)
  addTickets(s, REFERRAL_TICKETS)
  return { ok: true }
}

export type Store = {
  state: State
  /** データを書き換えて保存する。fn の戻り値をそのまま返す */
  update: <T>(fn: (draft: State) => T) => T
  /** 画面の下に短いお知らせを出す */
  toast: (msg: string) => void
}

export const StoreContext = createContext<Store>(null as unknown as Store)
export const useStore = () => useContext(StoreContext)
