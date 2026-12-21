import {useState} from 'react';
import GameCard from './GameCard.jsx';

export default function SectionPanel({section,onNotice,onLottery}){
  const [page,setPage]=useState(0);
  const [all,expand]=useState(false);
  const pages=Math.ceil(section.games.length/6);
  const index=Math.max(0,Math.min(page,pages-1));
  const games=all?section.games:section.games.slice(index*6,index*6+6);
  function move(delta){expand(false);setPage(index+delta);}
  return <section id={'sec-'+section.id} className="club-panel">
    <div className="club-section-title">
      <h2>{section.title}</h2>
      {pages>1&&<>
        <button aria-pressed={all} onClick={()=>expand(!all)}>{all?'Less':'All'}</button>
        <button aria-label={'Previous '+section.title} disabled={!index} onClick={()=>move(-1)}>‹</button>
        <button aria-label={'Next '+section.title} disabled={index+1>=pages} onClick={()=>move(1)}>›</button>
      </>}
    </div>
    <div className="grid grid-cols-3">
      {games.map(game=><GameCard key={game.artId || game.id} game={game} onNotice={onNotice} onLottery={onLottery}/>)}
    </div>
  </section>;
}