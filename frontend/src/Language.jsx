import {useSyncExternalStore} from 'react';
import phrases from './phrases.json';

const languages = [
  ['en','English'],['hi','Hindi'],['bn','Bengali'],['mr','Marathi'],['gu','Gujarati'],
  ['ta','Tamil'],['te','Telugu'],['kn','Kannada'],['pa','Punjabi']
].map(([id,name])=>({id,name,native:new Intl.DisplayNames([id],{type:'language'}).of(id)}));
const key='club.language';
function read(){
  try{return languages.find(l=>l.id===localStorage.getItem(key))||languages[0];}
  catch{return languages[0];}
}
let current=read();
document.documentElement.lang=current.id;
const listeners=new Set();
function subscribe(cb){listeners.add(cb);return ()=>listeners.delete(cb);}
function change(lang){
  current=lang;
  document.documentElement.lang=lang.id;
  listeners.forEach(fn=>fn());
}
function select(id){
  const lang=languages.find(l=>l.id===id);
  if(!lang)return;
  try{localStorage.setItem(key,id);}catch{}
  change(lang);
}
window.addEventListener('storage',event=>{if(event.key===key||!event.key)change(read());});
export function useLanguage(){
  const lang=useSyncExternalStore(subscribe,()=>current);
  const index=languages.indexOf(lang)-1;
  return {lang,t:key=>phrases[key]?.[index]||key};
}
export function LanguageButton(){
  const {lang,t}=useLanguage();
  return <label className="auth-lang">
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20M4 6h16M4 18h16"/>
    </svg>{lang.id.toUpperCase()}
    <select aria-label={t('Language')} value={lang.id} onChange={e=>select(e.target.value)}>
      {languages.map(l=><option key={l.id} value={l.id} lang={l.id}>{l.native} · {l.name}</option>)}
    </select>
  </label>;
}
export function LanguageList(){
  const {lang,t}=useLanguage();
  return <section className="hub"><div className="hub-hero"><b>{lang.native}</b><p>{t('Choose a language for this device.')}</p></div>
    <div className="hub-languages">{languages.map(l=><button key={l.id} type="button" aria-pressed={lang===l} onClick={()=>select(l.id)}>
      <i>{l.id.toUpperCase()}</i><span lang={l.id}>{l.native}</span><small>{l.name}</small><b>{lang===l?'✓':''}</b>
    </button>)}</div>
  </section>;
}
