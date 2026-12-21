import {useEffect,useState} from 'react';
import {api} from './api';
import './ThemeControl.css';

const defaults={
  adminTheme:{background:'#080f20',panel:'#101e38',accent:'#205fc3'},
  theme:{background:'#13132d',panel:'#1d2262',accent:'#1275ef'}
};
const presets=[
  ['Ocean','#061a25','#0e3241','#007c87'],
  ['Violet','#120e23','#281e48','#7542ce'],
  ['Forest','#071c18','#13362d','#087a59'],
  ['Rose','#200e1a','#41203a','#b9336c']
];

function Palette({section,title,initial,readOnly}){
  const [colors,set]=useState({...defaults[section],...initial});
  const [busy,lock]=useState(false);
  const [message,notify]=useState('');
  function change(value){set(value);notify('Unsaved changes');}
  async function save(){
    if(readOnly||busy)return;
    lock(true);
    try{
      await api('/studio/pages/'+section,{method:'PUT',body:colors});
      if(section==='adminTheme')window.dispatchEvent(new Event('club:branding'));
      notify(section==='theme'?'Saved. Open user panels refresh within 15 seconds.':'Admin theme saved.');
    }catch(e){notify(e.message);}
    finally{lock(false);}
  }
  return <section className="surface">
    <h2>{title}</h2>
    <div className="palette-preview" style={{background:colors.background}}>
      <div style={{background:colors.panel,borderLeft:'4px solid '+colors.accent}}>
        <strong>{section==='theme'?'Wallet balance':'Dashboard'}</strong>
        <span style={{background:colors.accent}}>{section==='theme'?'Deposit':'View details'}</span>
      </div>
    </div>
    <fieldset disabled={busy||readOnly}>
      <div className="palette-options">{presets.map(([name,background,panel,accent])=>
        <button key={name} onClick={()=>change({background,panel,accent})}>
          <i style={{background:accent}}/>{name}
        </button>)}</div>
      {Object.entries(colors).map(([key,value])=><label key={key}>{key}
        <code>{value.toUpperCase()}</code>
        <input type="color" value={value} aria-label={title+' '+key}
          onChange={e=>change({...colors,[key]:e.target.value})}/>
      </label>)}
      <div className="palette-options">
        <button className="primary" onClick={save}>{busy?'Saving…':'Save theme'}</button>
        <button onClick={()=>change(defaults[section])}>Reset to default</button>
      </div>
    </fieldset>
    <p role="status">{readOnly?'Read only':message}</p>
  </section>;
}

export default function ThemeControl({readOnly}){
  const [site,set]=useState(null);
  const [error,fail]=useState('');
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    let live=true;
    api('/site').then(data=>{if(live)set(data);}).catch(e=>{if(live)fail(e.message);});
    return ()=>{live=false;};
  },[attempt]);
  if(!site)return error?<p>{error} <button onClick={()=>{fail('');retry(attempt+1);}}>Retry</button></p>:<p>Loading themes…</p>;
  return <>
    <p>Choose a preset or edit each color. Preview your changes before saving. Dark backgrounds work best with white text.</p>
    <div className="theme-control">
      <Palette title="Admin panel" section="adminTheme" initial={site.adminTheme} readOnly={readOnly}/>
      <Palette title="User panel" section="theme" initial={site.theme} readOnly={readOnly}/>
    </div>
  </>;
}
