import {createContext,useContext,useEffect,useState} from 'react';
import {useRemote} from './Member';
import Welcome from './Welcome';
const Context=createContext({});
export const useSite=()=>useContext(Context);
export function Site({children}){
  const {data,error}=useRemote('/games/site',15000);
  useEffect(()=>{
    const {site={},theme={}}=data||{};
    document.title=site.title||'KHELV CLUB';
    const root=document.documentElement.style;
    document.documentElement.toggleAttribute('data-club-theme',Boolean(theme.panel || theme.background || theme.accent));
    for(const k of ['panel','accent','background']){
      if(theme[k])root.setProperty('--club-'+k,theme[k]);else root.removeProperty('--club-'+k);
    }
    let icon=document.querySelector('link[data-club-icon]');
    if(site.favicon||site.logo){
      if(!icon){icon=document.createElement('link');icon.rel='icon';icon.dataset.clubIcon='';document.head.append(icon);}
      icon.href=site.favicon||site.logo;
    }else icon?.remove();
  },[data]);
  return <Context.Provider value={data||{}}>
    {children}
    {(data||error)&&<Welcome settings={data?.splash}/>}
  </Context.Provider>;
}
export function Art({src,alt='',className,fallback=null}){
  const [failed,set]=useState(null);
  return src&&failed!==src?<img src={src} alt={alt} className={className} onError={()=>set(src)} referrerPolicy="no-referrer"/>:fallback;
}
export function Published({section,children}){
  const data=useSite()[section];
  if(!data?.headline&&!data?.description&&!data?.art)return children||null;
  return <article className="member-box">
    <Art src={data.art} className="w-full rounded-lg"/>
    {data.headline&&<h2>{data.headline}</h2>}
    <p className="whitespace-pre-line">{data.description}</p>
  </article>;
}
