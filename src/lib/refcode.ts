// お友達紹介のコード（お試し版・サーバーなし）
//
// 紹介コード：その端末だけのコード。6文字（5文字＋確かめ用1文字）。打ちまちがいはだいたい見つけられる
// お礼コード：紹介された人の端末に出るコード。紹介した人のコードと、紹介された人のコードから作る（7文字）。
//   紹介した人がこれを自分の端末に入れると、チケットを受け取れる。ほかの人のコードあてのお礼コードは入らない
//
// サーバーがないので、作り方を知っていればコードを作れてしまう。本番では、コードの確認をサーバーでおこなう

/** 見まちがえやすい文字（0 O 1 I）を除いた32文字 */
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** お礼コードの組み合わせに混ぜる文字列（お試し版なので、ただの目印） */
const SALT = 'noutore-referral-v1'

const val = (c: string) => ABC.indexOf(c)

function check(body: string) {
  let sum = 0
  // 重みを奇数にすると、1文字の打ちまちがいは必ず見つかる
  for (let i = 0; i < body.length; i++) sum += val(body[i]) * (2 * i + 1)
  return ABC[sum % ABC.length]
}

function hash(text: string) {
  // FNV-1a（32ビット）
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}

/** 入力された文字をそろえる：大文字に、すき間・ハイフンを取る、全角を半角に */
export function normalize(input: string) {
  return input
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .toUpperCase()
    .replace(/[\s\-ー－‐_]/g, '')
}

/** 新しい紹介コードを作る */
export function newReferralCode(random: () => number = Math.random) {
  let body = ''
  for (let i = 0; i < 5; i++) body += ABC[Math.floor(random() * ABC.length)]
  return body + check(body)
}

/** 紹介コードとして正しい形か（打ちまちがいの確認） */
export function isReferralCode(code: string) {
  return code.length === 6 && [...code].every((c) => val(c) >= 0) && check(code.slice(0, 5)) === code[5]
}

/** お礼コードを作る（紹介された人の端末で） */
export function thanksCode(referrerCode: string, friendCode: string) {
  const body = friendCode.slice(0, 5)
  const h = hash(`${SALT}|${referrerCode}|${body}`) % (ABC.length * ABC.length)
  return body + ABC[Math.floor(h / ABC.length)] + ABC[h % ABC.length]
}

/**
 * お礼コードを読む（紹介した人の端末で）。
 * 自分の紹介コードあてなら、紹介された人のコードの先頭5文字を返す。ちがえば null
 */
export function readThanksCode(myCode: string, code: string): string | null {
  if (code.length !== 7 || ![...code].every((c) => val(c) >= 0)) return null
  const body = code.slice(0, 5)
  return thanksCode(myCode, body) === code ? body : null
}

/** 見やすく区切る：ABC-DEF、ABC-DEFG */
export const formatCode = (code: string) => `${code.slice(0, 3)}-${code.slice(3)}`
