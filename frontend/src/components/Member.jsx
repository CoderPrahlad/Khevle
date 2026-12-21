import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {motion,useReducedMotion} from 'framer-motion';
import client from '../api/client';
import './Member.css';


export const coins=value=>Number(value).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
export {when} from '../../../shared/ist.mjs';
export const errorText=e=>e.response?.data?.error || 'Could not connect. Please retry.';

export function useRemote(path,interval=0) {
  const [result,setResult]=useState({});
  const manual=useRef(null);
  useEffect(()=>{
    if(!path) return;
    const controller=new AbortController();
    let timeout,pending=false,hydrated=false;
    async function load(force=false){
      if(pending || controller.signal.aborted) return;
      clearTimeout(timeout);
      if(force!==true && document.hidden && interval && hydrated){timeout=setTimeout(load,interval);return;}
      pending=true;
      try {
        const {data}=await client.get(path,{signal:controller.signal,timeout:12000});
        if(!controller.signal.aborted){hydrated=true;setResult({path,data});}
      } catch(e) {
        if(!controller.signal.aborted) setResult(r=>({...r,error:errorText(e)}));
      }
      pending=false;
      if(interval && !controller.signal.aborted) timeout=setTimeout(load,interval);
    }
    manual.current=()=>load(true);
    load();
    if(interval) window.addEventListener('focus',load);
    return ()=>{manual.current=null;controller.abort();clearTimeout(timeout);window.removeEventListener('focus',load);};
  },[path,interval]);
  return {data:result.path===path?result.data:null,error:result.error,reload:()=>manual.current?.()};
}

export function Loading({state}) {
  return state.error?<button className="member-alert" onClick={state.reload}>{state.error} · Retry</button>
    : !state.data?<p className="p-5 text-muted">Loading…</p>:null;
}
const paths={
  copy:'M9 8H21V21H9Z M15 5V3H3V15H6',
  member:'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7 M4 21V19Q4 14 12 14T20 19V21 M18 12H23M20.5 9.5V14.5',
  wallet:'M20 7H5A2 2 0 0 1 5 3H18V7M3 5V18Q3 21 6 21H21V8 M22 11H16A3 3 0 0 0 16 17H22Z',
  gift:'M2 8H22V12H2ZM4 13V21H20V13 M12 8V21 M12 8C4 8 4 2 7 2Q11 2 12 8Q14 2 17 2C21 2 20 8 12 8Z',
  medal:'M5 3L8 10M9 3L12 9M18 3L15 10 M19 15A7 7 0 1 1 5 15A7 7 0 1 1 19 15 M12 12V18M9 15H15',
  trophy:'M6 3H18V8Q18 15 12 15Q6 15 6 8Z M6 5H2Q2 12 7 12M18 5H22Q22 12 17 12 M12 15V21M7 21H17',
  list:'M4 4H20V21H4Z M8 9H16M8 13H16M8 17H13',
  chart:'M4 19V12H7V19ZM11 19V4H14V19ZM18 19V9H21V19Z',
  bell:'M4 17H20L18 13V9Q18 3 12 3Q6 3 6 9V13Z M10 20Q12 23 14 20',
  help:'M3 14V12A9 9 0 0 1 21 12V17Q21 21 13 21 M3 12H7V18H3Z M17 12H21V17H17Z',
  gear:'M12 2V5M12 19V22M2 12H5M19 12H22M5 5L7 7M17 17L19 19M5 19L7 17M17 7L19 5 M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12 M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
  plus:'M12 4V20M4 12H20',
  mail:'M3 5H21V19H3Z M3 5L12 13L21 5',
  calendar:'M3 5H21V21H3Z M3 10H21M8 3V7M16 3V7 M8 15L11 18L16 13',
  power:'M12 2V12 M6 5A9 9 0 1 0 18 5',
  home:'M2 11L12 3L22 11M5 10V21H10V15H14V21H19V10',
};
export function Icon({name,size=24}){
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name] || paths.list}/></svg>;
}

export function MemberPage({title,children,action,backTo="/"}) {
  const reduced=useReducedMotion();
  return <motion.div className="member" initial={reduced?false:{opacity:.35,y:5}} animate={{opacity:1,y:0}}>
    {title && <header><Link to={backTo} aria-label={backTo === "/" ? "Home" : "Back"}>‹</Link><h1>{title}</h1><div>{action}</div></header>}
    {children}
  </motion.div>;
}
export function Panel({title,onClose,children}) {
  const ref=useRef(null);
  useEffect(()=>{const el=ref.current;el.showModal();return ()=>el.close();},[]);
  return <dialog ref={ref} className="member-modal" aria-label={title} onCancel={onClose}
    onClick={e=>{if(e.target===ref.current)onClose();}}>
    <div><button className="float-right text-2xl" aria-label="Close" onClick={onClose}>×</button>
      <h2>{title}</h2>{children}</div>
  </dialog>;
}
export function Row({icon,title,sub,onClick,to,end}) {
  const content=<><Icon name={icon}/><span>{title}{sub && <small>{sub}</small>}</span><b>{end || '›'}</b></>;
  return to?<Link className="member-row" to={to}>{content}</Link>:<button className="member-row" onClick={onClick}>{content}</button>;
}
export function Tile({icon,title,to,onClick}) {
  const inside=<><i><Icon name={icon} size={27}/></i><span>{title}</span></>;
  return to?<Link to={to}>{inside}</Link>:<button onClick={onClick}>{inside}</button>;
}
export function Copy({text,children,className}) {
  const [status,set]=useState('');
  async function copy(){
    try {await navigator.clipboard.writeText(text);set('Copied');setTimeout(()=>set(''),1800);}
    catch {window.prompt('Copy this value',text);}
  }
  return <button onClick={copy} className={className || 'member-copy'}>{status || children}<Icon name="copy" size={15}/></button>;
}
export function Avatar({id}){
  const n=Number(id?.split(':')[1])||1;
  return <svg viewBox="0 0 72 72" className="member-avatar" aria-hidden="true">
    <circle cx="36" cy="36" r="36" fill={['#fecc93','#99d6ff','#ff96bc','#74ffd7','#b4abff','#fceb79'][n-1]}/>
    <path fill="#242967" d="M5 68Q36 30 67 68L36 85Z"/>
    <path fill={n%2?'#462141':'#1d354e'} d="M11 53Q4 6 36 6T61 53Z"/>
    <ellipse cx="36" cy="34" rx="19" ry="21" fill={n%3?'#ffceac':'#d99270'}/>
    <path d={n%2?'M15 31Q14 4 38 8Q57 7 58 31L37 18Q32 27 15 31':'M14 27L13 8L25 12L42 2L45 11L57 9L59 26Z'} fill={n%2?'#462141':'#1d354e'}/>
    <path d="M28 34v3M44 34v3M32 44q4 4 8 0" stroke="#512638" strokeWidth="3" strokeLinecap="round" fill="none"/>
    {n>3&&<path stroke="#28254a" strokeWidth="3" d="M20 31h14v9H20zM38 31h14v9H38zM34 34h4" fill="none"/>}
  </svg>;
}
