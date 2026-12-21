import {useEffect,useRef,useState} from 'react';
import useAuthStore from '../store/authStore';
import {createPortal} from 'react-dom';
import {Faces} from './K3Dice';
import ResultMedal from './ResultMedal';
import './RoundEffects.css';

import {when,periodId} from '../../../shared/ist.mjs';

export function Period({ms}) {
  return <time dateTime={new Date(ms).toISOString()} title={when(ms)+' IST'}>{periodId(ms)}</time>;
}

export function CountdownCover({left}) {
  if (left>5 || left<1) return null;
  return <div className="round-cover" aria-hidden="true">
    <div><b>0</b><b key={left}>{left}</b></div>
  </div>;
}

export function CountdownSound({left,period,enabled}) {
  const ctx=useRef(null);
  const played=useRef('');
  const [muted,setMuted]=useState(()=>localStorage.getItem('club-countdown-muted')==='yes');
  const [ready,setReady]=useState(false);

  function unlock() {
    const Audio=window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    const audio=ctx.current ??= new Audio();
    if (audio.state==='running') setReady(true);
    else audio.resume().then(()=>setReady(audio.state==='running')).catch(()=>setReady(false));
  }
  useEffect(()=>{
    if (muted) return;
    if (navigator.userActivation?.hasBeenActive) unlock();
    document.addEventListener('pointerup',unlock);
    document.addEventListener('keydown',unlock);
    return ()=>{
      document.removeEventListener('pointerup',unlock);
      document.removeEventListener('keydown',unlock);
    };
  },[muted]);
  useEffect(()=>()=>{ctx.current?.close();ctx.current=null;},[]);

  useEffect(()=>{
    const audio=ctx.current;
    const key=period+'-'+left;
    if (!enabled || muted || !ready || left>5 || left<1 || document.hidden ||
        played.current===key || audio?.state!=='running') return;
    played.current=key;
    const oscillator=audio.createOscillator();
    const gain=audio.createGain();
    const now=audio.currentTime;
    oscillator.frequency.value=left===1?1046:784;
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(.105,now+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.19);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now+.2);
  },[enabled,muted,ready,period,left]);

  const label=muted?'Enable countdown sound':ready?'Mute countdown sound':'Countdown sound enabled after first tap';
  return <button className="round-sound" title={label} aria-label={label}
    aria-pressed={!muted} onClick={()=>{
      if (muted) unlock();
      localStorage.setItem('club-countdown-muted',muted?'no':'yes');
      setMuted(!muted);
    }}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 9H7L12 4V20L7 15H3Z"/>
      <path d={muted?'M16 9L22 15M16 15L22 9':'M16 8Q20 12 16 16M19 5Q26 12 19 19'}/>
    </svg>
  </button>;
}

export function numberColors(n) {
  const colors=[n%2?'Green':'Red'];
  if (n===0 || n===5) colors.push('Violet');
  return colors;
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2
});

function displayAmount(value, demo) {
  return demo ? '₹ ' + Number(value).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}) : inr.format(value);
}

export function BetSuccess({entry, demo}) {
  return createPortal(
    <div className="bet-success-layer">
      <div className="bet-success" role="status" aria-live="polite">
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="22" fill="#16be83"/>
          <path d="M13 24l7 7 15-15" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        <strong>Bet successful</strong>
        <span>{entry.choice.replace(':', ' ')} · {displayAmount(entry.stake, demo)}</span>
      </div>
    </div>, document.body
  );
}

function ResultTags({game, result}) {
  const sum = result.reduce((a,b) => a + Number(b), 0);
  if (game === 'k3') return <><Faces values={result}/><b>Sum {sum}</b></>;
  if (game === '5d') return <><b>{result.join(' · ')}</b><b>Sum {sum}</b></>;
  if (game === 'moto') return <b>{result.map((n,i) => ['1st','2nd','3rd'][i]+' · '+n).join('   ')}</b>;
  const colors = numberColors(sum);
  return <div className={'win-tags ' + colors.join(' ')}>
    <b>{colors.join(' ')}</b><b>{sum}</b><b>{sum >= 5 ? 'Big' : 'Small'}</b>
  </div>;
}

function ResultDialog({round, game, name, dismiss}) {
  const ref = useRef(null);
  const [auto, setAuto] = useState(true);
  const demo = useAuthStore(s => s.user?.demo);
  const {result, seconds, closes_at, won, bonus} = round;
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    if (!auto) return;
    const id = setTimeout(dismiss, 3000);
    return () => clearTimeout(id);
  }, [auto, dismiss]);

  return createPortal(
    <dialog className={'round-win ' + (won ? 'is-win' : 'is-loss')} ref={ref}
      aria-labelledby="round-heading" onCancel={e => {e.preventDefault(); dismiss();}}>
      <ResultMedal won={won}/>
      <section>
        <h2 id="round-heading">{won ? 'Congratulations' : 'Sorry'}</h2>
        <div className="win-result">
          <span>{game === 'moto' ? 'Race results' : 'Lottery results'}</span>
          <ResultTags game={game} result={result}/>
        </div>
        <div className="win-slot">
          <div className="win-ticket">
            {round.practice?<strong>{won?'Correct prediction':'Missed prediction'}</strong>:won ? <><b>Bonus</b><strong>{bonus == null ? '—' : displayAmount(bonus, demo)}</strong></>
              : <strong>Lose</strong>}
            <small>Period: {name} {seconds < 60 ? seconds+'sec' : seconds/60+' Min'}</small>
            <small><Period ms={closes_at}/></small>
          </div>
        </div>
        <label><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)}/> 3 seconds auto close</label>
      </section>
      <button type="button" aria-label="Close result" onClick={dismiss}>
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 7L25 25M25 7L7 25" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></svg>
      </button>
    </dialog>, document.body
  );
}

// A period can contain several choices. Wait for the final settlement and show
// one receipt, without replaying old results on page load or on each poll.
export function RoundResults({game, name, mine}) {
  const pending = useRef(new Set());
  const [queue, setQueue] = useState([]);
  useEffect(() => {
    const groups = new Map();
    for (const row of mine) {
      if (row.archived) continue;
      const key = row.seconds + '-' + row.closes_at;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    const fresh = [];
    const next = new Set();
    for (const [key, rows] of groups) {
      if (rows.some(row => row.correct == null)) {
        next.add(key);
        continue;
      }
      if (!pending.current.has(key)) continue;
      const {result, seconds, closes_at} = rows[0];
      if (!Array.isArray(result) || !result.length) continue;
      const wins = rows.filter(row => Number(row.correct) === 1);
      const amounts = wins.map(row => row.payout === undefined ? row.earned : row.payout);
      const bonus = amounts.every(value => value != null && Number.isFinite(Number(value)))
        ? amounts.reduce((total, value) => total + Math.round(Number(value) * 100), 0) / 100
        : null;
      fresh.push({key, practice:!!rows[0].practice, seconds, closes_at, result, won: wins.length > 0, bonus});
    }
    pending.current = next;
    if (fresh.length) setQueue(current => current.concat(fresh));
  }, [mine]);
  const dismiss = useRef(() => setQueue(current => current.slice(1))).current;
  return queue.length ? <ResultDialog key={queue[0].key} round={queue[0]} game={game} name={name} dismiss={dismiss}/> : null;
}
