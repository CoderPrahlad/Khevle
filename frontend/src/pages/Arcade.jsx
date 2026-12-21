import {useEffect, useState} from 'react';
import client from '../api/client';
import {errorText} from '../components/Member';
import './Arcade.css';

const waters = {
  dragonmaster:   {target:'🐉', name:'dragons',     seconds:25, speed:5, tint:'#ad304d', bonus:'🔥'},
  caishenfishing: {target:'🐲', name:'sea dragons', seconds:28, speed:6, tint:'#008777', bonus:'🔮'},
  happyfishing:   {target:'🦈', name:'sharks',      seconds:30, speed:7, tint:'#1660ac', bonus:'🐚'},
  royalfishing:   {target:'🐟', name:'marlin',      seconds:25, speed:5, tint:'#384bca', bonus:'👑'},
  megafishing:    {target:'🐙', name:'octopuses',   seconds:20, speed:4, tint:'#8038a4', bonus:'⭐'},
  dragonfishing:  {target:'🐠', name:'golden koi',  seconds:22, speed:4, tint:'#bb6515', bonus:'💎'}
};
export const arcadeCodes = new Set(['koolbet','v8poker','365',...Object.keys(waters)]);

function mix(items) {
  const result = [...items];
  for(let i = result.length-1; i>0; i--){
    const j = Math.floor(Math.random()*(i+1));
    [result[i],result[j]] = [result[j],result[i]];
  }
  return result;
}

const ranks = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const deck = () => mix(Array.from({length:52},(_,i)=>i));

function Card({id, hidden=false}) {
  const suit = ['♠','♥','♣','♦'][Math.floor(id/13)];
  return <span className="arc-card" data-back={hidden} data-red={suit==='♦'||suit==='♥'}>
    {hidden?'K':<>{ranks[id%13]}<span>{suit}</span></>}
  </span>;
}

function Pairs({finish}){
  const [cards] = useState(()=>mix([0,1,2,3,4,5,13,14,15,16,17,18]));
  const [turned,turn] = useState([]);
  const [matched,match] = useState([]);
  const [moves,count] = useState(0);
  useEffect(()=>{
    if(turned.length!==2)return;
    const timer=setTimeout(()=>{
      if(cards[turned[0]]%13===cards[turned[1]]%13){
        const found=[...matched,...turned];
        match(found);
        if(found.length===12)finish('Six pairs in '+moves+' moves');
      }
      turn([]);
    },500);
    return ()=>clearTimeout(timer);
  },[turned,matched,cards,moves,finish]);
  return <>
    <h2>Find the pairs</h2>
    <p>Match the ranks of two cards, regardless of suit.</p>
    <div className="arc-deck pairs">{cards.map((card,i)=>{
      const visible=turned.includes(i)||matched.includes(i);
      return <button key={i} disabled={visible||turned.length===2} aria-label={visible?undefined:'Turn card '+(i+1)}
        onClick={()=>{turn([...turned,i]);if(turned.length)count(moves+1);}}>
        <Card id={card} hidden={!visible}/>
      </button>;
    })}</div>
    <strong>{matched.length/2} / 6 pairs · {moves} moves</strong>
  </>;
}

function handName(cards) {
  const values=cards.map(c=>c%13).sort((a,b)=>a-b);
  const counts=[...new Set(values)].map(v=>values.filter(n=>v===n).length);
  const flush=cards.every(c=>Math.floor(c/13)===Math.floor(cards[0]/13));
  const straight=counts.length===5&&(values[4]-values[0]===4||values.join()==='0,1,2,3,12');
  if(straight&&flush)return values[0]===8?'Royal flush':'Straight flush';
  if(counts.includes(4))return 'Four of a kind';
  if(counts.includes(3)&&counts.includes(2))return 'Full house';
  if(flush)return 'Flush';
  if(straight)return 'Straight';
  if(counts.includes(3))return 'Three of a kind';
  if(counts.length===3)return 'Two pair';
  if(counts.includes(2))return 'One pair';
  return 'High card '+ranks[values[4]];
}

function Draw({finish,done}){
  const [cards] = useState(deck);
  const [hand,deal]=useState(cards.slice(0,5));
  const [held,hold]=useState([]);
  function draw(){
    const result=hand.map((c,i)=>held.includes(i)?c:cards[5+i]);
    deal(result);
    finish(handName(result));
  }
  return <>
    <h2>Five-card draw</h2>
    <p>Tap cards to hold them. Draw once to replace the rest.</p>
    <div className="arc-deck">{hand.map((c,i)=><button key={i} disabled={done}
      aria-pressed={held.includes(i)} onClick={()=>hold(held.includes(i)?held.filter(k=>k!==i):[...held,i])}>
      <Card id={c}/><small>{held.includes(i)?'Held':' '}</small></button>)}</div>
    {!done&&<><strong>{handName(hand)}</strong>
      <button className="member-primary" onClick={draw}>{held.length===5?'Keep this hand':'Draw cards'}</button></>}
  </>;
}

