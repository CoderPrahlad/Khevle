import {useEffect,useRef,useState} from 'react';
import client from '../api/client';
import './SlidePuzzle.css';

let previous = -1;
const puzzleClient = Array.from(crypto.getRandomValues(new Uint8Array(16)), b=>b.toString(16).padStart(2,'0')).join('');
export default function SlidePuzzle({action, busy, submit, cancel}) {
  const dialog = useRef(null);
  const sending = useRef(false);
  const [round,reload] = useState(0);
  const [image,setImage] = useState(null);
  const [x,move] = useState(0);
  const [notice,show] = useState('');
  useEffect(()=>{
    const el = dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{
    const controller = new AbortController();
    client.get('/auth/puzzle',{params:{action,previous},headers:{'X-Puzzle-Client':puzzleClient},signal:controller.signal,timeout:15000})
      .then(({data})=>{
        if (controller.signal.aborted) return;
        previous = data.photo;
        setImage(data);
      }).catch(()=>{if (!controller.signal.aborted) show('Could not load puzzle. Tap refresh to retry.');});
    return ()=>controller.abort();
  },[round,action]);
  function refresh(message='') {
    move(0);
    setImage(null);
    show(message);
    reload(n=>n+1);
  }
  async function verify(value) {
    if (sending.current || busy || !image || !value) return;
    sending.current = true;
    try {
      const retry = await submit({id:image.id,x:value});
      if (retry) refresh(retry);
    } finally {sending.current=false;}
  }
  return <dialog ref={dialog} className="slide-puzzle" aria-label="Slide the piece into the gap"
    onCancel={e=>{e.preventDefault(); if (!busy) cancel();}}>
    <div className="slide-scene">
      {image ? <>
        <img alt="Puzzle landscape" src={image.board} draggable="false"/>
        <img alt="" src={image.piece} draggable="false" style={{
          left:x/image.width*100+'%',top:image.y/image.height*100+'%',width:image.size/image.width*100+'%'}}/>
      </> : <span role="status">{notice || 'Loading puzzle...'}</span>}
    </div>
    <div className="slide-track" style={{'--progress':x/(image ? image.width-image.size : 424)*88+'%'}}>
      <span>{busy ? 'Checking...' : 'Hold and slide'}</span>
      <input type="range" min="0" max={image ? image.width-image.size : 424} value={x}
        aria-label="Slide to fit the piece, then press Enter" disabled={!image || busy}
        onChange={e=>move(e.target.valueAsNumber)}
        onPointerUp={e=>verify(e.currentTarget.valueAsNumber)}
        onPointerCancel={()=>move(0)}
        onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();verify(e.currentTarget.valueAsNumber);}}}/>
      <b aria-hidden="true" style={{left:'var(--progress)'}}>&raquo;</b>
    </div>
    <footer>
      <button type="button" disabled={busy} onClick={()=>refresh()} aria-label="New image">&#8635;</button>
      <small role="status">{image && notice}</small>
      <button type="button" disabled={busy} onClick={cancel} aria-label="Close">&times;</button>
    </footer>
  </dialog>;
}
