import {useEffect, useState} from 'react';
import {api} from './api';

export default function AdminBrand() {
  const [site,setSite]=useState({});
  const [broken,setBroken]=useState('');
  useEffect(()=>{
    let live=true;
    const load=()=>api('/site').then(data=>{
      if(!live)return;
      setSite(data.site||{});
      for(const key of ['background','panel','accent']){
        const value=data.adminTheme?.[key];
        const style=document.documentElement.style;
        if(/^#[0-9a-f]{6}$/i.test(value))style.setProperty('--admin-'+key,value);
        else style.removeProperty('--admin-'+key);
      }
    }).catch(()=>{});
    load();
    window.addEventListener('club:branding',load);
    window.addEventListener('focus',load);
    const timer=setInterval(()=>{if(!document.hidden)load();},30000);
    return ()=>{
      live=false;
      clearInterval(timer);
      window.removeEventListener('club:branding',load);
      window.removeEventListener('focus',load);
    };
  },[]);
  useEffect(()=>{
    const icon=document.querySelector('link[data-brand]')||document.createElement('link');
    if(site.favicon||site.logo){
      icon.rel='icon';icon.dataset.brand='';icon.href=site.favicon||site.logo;
      document.head.append(icon);
    }else icon.remove();
  },[site]);
  return site.logo && broken!==site.logo
    ? <img className="admin-logo" alt={site.title||'KHELV CLUB'} src={site.logo} referrerPolicy="no-referrer" onError={()=>setBroken(site.logo)}/>
    : <><i>K</i> KHELV CLUB</>;
}
