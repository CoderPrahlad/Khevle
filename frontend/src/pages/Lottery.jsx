import MotoRace from './MotoRace';
import FiveD from './FiveD';
﻿import useWallet from '../store/walletStore';
import LotteryHistory from './LotteryHistory';

import {
  CountdownSound,
  CountdownCover,
  RoundResults,
  BetSuccess,
  Period
} from './RoundEffects';

import DemoBetSheet, {
  multipliers,
  choiceColor,
  DemoRules
} from './DemoBetSheet.jsx';

import LotteryFrame from './LotteryFrame.jsx';
import K3 from './K3.jsx';
import WinGo from './WinGo.jsx';

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  when,
  timeIST as time
} from '../../../shared/ist.mjs';

import {LogoSpinner} from '../components/TabTransition';
import {firstTimer,fetchRound} from '../api/round';
import client from '../api/client';

import './Lottery.css';

const rules = {
  k3:
    'The top faces show the previous roll. Predict the total, size, parity or pattern of three dice, then confirm. Small is 3–10 and Big is 11–18. 2 same means exactly one pair. Percentages show the chance of each outcome.',

  '5d':
    'Choose a digit position A–E or the sum. Big starts at 5 for digits and 23 for the sum.',

  moto:
    'Pick a podium position, then a bike number or property. Bikes 6–10 are Big.',

  wingo:
    '0–4 Small, 5–9 Big. Even is Red, odd is Green. 0 and 5 also count as Violet. Choose one color, number or size, then tap Confirm. You can save another different choice in the same period.'
};

const duration = seconds =>
  seconds < 60
    ? seconds + 's'
    : seconds / 60 + 'm';

const sum = values =>
  values.reduce((total, value) => total + value, 0);

