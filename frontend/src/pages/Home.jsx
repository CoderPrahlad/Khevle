import {LogoSpinner} from '../components/TabTransition';
import {prepareGame} from '../api/round';
import {Fragment,useRef} from 'react';
import FloatingButtons from '../components/FloatingButtons';
import HomeImage from '../components/HomeImage';
import {useState,useEffect} from 'react';
import {useLocation,useNavigate} from 'react-router-dom';
import ClubNotice from '../components/ClubNotice';
﻿import {useSite} from '../components/Site';
import Header from '../components/Header.jsx';
import Leaderboard from '../components/Leaderboard.jsx';
import BannerSlider from '../components/BannerSlider.jsx';
import AnnouncementBar from '../components/AnnouncementBar.jsx';
import CategoryStrip from '../components/CategoryStrip.jsx';
import SectionPanel from '../components/SectionPanel.jsx';
import HzuraGames from '../components/HzuraGames.jsx';
import {Loading,useRemote} from '../components/Member';
import { sections } from '../data/games.js';
import './Home.css';

const art = new Map(sections.flatMap(s=>s.games).map(g=>[g.id,g]));

const order = ['popular', 'slots', 'lottery', 'original', 'mini'];
const priority = id => order.includes(id) ? order.indexOf(id) : order.length;

export default function Home() {
  const location=useLocation(),navigate=useNavigate();
  const pending = useRef(null);
  const [opening, setOpening] = useState(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function openLottery(id) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setOpening({id});
    try {
      await Promise.all([import('./Game.jsx'), prepareGame(id, controller.signal)]);
      if (!controller.signal.aborted) navigate('/game/' + id);
    } catch {
      if (!controller.signal.aborted) {
        controller.abort();
        setOpening({id, failed:true});
      }
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }
  const [notice,show]=useState(()=>location.state?.welcome?{}:null);
  useEffect(()=>{
    if(location.state?.welcome)navigate('/',{replace:true,state:null});
  },[location.state,navigate]);
  const {site,bannerArt}=useSite();
  const catalogue=useRemote('/games',30000);
  const banners=useRemote('/games/banners',30000);
  const alerts=useRemote('/games/announcements',30000);
  if(!catalogue.data&&!catalogue.error)return <>
    <Header/>
    <div className="catalogue-loading" role="status" aria-label="Loading games">
      <div className="club-banner"/>
      <div className="catalogue-cards">{Array.from({length:9},(_,i)=><span key={i}/>)}</div>
    </div>
  </>;
  const preview = !catalogue.data && !!catalogue.error;
  const categories=catalogue.data?.categories.map(c=>({
    title:c.name,image:c.image,id:c.slug,games:c.games.map(g=>({
      from:'#233487',to:'#396aee',icon:'🎮',...art.get(g.slug),id:g.slug,launchable:g.launchable,title:g.name,thumbnail:g.thumbnail,featured:g.featured,isNew:g.isNew,popular:g.popular
    }))
  })) || (preview ? [...sections] : []);
  const byId=new Map(categories.flatMap(c=>c.games).map(game=>[game.id,game]));
  const kraken=byId.get('power-of-the-kraken');
  const mini=categories.find(c=>c.id==='mini');
  if(mini){
    const aviator=byId.get('aviator');
    const first=[aviator&&{...aviator,artId:'aviator-mini',thumbnail:null},byId.get('cricket'),
      byId.get('go-rush'),byId.get('chicken-road-2'),aviator,byId.get('vortex')].filter(Boolean);
    mini.games=[...first,...mini.games.filter(g=>!first.some(f=>f.id===g.id))];
  }
  categories.sort((a,b) => priority(a.id) - priority(b.id));
  const featureAfter = categories.find(c => c.id === 'lottery')?.id ?? categories[0]?.id;
  return (
    <>
      <Header />
      {opening && <div className="game-opening">
        {opening.failed ? <div role="alert">Unable to load game.
          <button onClick={() => openLottery(opening.id)}>Retry</button>
        </div> : <LogoSpinner/>}
        <button onClick={() => {pending.current?.abort(); pending.current=null; setOpening(null);}}>Cancel</button>
      </div>}
      {site?.maintenance&&<p className="px-3 py-2 text-sm text-amber-200 break-words">{site.maintenance}</p>}
      {preview ? <button className="club-retry" onClick={catalogue.reload}>Offline preview · Retry connection</button> : <Loading state={catalogue}/>}
      {categories.length>0 && <BannerSlider art={bannerArt} categories={categories} banners={banners.data?.banners||[]}/>}
      <AnnouncementBar announcements={alerts.data?.announcements || []}/>
      {categories.length>0 && <CategoryStrip categories={[...categories,{id:'hzura',title:'HZURA',image:'/images/categories/original.webp'}]}/>}
      {categories.map(section => <Fragment key={section.id}>
        <SectionPanel onLottery={openLottery} section={section} onNotice={game=>show({game})}/>
        {section.id===featureAfter && kraken && <button className="kraken-feature" type="button"
          aria-haspopup="dialog" onClick={()=>show({game:kraken})}>
          <span className="kraken-cover"><HomeImage id={kraken.id} upload={kraken.thumbnail}/>
            <b>POWER OF THE<br/>KRAKEN</b></span>
          <span className="kraken-info">
            <strong>{kraken.title.replace(/\s+/g,'')}</strong>
            <small>Sample stats</small>
            <span>★★★★★ <em>5.0 | Score</em></span>
            <span>Slot Game <em>#01 | Rank</em></span>
            <span>300K Winner <em>1500x | Max Win</em></span>
            <b>Play Now</b>
          </span>
        </button>}
      </Fragment>)}
      {catalogue.data && categories.length===0 && <p className="p-5">No games available right now.</p>}
      <HzuraGames/>
      <Leaderboard/>
      <FloatingButtons/>
      {notice&&<ClubNotice game={notice.game} onClose={()=>show(null)}/>}
    </>
  );
}
