import BRAND from '#brand'
import { useState } from 'react'
import { PIcon } from '../components/PIcon'
import { Snow, TicketIcon } from '../components/Icons'
import { Sheet } from '../components/Sheet'
import { CARD_SIZE, PURCHASE_STAMPS_PER_WEEK } from '../data/config'
import { gameById } from '../data/games'
import { PRODUCTS, purchaseStamps } from '../data/products'
import { dateKey, fromKey, jpDate, mdLabel, WEEK_LABELS, weekDays } from '../lib/date'
import { sfx } from '../lib/sfx'
import { clearedToday, purchase, purchaseLeft, ticketExpiries, today, todayKey, useStore } from '../store'

const TILT = [-8, 5, -3, 9, -6, 4, -10, 7, -4, 0]

type Props = {
  /** 押したばかりのスタンプの数（押す動きを見せる） */
  fresh: number
  onFresh: (n: number) => void
  onPlay: (gameId: string, daily: boolean) => void
  onProduct: (id: string) => void
  onCoupon: () => void
}

// おすすめ商品の広告（BANNER）は、いったん外している（v1.19.1）。onProduct はそのとき使っていた
export function Home({ fresh, onFresh, onPlay, onCoupon }: Props) {
  const { state, update, toast } = useStore()
  const [buying, setBuying] = useState(false)

  const now = today(state)
  const key = todayKey(state)
  const daily = state.daily!
  const game = gameById(daily.gameId)
  const cleared = clearedToday(state)

  const week = weekDays(now)
  const weekLeft = week.filter((d) => !state.clearedDays.includes(dateKey(d))).length
  const left = purchaseLeft(state)
  const got = PURCHASE_STAMPS_PER_WEEK - left
  const expiring = ticketExpiries(state).find((x) => x.warn)

  const buy = (id: string) => {
    const got = update((s) => purchase(s, id))
    setBuying(false)
    if (got.stamps === 0) return
    sfx('stamp')
    onFresh(got.stamps)
    toast(got.tickets > 0 ? 'スタンプが10個たまった！　ゲット：チケット×1' : `スタンプ×${got.stamps}`)
  }

  return (
    <div className="home">
      <p className="date">
        {jpDate(now)}
        <span>{cleared ? BRAND.doneGreeting : BRAND.greeting}</span>
      </p>

      {/* 交換チケットの期限 */}
      {state.ticketsExpired && (
        <div className="ticket-alert gone" role="status">
          <p>
            <TicketIcon size={20} />
            交換チケット <b>{state.ticketsExpired.n}枚</b>の期限（{mdLabel(fromKey(state.ticketsExpired.until))}）が切れました
          </p>
          <button onClick={() => update((s) => void (s.ticketsExpired = null))}>とじる</button>
        </div>
      )}
      {/* 今月の無料クーポンは、ここには出さず、下のクーポンのタブに「！」を付けて知らせる */}
      {expiring && (
        <button className="ticket-alert" onClick={onCoupon}>
          <p>
            <TicketIcon size={20} />
            交換チケット <b>{expiring.n}枚</b>の期限は <b>{mdLabel(expiring.until)}</b>（あと{expiring.daysLeft}日）。クーポンに交換しましょう
          </p>
          <span aria-hidden="true">›</span>
        </button>
      )}

      {/* 今日の脳トレ：冷凍庫のとびら */}
      <section className="door" aria-label="今日の脳トレ">
        <span className="pop-tag">今日の脳トレ</span>
        <div className="door-body">
          <div className="door-text">
            <p className="chips">
              <span className={`chip cat-${game.category}`}>{game.category}</span>
              {daily.isNew && <span className="chip new">あたらしい脳トレ</span>}
            </p>
            <h2>{game.name}</h2>
            <p className="meta">
              {game.summary}
              <br />全{game.questions}問・約{game.minutes}分
            </p>
          </div>
          <div className="door-icon" aria-hidden="true">
            {game.icon}
            {cleared && <span className="done-mark">クリア</span>}
          </div>
        </div>
        {cleared ? (
          <>
            <button className="btn ghost" onClick={() => onPlay(game.id, true)}>
              もう一度あそぶ
            </button>
            <p className="door-note">スタンプくじ・済</p>
          </>
        ) : (
          <>
            <button className="btn play" onClick={() => onPlay(game.id, true)}>
              あそぶ
            </button>
            <p className="door-note">
              {daily.isNew ? 'クリアすると、いつでも遊べるようになります' : 'クリアすると スタンプくじ が1回引けます'}
            </p>
          </>
        )}
        <span className="handle" aria-hidden="true" />
      </section>

      {/* スタンプカード */}
      <section className="card" aria-label="スタンプカード">
        <div className="card-head">
          <h3>スタンプカード</h3>
          <p>
            あと<b>{CARD_SIZE - state.stamps}</b>個でチケット1枚
          </p>
        </div>
        {/* 丸の大きさは、画面の残りの高さに合わせて変わる（styles.css の .slots-box） */}
        <div className="slots-box">
        <ol className="slots">
          {Array.from({ length: CARD_SIZE }, (_, i) => {
            const filled = i < state.stamps
            const isFresh = filled && i >= state.stamps - fresh
            const last = i === CARD_SIZE - 1
            // 次のスタンプが入るところは「＋」。押すと、買った商品のコードを読み取る
            if (i === state.stamps)
              return (
                <li key={i} className={`next ${last ? 'goal' : ''}`}>
                  <button className="slot-add" onClick={() => setBuying(true)} aria-label="買った商品のコードを読み取ってスタンプをもらう">
                    <span>＋</span>
                  </button>
                </li>
              )
            return (
              <li key={i} className={last ? 'goal' : ''}>
                {filled ? (
                  <span
                    className={`ink ${isFresh ? 'fresh' : ''}`}
                    style={{
                      rotate: `${TILT[i]}deg`,
                      animationDelay: isFresh ? `${(i - (state.stamps - fresh)) * 0.22 + 0.2}s` : undefined,
                    }}
                  >
                    <Snow size={22} />
                  </span>
                ) : last ? (
                  <TicketIcon size={24} />
                ) : (
                  <span className="num">{i + 1}</span>
                )}
              </li>
            )
          })}
        </ol>
        </div>

        <div className="streak">
          <ul className="week" aria-label="今週の記録">
            {week.map((d, i) => {
              const k = dateKey(d)
              return (
                <li key={k} className={`${state.clearedDays.includes(k) ? 'hit' : ''} ${k === key ? 'today' : ''}`}>
                  <span>{WEEK_LABELS[i]}</span>
                  <i />
                </li>
              )
            })}
          </ul>
          <p>
            {/* 進み具合だけを出し、達成したときだけ達成の文言にする（逃した日があっても「達成ならず」は出さない） */}
            {weekLeft === 0 ? '週間ボーナス達成！' : `今週：${week.length - weekLeft}／${week.length}　完了`}
          </p>
        </div>

      </section>


      {buying && (
        <Sheet title="買った商品をえらぶ" onClose={() => setBuying(false)}>
          <p className="note">
            今週：<b>{got}</b>／{PURCHASE_STAMPS_PER_WEEK}　獲得済み
            <br />
            <small>本番ではカメラでコードを読み取ります（試作版は一覧からえらびます）。</small>
          </p>
          <ul className="buy-list">
            {PRODUCTS.map((p) => (
              <li key={p.id}>
                <button disabled={left === 0} onClick={() => buy(p.id)}>
                  <span aria-hidden="true"><PIcon id={p.id} /></span>
                  {p.name}
                  <b>+{Math.min(purchaseStamps(p), Math.max(left, 1))}</b>
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </div>
  )
}
