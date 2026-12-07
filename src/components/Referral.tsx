import BRAND from '#brand'
import { useState } from 'react'
import { REFERRAL_DAYS, REFERRAL_MAX, REFERRAL_TICKETS } from '../data/config'
import { formatCode, normalize } from '../lib/refcode'
import { sfx } from '../lib/sfx'
import { enterReferralCode, enterThanksCode, referralDaysLeft, useStore, type ReferralResult, type State } from '../store'
import { Sheet } from './Sheet'

/** コピーと、送る（スマホの共有）のボタン */
function ShareButtons({ text, label }: { text: string; label: string }) {
  const { toast } = useStore()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      toast(`${label}をコピーしました`)
    } catch {
      toast('コピーできませんでした。長押しで選んでコピーしてください')
    }
  }
  const share = async () => {
    try {
      await navigator.share({ text })
    } catch {
      // 共有をやめたときは何もしない
    }
  }
  return (
    <div className="ref-actions">
      <button className="btn small ghost" onClick={copy}>
        コピー
      </button>
      {typeof navigator.share === 'function' && (
        <button className="btn small ghost" onClick={share}>
          送る
        </button>
      )}
    </div>
  )
}

/** コードを入れる欄 */
function CodeInput({
  id,
  label,
  placeholder,
  initial = '',
  button,
  onSubmit,
}: {
  id: string
  label: string
  placeholder: string
  initial?: string
  button: string
  onSubmit: (code: string) => ReferralResult
}) {
  const [value, setValue] = useState(initial)
  const [error, setError] = useState('')
  const submit = () => {
    const r = onSubmit(normalize(value))
    if (r.ok) {
      setValue('')
      setError('')
    } else {
      sfx('ng')
      setError(r.reason)
    }
  }
  return (
    <form
      className="ref-form"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <label htmlFor={id}>{label}</label>
      <div className="ref-input">
        <input
          id={id}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
        />
        <button className="coupon-btn" type="submit" disabled={normalize(value).length === 0}>
          {button}
        </button>
      </div>
      {error && (
        <p className="ref-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

/** 紹介コードを送るときの文 */
function inviteText(s: State) {
  const url = `${location.origin}${location.pathname}?ref=${s.referral.code}`
  return `「${BRAND.name}」の紹介コード：${formatCode(s.referral.code)}\nアプリで入れると、交換チケットが${REFERRAL_TICKETS}枚もらえます。\n${url}`
}

export function ReferralSheet({ prefill, onClose }: { prefill: string; onClose: () => void }) {
  const { state, update, toast } = useStore()
  const r = state.referral
  const daysLeft = referralDaysLeft(state)

  const got = (text: string) => {
    sfx('coin')
    toast(text)
  }

  return (
    <Sheet title="お友達紹介" onClose={onClose}>
      <p className="note">
        友達があなたの<b>紹介コード</b>を入れると、友達に交換チケット{REFERRAL_TICKETS}枚。
        <br />
        友達の画面に出る<b>お礼コード</b>をあなたが入れると、あなたにも{REFERRAL_TICKETS}枚。
      </p>

      <section className="ref-box">
        <h3>あなたの紹介コード</h3>
        <p className="ref-code">{formatCode(r.code)}</p>
        <ShareButtons text={inviteText(state)} label="紹介コード" />
        <CodeInput
          id="ref-thanks"
          label="友達のお礼コードを入れる"
          placeholder="例：ABC-DEFG"
          button="受け取る"
          onSubmit={(code) => {
            const res = update((s) => enterThanksCode(s, code))
            if (res.ok) got(`お礼のチケットを${REFERRAL_TICKETS}枚受け取りました`)
            return res
          }}
        />
        <p className="ref-count">
          お礼を受け取った友達：<b>{r.friends.length}</b>人（{REFERRAL_MAX}人まで）
        </p>
      </section>

      <section className="ref-box">
        <h3>紹介してもらった方</h3>
        {r.usedCode ? (
          <>
            <p className="note">
              紹介コード {formatCode(r.usedCode)} を入れて、チケット{REFERRAL_TICKETS}枚を受け取りました。
              <br />
              紹介してくれた人に、このお礼コードを伝えてください。
            </p>
            <p className="ref-code">{r.thanks && formatCode(r.thanks)}</p>
            {r.thanks && <ShareButtons text={`「${BRAND.name}」のお礼コード：${formatCode(r.thanks)}`} label="お礼コード" />}
          </>
        ) : daysLeft > 0 ? (
          <>
            <CodeInput
              id="ref-code"
              label="紹介コードを入れる"
              placeholder="例：ABC-DEF"
              initial={prefill}
              button="入れる"
              onSubmit={(code) => {
                const res = update((s) => enterReferralCode(s, code))
                if (res.ok) got(`チケットを${REFERRAL_TICKETS}枚受け取りました。お礼コードを紹介してくれた人に伝えてください`)
                return res
              }}
            />
            <p className="ref-count">
              使いはじめて{REFERRAL_DAYS}日目まで・1回だけ入れられます（あと{daysLeft}日）
            </p>
          </>
        ) : (
          <p className="note">紹介コードを入れられるのは、使いはじめて{REFERRAL_DAYS}日目までです。</p>
        )}
      </section>

      <p className="note">
        <small>
          お試し版です。データはこの端末の中だけにあり、友達が本当に紹介コードを入れたかは確かめられないため、お礼コードで受け取る形にしています。
        </small>
      </p>
    </Sheet>
  )
}
