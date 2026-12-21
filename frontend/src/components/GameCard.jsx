import {lotteryIds} from './ClubNotice';
﻿import { Link } from 'react-router-dom';
import HomeImage from './HomeImage.jsx';

export default function GameCard({ game, onNotice, onLottery }) {
  const Card = lotteryIds.has(game.id) ? Link : 'button';
  const action = Card==='button' ? {type:'button','aria-haspopup':'dialog',onClick:()=>onNotice(game)} : {
    to: '/game/' + game.id,
    onPointerEnter: () => import('../pages/Game.jsx').catch(() => {}),
    onClick: e => {
      if (e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      onLottery(game.id);
    }
  };
  return (
    <Card
      {...action}
      className="club-card"
      style={{
        '--from': game.from || '#24358c',
        '--to': game.to || '#4057d7'
      }}
    >
      <HomeImage id={game.artId || game.id} upload={game.thumbnail} />
      {(game.isNew||game.featured||game.popular)&&<small className="club-tag">{game.isNew?'NEW':game.featured?'₹':'HOT'}</small>}
      <strong>
        {game.title}
      </strong>
    </Card>
  );
}