function History({ data, game }) {
  const [tab, setTab] = useState('Game history');

  const mine = tab === 'My history';

  const list = mine
    ? data.mine
    : data.history;

  const counts = {};

  for (const { result } of data.history) {
    if (!Array.isArray(result)) continue;

    const value = game === 'moto'
      ? result[0]
      : sum(result);

    counts[value] = (counts[value] || 0) + 1;
  }

  return (
    <section id="wg-history" className="draw-box">
      <div className="flex gap-1">
        {[
          'Game history',
          'Chart',
          'My history'
        ].map(item => (
          <button
            key={item}
            type="button"
            aria-pressed={tab === item}
            onClick={() => setTab(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {!list.length && (
        <p className="py-5 text-center text-muted">
          {mine
            ? 'No bets yet'
            : 'Waiting for the first result'}
        </p>
      )}

      {tab === 'Chart' ? (
        <>
          <p className="py-2">
            {game === 'moto'
              ? 'Winning bike'
              : 'Result total'}
            {' · Last '}
            {list.length} rounds
          </p>

          {Object.entries(counts).map(
            ([number, count]) => (
              <div
                key={number}
                className="flex items-center gap-2 py-1"
              >
                <b className="w-6">
                  {number}
                </b>

                <div className="flex-1">
                  <div
                    className="h-3 rounded bg-cyan-400"
                    style={{
                      width:
                        (
                          list.length
                            ? 100 * count / list.length
                            : 0
                        ) + '%'
                    }}
                  />
                </div>

                {count}
              </div>
            )
          )}
        </>
      ) : (
        list.map(row => (
          <div
            key={
              row.id ??
              (
                row.closes_at +
                '-' +
                row.seconds +
                '-' +
                row.choice
              )
            }
            className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 py-3"
          >
            <span title={when(row.closes_at)}>
              {when(row.closes_at)}
              {' · '}
              {duration(row.seconds || data.seconds)}
            </span>

            <b>
              {row.result?.join(' · ') ??
                (
                  row.archived
                    ? 'Archived'
                    : 'Pending'
                )}

              {row.result &&
                game === '5d' &&
                ' = ' + sum(row.result)}
            </b>

            {mine && (
              <span className="w-full text-cyan-200">
                {row.choice}
                {Number(row.stake) > 0 ? ` · Bet ${data.demo ? '₹' : '₹'}${row.stake}` : ''}
                {' · '}
                {row.archived
                  ? 'Archived'
                  : row.correct == null
                    ? 'Pending'
                    : row.correct
                      ? `Won${Number(row.earned) > 0 ? ` +${data.demo ? '₹' : '₹'}${row.payout ?? row.earned}` : ''}`
                      : 'Loss'}
              </span>
            )}
          </div>
        ))
      )}
    </section>
  );
}

export default function Lottery({ game,practice, realMoney = false }) {
  const navigate = useNavigate();
  const [refresh, reload] = useState(0);

  const wallet = useWallet(state => state.data?.balance);
  const currency = useWallet(state => state.data?.currency);
  const walletError = useWallet(state => state.error);

  const [data, setData] = useState(null);

  const [timer, setTimer] = useState(
    firstTimer(game)
  );

  const [switching, setSwitching] = useState(false);
  const [tick, setTick] = useState(Date.now());

  const [selection, select] = useState({});
  const [winGoMultiplier, setWinGoMultiplier] = useState(1);
  const [reviewOpen, setReviewOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmed, setConfirmed] = useState(null);
  useEffect(() => {
    if (!confirmed) return;
    const timer = setTimeout(() => setConfirmed(null), 1500);
    return () => clearTimeout(timer);
  }, [confirmed]);

  const url = (practice?'/lottery/practice/':'/lottery/') + game;
  const freePicks=useRef([]);
  const [practicePoints,setPracticePoints]=useState(10000);

  const watchedRound = useRef(null);
  const posting = useRef(false);

  useEffect(() => {
    if (refresh) useWallet.getState().reload();
  }, [refresh,practice]);

  useEffect(() => {
    setNotice('');
    select({});
    setReviewOpen(false);
  }, [game, data?.closes_at, data?.seconds]);

  useEffect(() => {
    const controller = new AbortController();

    let timeout;
    let requesting = false;
    let failures = 0;

    function schedule(delay) {
      clearTimeout(timeout);

      if (!controller.signal.aborted) {
        timeout = setTimeout(load, delay);
      }
    }

    async function load() {
      if (requesting || controller.signal.aborted) {
        return;
      }

      if (document.hidden) {
        schedule(12000);
        return;
      }

      requesting = true;

      const start = performance.now();

      try {
        const response = await fetchRound(url, timer, !practice && !realMoney, controller.signal);
        if (controller.signal.aborted) return;

        failures = 0;

        const now = Date.now();

        const transit = response.receivedAt
          ? Math.max(
              0,
              (
                performance.now() -
                start -
                (
                  response.now -
                  response.receivedAt
                )
              ) / 2
            )
          : 0;

        const remaining =
          response.closes_at -
          response.now -
          transit;

        const previous = watchedRound.current;

        const waiting =
          (!practice || response.scheduled) && response.enabled &&
          previous?.seconds === response.seconds &&
          previous.end < response.closes_at &&
          (
            response.history[0]?.closes_at ?? 0
          ) < previous.end;

        if (!waiting) {
          watchedRound.current = response.enabled
            ? {
                seconds: response.seconds,
                end: response.closes_at
              }
            : null;
        }

        if(practice){
          freePicks.current=freePicks.current.map(row=>{
            if(row.seconds!==response.seconds||row.correct!=null)return row;
            const draw=response.history.find(d=>d.closes_at===row.closes_at);
            if(draw)return {...row,result:draw.result,correct:draw.hits.includes(row.choice)};
            return !waiting && row.closes_at<=response.now?{...row,archived:true}:row;
          });
          response.mine=freePicks.current.filter(row=>row.seconds===response.seconds);
        }
        if (!posting.current) {
          setData({
            ...response,
            waitingForRoll: waiting,
            deadline: now + remaining
          });

          if (!practice && !waiting && previous?.seconds === response.seconds && previous.end < response.closes_at) {
            useWallet.getState().reload();
          }
        }

        setSwitching(false);
        setTick(now);
        setError('');

        const grading = response.mine.some(
          item =>
            !item.archived &&
            item.correct == null &&
            item.closes_at <= response.now
        );

        schedule(
          Math.min(
            waiting || grading ? 1800 : 15000,
            Math.max(250, remaining + 180)
          )
        );
      } catch (err) {
        if (controller.signal.aborted) return;

        setSwitching(false);

        setError(
          err.response?.data?.error ||
          'Round update failed. Reconnecting…'
        );

        schedule(
          Math.min(
            30000,
            3000 * 2 ** failures++
          )
        );
      } finally {
        requesting = false;
      }
    }

    function resume() {
      if (!document.hidden) {
        setTick(Date.now());
        load();
      }
    }

    load();

    const interval = setInterval(() => {
      if (!document.hidden) {
        setTick(Date.now());
      }
    }, 250);

    document.addEventListener(
      'visibilitychange',
      resume
    );

    return () => {
      controller.abort();
      clearTimeout(timeout);
      clearInterval(interval);

      document.removeEventListener(
        'visibilitychange',
        resume
      );
    };
  }, [url, timer, refresh, practice, realMoney]);

  function retry() {
    reload(value => value + 1);
  }

  const alert = error && (
    <div role="alert" className="draw-retry">
      {error}

      <button
        type="button"
        onClick={retry}
      >
        Retry
      </button>
    </div>
  );

  if (!data) {
    return (
      <div className="draw-open">
        <Link to="/">
          ‹ Home
        </Link>

        {alert || <LogoSpinner/>}
      </div>
    );
  }

  const {
    seconds,
    closes_at,
    history
  } = data;

  const left = Math.max(
    0,
    Math.ceil(
      (data.deadline - tick) / 1000
    )
  );

  const round = seconds + '-' + closes_at;

  const picks = data.mine.filter(
    item =>
      item.closes_at === closes_at &&
      item.seconds === seconds
  );

  const pick = picks[0];

  const selected =
    selection.round === round
      ? selection.choices || []
      : [];

  const choice = selected[0] || '';

  const cutoff = 5;

  const locked =
    busy ||
    switching ||
    left <= cutoff ||
    !data.enabled;

  const last = history[0]?.result;
  const standard = game !== 'moto';

  function clearSelection() {
    select({});
    setReviewOpen(false);
  }

  function choose(value) {
    if (!value) {
      clearSelection();
      setNotice('');
      return;
    }

    if (locked || posting.current) return;

    if (
      picks.some(
        item => item.choice === value
      )
    ) {
      setNotice(
        value.replace(':', ' ') +
        ' is already placed. Choose another option.'
      );

      return;
    }

    select({
      round,
      choices: [value]
    });

    setNotice('');
    setReviewOpen(true);
  }

  async function submit(betPayload = {}) {
    if (!practice && (realMoney
      ? data.demo !== false || currency !== 'INR' || !Number.isFinite(wallet)
      : !data.demo)) {
      setNotice('Wallet mode changed. Refresh before placing a bet.');
      return;
    }
    if (
      locked ||
      selected.length !== 1 ||
      posting.current ||
      !reviewOpen ||
      Date.now() >=
        data.deadline - cutoff * 1000
    ) {
      return;
    }

    const item = selected[0];
    const amount = Number(betPayload?.amount ?? 1);

    if (!Number.isFinite(amount) || amount <= 0) {
      setNotice('Invalid bet amount.');
      return;
    }

    if(practice){
      if(!Number.isSafeInteger(amount)||amount>practicePoints){
        setNotice('Not enough practice points. Choose a smaller amount.');
        return;
      }
      if(freePicks.current.some(p=>p.seconds===seconds&&p.closes_at===closes_at&&p.choice===item))return;
      const entry={practice:true,choice:item,seconds,closes_at,points:amount,correct:null,submitted_at:new Date().toISOString()};
      freePicks.current=[entry,...freePicks.current].slice(0,100);
      setData(current=>({...current,mine:[entry,...current.mine]}));
      setPracticePoints(points=>points-amount);
      clearSelection();
      setNotice('Saved · '+item.replace(':',' ')+' · −'+amount+' practice points');
      return;
    }

    if (typeof wallet === 'number' && !realMoney && amount > wallet) {
      setNotice(`Insufficient balance (${data.demo ? '₹' : '₹'}${wallet.toFixed(2)} available).`);
      return;
    }

    if (
      picks.some(
        saved => saved.choice === item
      )
    ) {
      clearSelection();

      setNotice(
        'This choice is already placed for this period.'
      );

      return;
    }

    posting.current = true;
    setConfirmed(null);
    setBusy(true);
    setNotice('');

    let savedEntry = null;
    let failure = '';

    try {
      try {
        const { data: entry } = await client.post(
          url,
          {
            seconds,
            closes_at,
            choice: item,
            amount
          },
          { timeout: 10000, headers: realMoney ? {} : {'X-Viewer-Demo':'1'} }
        );

        if (entry?.id == null) {
          throw new Error(
            'Bet confirmation missing'
          );
        }


        if (Number.isFinite(entry.balance)) {
          useWallet.setState(state => state.data?.currency === (realMoney ? 'INR' : 'DEMO')
            ? { data: { ...state.data, balance: entry.balance } }
            : state);
        }

        savedEntry = {
          id: entry.id,
          seconds,
          closes_at,
          choice: item,
          stake: entry.stake ?? amount,
          correct: null
        };

        setData(current => {
          if (!current) return current;

          const alreadyExists = current.mine.some(
            saved =>
              saved.closes_at === closes_at &&
              saved.seconds === seconds &&
              saved.choice === item
          );

          if (alreadyExists) return current;

          return {
            ...current,
            mine: [
              savedEntry,
              ...current.mine
            ]
          };
        });
      } catch (err) {
        failure =
          err.response?.data?.error ||
          err.message ||
          'Request failed';
      }

      clearSelection();

      if (savedEntry) {
        setConfirmed(savedEntry);
      } else {
        setNotice(
          'Bet failed: ' + failure
        );
      }
    } finally {
      posting.current = false;
      setBusy(false);

      reload(value => value + 1);
    }
  }

  const sheet =
    data.enabled &&
    reviewOpen &&
    selected.length === 1 &&
    left > cutoff && (
      <DemoBetSheet
        initialMultiplier={(game === "wingo" || game === "trx") ? winGoMultiplier : 1}
        key={round + '-' + choice}
        game={game}
        data={data}
        availableBalance={practice ? practicePoints : wallet ?? data.balance}
        choice={choice}
        choices={selected}
        selectionMode="single"
        left={left}
        busy={busy}
        locked={locked}
        message={notice}
        cancel={clearSelection}
        submit={submit}
      />
    );

  const sound = standard && (
    <CountdownSound
      enabled={
        data.enabled && !switching
      }
      left={left}
      period={closes_at}
    />
  );

  const instructions = (
    <>
      {rules[game] || rules.wingo}
      {' '}
      {practice?'Practice points have no cash value. Confirming a pick uses points only. Points and picks reset when you leave this game.':<DemoRules demo={data.demo}/>}
    </>
  );

  function changeTimer(value) {
    if (busy) return;

    setSwitching(true);
    watchedRound.current = null;

    setTimer(value);
    clearSelection();
    setNotice('');

    reload(number => number + 1);
  }

  if (game === 'moto') return <>
    {alert}
    <MotoRace key={seconds} data={data} left={left} locked={locked} choose={choose}
      busy={busy} balance={practice?practicePoints:wallet??data.balance}
      notice={notice} changeTimer={changeTimer} picks={picks}/>
    {sheet}
    {confirmed && <BetSuccess demo={data.demo} key={confirmed.id} entry={confirmed}/>}
  </>;

  const Board =
    game === 'k3'
      ? K3
      : game==='5d'?FiveD:WinGo;

  return (
    <>
      {alert}

      {walletError && <button className="member-alert" onClick={useWallet.getState().reload}>{walletError} · Retry</button>}
      <LotteryFrame
        data={data}
        sound={sound}
        left={left}
        busy={busy || switching}
        rules={instructions}
        refresh={retry}
        changeTimer={changeTimer}
        practicePoints={practicePoints}
        walletBalance={wallet}
        currency={currency}
        onDeposit={() => navigate('/wallet')}
        onWithdraw={() => navigate('/account?view=Withdraw')}
      >
        {showRules =>
          game !== 'moto' ? (
            <>
              <Board
                multiplier={winGoMultiplier}
                multipliers={multipliers}
                onMultiplierChange={setWinGoMultiplier}
                key={
                  game === 'k3' || game === '5d'
                    ? seconds
                    : game
                }
                data={data}
                left={left}
                choice={choice}
                selected={selected}
                selectionMode="single"
                locked={locked}
                pick={pick}
                message={notice}
                showRules={showRules}
                choose={choose}
                busy={busy}
              >
                {game !== 'k3' && (
                  <LotteryHistory
                    key={seconds}
                    game={game}
                    seconds={seconds}
                    history={history}
                    mine={data.mine}
                    practice={data.practice} total={data.historyTotal}
                  />
                )}
              </Board>
            </>
          ) : (
            <div className="draw-page">
              <section className="draw-box">
                <div className="flex items-center justify-between">
                  <div>
                    Round ·{' '}
                    <Period ms={closes_at} />

                    <p className="text-muted">
                      Closes at{' '}
                      {time(closes_at)}
                    </p>
                  </div>

                  <b className="text-2xl tabular-nums text-cyan-200">
                    {String(
                      Math.floor(left / 60)
                    ).padStart(2, '0')}
                    :
                    {String(
                      left % 60
                    ).padStart(2, '0')}
                  </b>
                </div>

                <div
                  className={
                    'draw-stage ' + game
                  }
                >
                  {game === 'moto' && (
                    <div
                      className="track"
                      key={round}
                    >
                      🏍️
                    </div>
                  )}

                  <small>
                    Last result{' '}
                    {game === 'moto' &&
                      '· Podium'}
                  </small>

                  <div className="flex justify-center gap-2 py-2">
                    {last
                      ? last.map((number, index) => (
                          <b key={index}>
                            {number}
                          </b>
                        ))
                      : 'First draw pending'}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={showRules}
                  className="w-full"
                >
                  How to play
                </button>
              </section>

              {data.enabled ? (
                <section className="draw-box round-zone">
                  {standard && (
                    <CountdownCover
                      left={left}
                    />
                  )}

                  {Object.entries(
                    data.options
                  ).map(([group, items]) => (
                    <fieldset
                      key={group}
                      disabled={locked}
                    >
                      <legend>
                        {group}
                      </legend>

                      <div
                        className="grid gap-1.5"
                        style={{
                          gridTemplateColumns:
                            'repeat(' +
                            (
                              items.length > 5
                                ? 5
                                : items.length
                            ) +
                            ',1fr)'
                        }}
                      >
                        {items.map(item => {
                          const value =
                            group + ':' + item;

                          const alreadySaved =
                            picks.some(
                              saved =>
                                saved.choice === value
                            );

                          return (
                            <button
                              key={item}
                              type="button"
                              aria-label={
                                group + ' ' + item
                              }
                              className={
                                'option ' + item
                              }
                              disabled={
                                locked ||
                                alreadySaved
                              }
                              aria-pressed={
                                selected.includes(value)
                              }
                              style={
                                standard
                                  ? {
                                      background:
                                        choiceColor(
                                          game,
                                          value
                                        ),
                                      opacity:
                                        alreadySaved
                                          ? 0.5
                                          : 1
                                    }
                                  : undefined
                              }
                              onClick={() =>
                                choose(value)
                              }
                            >
                              {item}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                  ))}

                  <p
                    className="pt-3 text-center"
                    role="status"
                  >
                    {left <= cutoff
                      ? 'Round closing…'
                      : notice ||
                        (
                          pick
                            ? 'Saved · Select another option'
                            : 'Choose a prediction'
                        )}
                  </p>
                </section>
              ) : (
                <p className="draw-box">
                  Predictions paused by admin.
                </p>
              )}

              <p role="status">
                {notice}
              </p>

              {standard ? (
                <LotteryHistory
                  key={seconds}
                  game={game}
                  seconds={seconds}
                  history={history}
                  mine={data.mine}
                  practice={data.practice} total={data.historyTotal}
                />
              ) : (
                <History
                  data={data}
                  game={game}
                />
              )}

              <RoundResults game={game} name={data.name} mine={data.mine}/>
            </div>
          )
        }
      </LotteryFrame>

      {sheet}
      {confirmed && <BetSuccess demo={data.demo} key={confirmed.id} entry={confirmed}/>}
    </>
  );
}