function HighLow({finish,done}){
  const [cards]=useState(deck);
  const [turn,next]=useState(0);
  const [score,update]=useState(0);
  const [notice,say]=useState('');
  function choose(sign){
    const difference=cards[turn+1]%13-cards[turn]%13;
    const right=Math.sign(difference)===sign;
    const total=score+Number(right);
    update(total);next(turn+1);
    say(!difference?'Same rank, no point':right?'Correct!':'Missed');
    if(turn===9)finish(total+' / 10 correct');
  }
  return <>
    <h2>Higher or lower?</h2>
    <p>Guess the next card’s rank. Ace is high, ties score zero.</p>
    <div className="arc-deck hilo">
      {turn>0&&<Card id={cards[turn-1]}/>}<Card id={cards[turn]}/>{!done&&<Card hidden id={0}/>}
    </div>
    <strong aria-live="polite">{notice&&notice+' · '}{score} points · {turn} / 10</strong>
    {!done&&<div className="arc-actions"><button onClick={()=>choose(1)}>Higher ↑</button>
      <button onClick={()=>choose(-1)}>Lower ↓</button></div>}
  </>;
}

const creatures=Object.values(waters).map(w=>w.target);
function Creature({symbol}){
  const i=creatures.indexOf(symbol);
  if(i===-1)return symbol;
  return <span aria-hidden="true" className="arc-creature"
    style={{backgroundPosition:(i%3)*50+'% '+Math.floor(i/3)*100+'%'}}/>;
}

function Fishing({water,finish,done}){
  const {target,bonus,seconds,speed,name}=water;
  function nextShoal(){
    const others=mix(creatures.filter(t=>t!==target)).slice(0,3);
    return mix([target,bonus,...others]);
  }
  const [end,start]=useState(0);
  const [left,tick]=useState(seconds);
  const [score,update]=useState(0);
  const [wave,spawn]=useState(0);
  const [catchId,catchFish]=useState(-1);
  const [shoal,fill]=useState(nextShoal);
  useEffect(()=>{
    if(!end||done)return;
    const timer=setInterval(()=>tick(Math.max(0,Math.ceil((end-Date.now())/1000))),150);
    return ()=>clearInterval(timer);
  },[end,done]);
  useEffect(()=>{
    if(!done&&!left)finish(score+' points in '+seconds+'s');
  },[left,done,finish,score,seconds]);
  function hook(symbol,i){
    if(Date.now()>=end)return;
    const hit=symbol===target;
    update(n=>Math.max(0,n+(hit?2:symbol===bonus?1:-1)));
    if(hit){
      spawn(n=>n+1);fill(nextShoal());catchFish(-1);
    }else if(symbol===bonus)catchFish(i);
  }
  return <>
    <h2>Catch the {name}</h2>
    <p className="arc-guide"><Creature symbol={target}/> +2 points · {bonus} +1 bonus · Others −1</p>
    <div className="arc-hud" role="status"><b>{left}s</b><strong>{score} points</strong></div>
    <div className="arc-water" style={{'--tint':water.tint}}>
      {!end?<button className="member-primary" onClick={()=>start(Date.now()+seconds*1000)}>Start fishing</button>:
        done?<span className="arc-trophy"><Creature symbol={target}/></span>:
        shoal.map((symbol,i)=><div className="arc-lane" key={wave+'-'+i}>
          {i!==catchId&&<button aria-label={symbol===target?'Catch target':symbol===bonus?'Catch bonus':'Other creature'}
            style={{animationDuration:speed+(i%3)*.55+'s',animationDelay:-(i*1.7+wave*.63)+'s'}}
            onClick={()=>hook(symbol,i)}><Creature symbol={symbol}/></button>}
        </div>)}
    </div>
  </>;
}

export default function Arcade({game}){
  const [result,finish]=useState('');
  const [state,set]=useState('');
  const [message,say]=useState('');
  const Board=({koolbet:Pairs,v8poker:Draw,365:HighLow})[game.slug]||Fishing;
  async function save(){
    set('pending');say('');
    try{
      await client.post('/games/arcade/finish',{code:game.slug},{timeout:10000});
      set('saved');say('Saved. This game counts once on today’s leaderboard.');
    }catch(err){set('');say(errorText(err));}
  }
  return <section className="member-box arc-table">
    <img className="arc-hero" src={'/images/games/'+game.slug+'.webp'} alt=""/>
    <Board water={waters[game.slug]} done={Boolean(result)} finish={finish}/>
    {result&&<div className="arc-result" role="status">
      <h2>{result}</h2>
      {state!=='saved'&&<button className="member-primary" disabled={!!state} onClick={save}>
        {state?'Saving…':'Save to leaderboard'}
      </button>}
      {message&&<p>{message}</p>}
    </div>}
    <small>Free arcade · No entry cost or prizes</small>
  </section>;
}
