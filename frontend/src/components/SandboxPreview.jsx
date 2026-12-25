import {useState} from 'react';
import {sections} from '../data/games';

// Never use the player API client or fall through to a cash launch in preview.
async function sandbox(path,body,signal){
  const token=sessionStorage.getItem('khelv-admin');
  const response=await fetch('/api/admin/studio/hzura-sandbox/'+path,{
    method:body?'POST':'GET',redirect:'error',signal:signal||AbortSignal.timeout(15000),
    headers:{'X-Admin-Panel':'1','Content-Type':'application/json',
      ...(token?{Authorization:'Bearer '+token}:{})},
    body:body?JSON.stringify(body):undefined
  });
  if([401,403,409].includes(response.status))throw Error('Open API Integrations and start the sandbox in this admin session.');
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'Sandbox request failed.');
  return result;
}

export async function activeDemo(id,signal){
  if(!sections.some(section=>section.games.some(g=>g.id===id&&g.provider)))return false;
  return (await sandbox('status',null,AbortSignal.any([signal,AbortSignal.timeout(3000)]))).active;
}
const normalize=value=>String(value).toLowerCase().replace(/[^a-z0-9]/g,'');
export default function SandboxPreview({game}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const item=game.providerId?game:sections.flatMap(section=>section.games).find(g=>g.id===game.id);
  const provider=normalize(item?.provider);
  if(!item?.provider||!provider)return <p>No HZURA demo mapped for this game.</p>;
  async function play(){
    setBusy(true);
    setError('');
    try{
      let status=await sandbox('status');
      if(!status.active)status=await sandbox('start',{});
      const match=status.providers.find(p=>item.providerId?p.id===item.providerId:[p.id,p.name].some(v=>normalize(v)===provider));
      if(!match)throw Error(item.provider+' is not enabled for this sandbox.');
      const query=new URLSearchParams({provider:match.id,search:item.title.slice(0,100)});
      const {games}=await sandbox('games?'+query);
      const matches=games.filter(g=>g.ticket&&(item.providerId?g.id===item.id:normalize(g.name)===normalize(item.title)));
      if(matches.length!==1)throw Error('No unique playable demo found. Check the provider catalogue in API Integrations.');
      const {url}=await sandbox('launch',{ticket:matches[0].ticket,device:matchMedia('(pointer: coarse)').matches?'mobile':'desktop'});
      if(new URL(url).protocol!=='https:')throw Error('Invalid demo link.');
      window.location.assign(url);
    }catch(e){setError(e.message);setBusy(false);}
  }
  return <>
    <small>HZURA SANDBOX · {item.provider}</small>
    <p>{error||'Demo only. No wallet transactions.'}</p>
    <button type="button" disabled={busy} onClick={play}>{busy?'Checking demo…':'Play demo'}</button>
  </>;
}
