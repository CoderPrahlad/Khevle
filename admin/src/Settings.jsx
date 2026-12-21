import {useState} from 'react';
import {api} from './api';
import HzuraSandbox from './HzuraSandbox';
import {useApi,Load} from './Users';

import {when} from '../../shared/ist.mjs';
import {noticeArt} from '../../shared/noticeArt.mjs';
// Keep requests inside the existing 1 MB JSON limit, including base64 overhead.
export async function encodeUpload(file,portrait=false) {
  if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10_000_000)
    throw new Error('Choose a PNG, JPEG or WebP image up to 10 MB.');
  if(!portrait && file.size<=720000) {
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result.split(',')[1]);
      reader.onerror=()=>reject(new Error('Could not read the file.'));
      reader.readAsDataURL(file);
    });
  }
  const bitmap=await createImageBitmap(file);
  try {
    const canvas=document.createElement('canvas');
    if(portrait && Math.abs(bitmap.width/bitmap.height-.75)>.005)
      throw new Error('Choose a 3:4 portrait image, for example 864 x 1152 px.');
    const scale=portrait ? 1152/bitmap.height : Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    canvas.width=portrait ? 864 : Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    for (const quality of [.92,.83,.73,.6]) {
      const result=canvas.toDataURL('image/webp',quality).split(',')[1];
      if(result && result.length<=960000)return result;
    }
    throw new Error('Image is too detailed. Choose a smaller image.');
  } finally { bitmap.close(); }
}

export function Picture({value,onChange,required=false,local=false,onBusy,picker,disabled,portrait=false}){
  const [msg,say]=useState('');
  async function upload(e){
    const file=e.target.files?.[0];if(!file)return;
    e.target.value='';
    say('Uploading…');onBusy?.(true);
    try{
      const data=await encodeUpload(file,portrait);
      const result=await api('/studio/media',{method:'POST',body:JSON.stringify({data})});
      onChange(result.url);say(picker?'':'Uploaded. Save to publish.');
    }catch(err){say(err.message);}finally{onBusy?.(false);}
  }
  if(picker)return <label className="art-picker">Change {picker} · PNG, JPEG or WebP up to 10 MB
    <input type="file" aria-label={'Change '+picker} disabled={disabled} accept="image/png,image/jpeg,image/webp" onChange={upload}/>
    {msg&&<small role="status">{msg}</small>}
  </label>;
  return <div>
    <input aria-label="Image URL" required={required} value={value||''}
      pattern={local?'/api/games/media/[a-f0-9]{64}':undefined}
      placeholder={local?'Upload or paste a library path':'HTTPS image or upload'} onChange={e=>onChange(e.target.value)}/>
    <input type="file" aria-label="Upload image" accept="image/png,image/jpeg,image/webp" onChange={upload}/>
    {msg&&<small>{msg}</small>}
    {value&&(/^\/api\/games\/media\/[a-f0-9]{64}$/.test(value)||(!local&&value.startsWith('https://')))&&<img alt="Preview" src={value} style={{maxWidth:'100%',maxHeight:175,display:'block',marginTop:10}} referrerPolicy="no-referrer"/>}
  </div>;
}
const bannerNames={welcome:'Welcome',invite:'Invite Friends',slots:'Mega Slots',lottery:'Lucky Lottery',popular:'Popular Games',original:'Club Originals',mini:'Mini Games',sports:'Sports Arena'};
export function HomeArt({splash=false,logo=false,readOnly=false}){
  const state=useApi('/site');
  const [slot,select]=useState(logo?'logo':splash?'image':'slots');
  const [draft,edit]=useState({});
  const [busy,wait]=useState(false);
  const [message,say]=useState('');
  const section=logo?'site':splash?'splash':'bannerArt';
  const current=state.data?.[section]||{};
  const value=draft[slot]??current[slot]??'';
  const preview=value||noticeArt[slot];
  const enabled=draft.enabled??current.enabled??true;
  const frequency=draft.frequency??current.frequency??'load';
  const title=logo?'Site logo':splash?'Splash screen':bannerNames[slot];
  const label=logo?'logo':splash?'splash image':'banner';
  const help=logo?'A transparent PNG or WebP works best. Used on the player site and in admin.':
    noticeArt[slot]?'Home popup · 864 x 1152 px (3:4 portrait). Include the Confirm button at the bottom center as shown in the preview.':
    splash?'Portrait · 900 × 1600 recommended. Keep the bottom clear for your logo and the Enter button.':
    'Landscape · 1260 × 500 recommended. The original category link stays in place. Scheduled banners take priority while active.';
  async function publish(e){
    e.preventDefault();
    if(readOnly||busy)return;
    wait(true);say('');
    try{
      const data=splash?{image:value,enabled,frequency}:{[slot]:value};
      await api('/studio/pages/'+section,{method:'PUT',body:JSON.stringify(data)});
      state.reload();
      window.dispatchEvent(new Event('club:branding'));
      say(splash?(enabled?'Published. Reload the player site to see the splash screen.':'Splash screen disabled.'):title+' published.');
    }catch(err){say(err.message);}finally{wait(false);}
  }
  return <section className="surface brand-panel">
    <Load state={state}/>
    {state.data&&<form onSubmit={publish}>
      {!logo&&!splash&&<div className="dash-tools banner-tabs">
        {Object.entries(bannerNames).map(([id,name])=><button type="button" key={id} disabled={busy}
          aria-pressed={id===slot} onClick={()=>{select(id);say('');}}>{name}</button>)}
      </div>}
      <div className="brand-editor">
        <div className={'brand-preview '+section} style={noticeArt[slot]?{aspectRatio:"3 / 4",maxWidth:360,marginInline:"auto"}:undefined}>
          {preview?<img src={preview} alt={title+' preview'} referrerPolicy="no-referrer"/>:
            <span>{logo?'KHELV CLUB':'Default · '+title}</span>}
        </div>
        <div>
          <small>{value?'Custom image':'Built-in artwork'}</small>
          <h3>{title}</h3>
          <p>{help}</p>
          {splash&&<div className="splash-options">
            <label><input type="checkbox" disabled={readOnly||busy} checked={enabled} onChange={e=>{edit({...draft,enabled:e.target.checked});say('');}}/> Show splash screen</label>
            <select aria-label="Show splash screen" value={frequency} disabled={readOnly||busy||!enabled}
              onChange={e=>{edit({...draft,frequency:e.target.value});say('');}}>
              <option value="load">Every page load</option><option value="session">Once per tab session</option>
              <option value="once">First visit per image</option>
            </select>
          </div>}
          <fieldset className="write-controls" disabled={readOnly} title={readOnly?"View-only access":undefined}>
            <Picture key={slot} portrait={Boolean(noticeArt[slot])} local picker={label} value={value} onBusy={wait} disabled={busy}
              onChange={url=>{edit(d=>({...d,[slot]:url}));say('');}}/>
            <div className="dash-tools">
              <button className="brand-publish" type="submit" disabled={busy}>{busy?'Working…':'Publish '+label}</button>
              <button type="button" disabled={busy||!value} onClick={()=>{edit({...draft,[slot]:''});say('Publish to restore the built-in image.');}}>Restore default</button>
            </div>
          </fieldset>
          {message&&<p role="status">{message}</p>}
        </div>
      </div>
    </form>}
  </section>;
}
const studioStyles = `
.studio-modern {
  --studio-bg: #0e1729;
  --studio-card: #131f35;
  --studio-border: #283851;
  --studio-text: #f1f5ff;
  --studio-muted: #94a6c5;
  --studio-blue: #5689ff;
  display: flex;
  flex-direction: column;
  gap: 22px;
  color: var(--studio-text);
  width: 100%;
  min-width: 0;
}

.studio-modern * {
  box-sizing: border-box;
}

.studio-modern h2,
.studio-modern h3,
.studio-modern h4,
.studio-modern p {
  margin: 0;
}

.studio-modern .st-card {
  background: linear-gradient(135deg, #15223a, #101a2d);
  border: 1px solid var(--studio-border);
  border-radius: 18px;
  padding: 24px;
  min-width: 0;
}

.studio-modern .st-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.studio-modern .st-heading {
  display: flex;
  align-items: center;
  gap: 14px;
}

.studio-modern .st-heading h3 {
  font-size: 19px;
  font-weight: 750;
  letter-spacing: -.4px;
}

.studio-modern .st-description {
  font-size: 13px;
  color: var(--studio-muted);
  line-height: 1.7;
  margin-top: 5px;
}

.studio-modern .st-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  color: #91b5ff;
  background: #243c66;
  border: 1px solid #385584;
}

.studio-modern .st-icon svg {
  width: 23px;
  height: 23px;
}

.studio-modern .st-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 12px;
  border-radius: 30px;
  font-size: 11px;
  font-weight: 700;
  text-transform: capitalize;
  color: #a3b3ce;
  background: #263249;
  border: 1px solid #39465c;
  white-space: nowrap;
}

.studio-modern .st-status::before {
  content: '';
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.studio-modern .st-status.active {
  color: #53e3aa;
  background: #123b35;
  border-color: #23594c;
}

.studio-modern .st-status.inactive {
  color: #ff8997;
  background: #392436;
  border-color: #583447;
}

.studio-modern .st-status.maintenance {
  color: #ffce78;
  background: #403626;
  border-color: #665032;
}

.studio-modern .st-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 15px;
}

.studio-modern .st-stat {
  padding: 20px;
  border: 1px solid var(--studio-border);
  border-radius: 16px;
  background: linear-gradient(145deg, #17263f, #111b2e);
}

.studio-modern .st-stat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.studio-modern .st-stat-label {
  color: var(--studio-muted);
  font-size: 12px;
  font-weight: 600;
}

.studio-modern .st-stat strong {
  display: block;
  font-size: 29px;
  font-weight: 800;
  margin-top: 12px;
  line-height: 1;
}

.studio-modern .st-stat small {
  display: block;
  margin-top: 10px;
  font-size: 11px;
  color: var(--studio-muted);
}

.studio-modern .st-stat-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: #243b64;
  color: #8eb5ff;
}

.studio-modern .st-stat-icon.green {
  background: #153d35;
  color: #50dda5;
}

.studio-modern .st-stat-icon.red {
  background: #3b2638;
  color: #ff8596;
}

.studio-modern .st-stat-icon.yellow {
  background: #3e3526;
  color: #ffd17c;
}

.studio-modern .st-divider {
  height: 1px;
  background: var(--studio-border);
  margin: 22px 0;
}

.studio-modern .st-gateway-info {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 22px;
}

.studio-modern .st-info-box {
  padding: 15px;
  border-radius: 12px;
  background: #0e182b;
  border: 1px solid #283850;
}

.studio-modern .st-info-box small {
  display: block;
  font-size: 11px;
  color: var(--studio-muted);
  margin-bottom: 8px;
}

.studio-modern .st-info-box strong {
  font-size: 13px;
  font-weight: 650;
  overflow-wrap: anywhere;
}

.studio-modern .st-green {
  color: #54e0aa;
}

.studio-modern .st-red {
  color: #ff8997;
}

.studio-modern .st-yellow {
  color: #ffcc78;
}

.studio-modern .st-warning {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 15px;
  margin-top: 18px;
  border: 1px solid #685133;
  background: #332b23;
  border-radius: 12px;
  color: #ffd28b;
}

.studio-modern .st-warning svg {
  flex-shrink: 0;
  margin-top: 2px;
}

.studio-modern .st-warning strong {
  display: block;
  font-size: 13px;
  margin-bottom: 5px;
}

.studio-modern .st-warning p {
  font-size: 12px;
  line-height: 1.8;
  overflow-wrap: anywhere;
  color: #d6bd99;
}

.studio-modern fieldset {
  padding: 0 !important;
  margin: 0 !important;
  border: 0 !important;
  min-width: 0;
}

.studio-modern label {
  display: flex;
  flex-direction: column;
  gap: 9px;
  color: #d4def0;
  font-size: 13px;
  font-weight: 600;
}

.studio-modern input:not([type="checkbox"]),
.studio-modern select,
.studio-modern textarea {
  width: 100%;
  min-height: 45px;
  padding: 11px 14px;
  border-radius: 10px;
  background: #0d172a !important;
  border: 1px solid #30415e !important;
  color: #f1f5ff !important;
  outline: none;
  font-size: 13px;
  transition: border-color .2s, box-shadow .2s;
}

.studio-modern input:focus,
.studio-modern select:focus,
.studio-modern textarea:focus {
  border-color: #6797ff !important;
  box-shadow: 0 0 0 3px #5689ff18;
}

.studio-modern input::placeholder {
  color: #647692;
}

.studio-modern input:-webkit-autofill,
.studio-modern input:-webkit-autofill:hover,
.studio-modern input:-webkit-autofill:focus {
  -webkit-box-shadow: 0 0 0 1000px #0d172a inset !important;
  -webkit-text-fill-color: #f1f5ff !important;
  caret-color: #fff;
}

.studio-modern input[type="file"] {
  padding: 8px;
  margin-top: 8px;
}

.studio-modern input[type="file"]::file-selector-button {
  background: #253d67;
  color: #dbe8ff;
  border: 0;
  padding: 8px 12px;
  border-radius: 7px;
  margin-right: 12px;
  cursor: pointer;
}

.studio-modern .st-password {
  position: relative;
}

.studio-modern .st-password input {
  padding-right: 50px;
}

.studio-modern .st-password .st-eye {
  position: absolute;
  right: 7px;
  top: 5px;
  width: 35px;
  height: 35px;
  min-height: 35px;
  padding: 0;
  background: transparent;
  border: 0;
  color: #91a5c5;
}

.studio-modern .st-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-top: 20px;
  padding: 16px;
  border: 1px solid #293a55;
  border-radius: 12px;
  background: #101b30;
}

.studio-modern .st-toggle-row strong {
  font-size: 13px;
}

.studio-modern .st-toggle-row small {
  display: block;
  color: var(--studio-muted);
  font-size: 12px;
  margin-top: 5px;
  line-height: 1.6;
}

.studio-modern .st-switch {
  appearance: none;
  -webkit-appearance: none;
  width: 44px !important;
  height: 25px !important;
  min-height: 25px !important;
  flex-shrink: 0;
  border-radius: 30px;
  background: #35425a;
  border: 1px solid #4a5973;
  position: relative;
  cursor: pointer;
  margin: 0;
  transition: background .2s;
}

.studio-modern .st-switch::after {
  content: '';
  position: absolute;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  top: 3px;
  left: 3px;
  background: #fff;
  transition: transform .2s;
}

.studio-modern .st-switch:checked {
  background: #477ef5;
  border-color: #679aff;
}

.studio-modern .st-switch:checked::after {
  transform: translateX(19px);
}

.studio-modern button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 10px 15px;
  border-radius: 9px;
  border: 1px solid #344c72;
  background: #203453;
  color: #dbe7ff;
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
  transition: background .2s, border-color .2s;
}

.studio-modern button:hover:not(:disabled) {
  background: #2c4770;
  border-color: #6487bd;
}

.studio-modern button.st-primary {
  color: white;
  background: linear-gradient(135deg, #4c7df0, #315dcc);
  border-color: #638eff;
  box-shadow: 0 5px 16px #3263d522;
}

.studio-modern button.st-primary:hover:not(:disabled) {
  background: linear-gradient(135deg, #6593ff, #3c6cde);
}

.studio-modern button:disabled,
.studio-modern fieldset:disabled button,
.studio-modern input:disabled,
.studio-modern select:disabled {
  opacity: .48;
  cursor: not-allowed;
}

.studio-modern .st-actions {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  margin-top: 20px;
}

.studio-modern .st-notice {
  margin-top: 16px;
  padding: 13px 15px;
  border-radius: 10px;
  border: 1px solid #3a5379;
  background: #1b2e4c;
  color: #b8d2ff;
  font-size: 13px;
  line-height: 1.6;
}

.studio-modern .st-readonly {
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid #3a4b68;
  background: #19283f;
  color: #a9bddc;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 9px;
}

.studio-modern .st-provider-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.studio-modern .st-provider {
  background: linear-gradient(145deg, #17253d, #101b2e);
  border: 1px solid #2b3b56;
  border-radius: 16px;
  padding: 20px;
  min-width: 0;
  transition: border-color .2s;
}

.studio-modern .st-provider:hover {
  border-color: #4a6692;
}

.studio-modern .st-provider-top {
  display: flex;
  align-items: center;
  gap: 13px;
}

.studio-modern .st-provider-logo {
  width: 50px;
  height: 50px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #365b9b, #22365a);
  border: 1px solid #486da7;
  color: #e4edff;
  font-size: 19px;
  font-weight: 800;
  overflow: hidden;
  flex-shrink: 0;
}

.studio-modern .st-provider-logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  padding: 5px;
}

.studio-modern .st-provider-name {
  flex: 1;
  min-width: 0;
}

.studio-modern .st-provider-name h4 {
  font-size: 15px;
  overflow-wrap: anywhere;
}

.studio-modern .st-provider-name small {
  display: block;
  font-size: 11px;
  color: var(--studio-muted);
  margin-top: 5px;
}

.studio-modern .st-provider-details {
  display: flex;
  flex-direction: column;
  gap: 13px;
  padding: 17px 0;
  margin-top: 16px;
  border-top: 1px solid #293a53;
  border-bottom: 1px solid #293a53;
}

.studio-modern .st-detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  font-size: 12px;
}

.studio-modern .st-detail-row span {
  color: var(--studio-muted);
}

.studio-modern .st-detail-row strong {
  font-weight: 550;
  text-align: right;
  overflow-wrap: anywhere;
}

.studio-modern .st-provider .st-actions {
  margin-top: 16px;
}

.studio-modern .st-provider .st-actions button {
  flex: 1;
  white-space: nowrap;
}

.studio-modern .st-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin: 22px 0 18px;
}

.studio-modern .st-toolbar input {
  flex: 1;
  min-width: 180px;
}

.studio-modern .st-toolbar select {
  width: 160px;
}

.studio-modern .st-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
  margin-top: 24px;
}

.studio-modern .st-form-grid > label {
  min-width: 0;
}

.studio-modern .st-log-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 12px;
  min-width: 480px;
}

.studio-modern .st-log-table th {
  background: #0d182b;
  color: #93a8c8;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: .6px;
}

.studio-modern .st-log-table th,
.studio-modern .st-log-table td {
  padding: 15px;
  border-bottom: 1px solid #293950;
}

.studio-modern .st-log-table tr:last-child td {
  border-bottom: 0;
}

.studio-modern .st-log-table tbody tr:hover {
  background: #1b2a43;
}

.studio-modern .st-table-wrap {
  overflow-x: auto;
  border: 1px solid #293950;
  border-radius: 12px;
  margin-top: 20px;
}

.studio-modern .st-empty {
  text-align: center;
  padding: 45px 20px;
  color: var(--studio-muted);
  border: 1px dashed #354762;
  border-radius: 12px;
  font-size: 13px;
}

.studio-modern .st-spinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid #ffffff55;
  border-top-color: white;
  border-radius: 50%;
  animation: st-spin .7s linear infinite;
}

@keyframes st-spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 1100px) {
  .studio-modern .st-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .studio-modern .st-provider-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 650px) {
  .studio-modern .st-card {
    padding: 16px;
    border-radius: 13px;
  }

  .studio-modern .st-provider {
    padding: 15px;
  }

  .studio-modern .st-gateway-info,
  .studio-modern .st-form-grid {
    grid-template-columns: 1fr;
  }

  .studio-modern .st-stat {
    padding: 15px;
  }

  .studio-modern .st-stat strong {
    font-size: 24px;
  }

  .studio-modern .st-toolbar select {
    width: 100%;
  }

  .studio-modern .st-provider-top {
    flex-wrap: wrap;
  }

  .studio-modern .st-provider .st-actions button {
    flex: 1 1 120px;
  }
}
`;

function StudioIcon({name, size = 18}) {
  const icons = {
    layers: 'M12 3 2 8l10 5 10-5-10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
    code: 'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
    check: 'M22 11.1V12a10 10 0 1 1-6-9.2M22 4 12 14l-3-3',
    close: 'M18 6 6 18M6 6l12 12',
    clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2',
    plus: 'M12 5v14M5 12h14',
    refresh: 'M20 7a9 9 0 1 0 1 9M20 3v5h-5',
    settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
    shield: 'M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6zM8 12l3 3 5-6',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    eyeOff: 'M3 3l18 18M10 5h2c6 0 10 7 10 7a18 18 0 0 1-3 4M6 6c-3 2-4 6-4 6s4 7 10 7h3',
    warning: 'M12 3 2 21h20L12 3zM12 9v5M12 17h.01',
    lock: 'M5 10h14v12H5zM8 10V6a4 4 0 0 1 8 0v4',
    arrow: 'M19 12H5M12 5l-7 7 7 7',
    save: 'M4 3h13l4 4v14H3V3zM7 3v7h10V3M7 21v-7h10v7',
    activity: 'M2 12h5l4-9 3 18 3-9h5'
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name] || icons.layers}/>
    </svg>
  );
}

function StudioStatus({status}) {
  return (
    <span className={'st-status ' + status}>
      {status}
    </span>
  );
}

function StudioStat({label, value, note, icon, color}) {
  return (
    <div className="st-stat">
      <div className="st-stat-top">
        <span className="st-stat-label">{label}</span>

        <span className={'st-stat-icon ' + (color || '')}>
          <StudioIcon name={icon}/>
        </span>
      </div>

      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

function DepositPrompt({readOnly}) {
  const state=useApi('/studio/deposit-prompt');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const enabled=state.data?.enabled;
  async function toggle(){
    setBusy(true);
    setError('');
    try {
      await api('/studio/deposit-prompt',{method:'PUT',body:{enabled:!enabled}});
      await state.reload();
    } catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  return <section className="surface">
    <h3>₹1,000 deposit popup</h3>
    <p>Offer an optional wallet deposit for unavailable non-lottery games. Connected games open directly.</p>
    <div className="dash-tools">
      <button type="button" role="switch" aria-checked={!!enabled} aria-label="₹1,000 deposit popup"
        disabled={readOnly||busy||enabled===undefined} onClick={toggle}
        style={{background:enabled?'#087758':'#334267',minWidth:112}}>
        {busy?'Saving…':enabled===undefined?'—':enabled?'ON · Disable':'OFF · Enable'}
      </button>
    </div>
    {(error||state.error)&&<p role="alert">{error||'Could not load popup setting.'}</p>}
  </section>;
}

function GameGateway({readOnly}) {
  const state = useApi('/studio/gateway');

  const [busy, setBusy] = useState(false);
  const [message, say] = useState('');
  const [showKey, setShowKey] = useState(false);

  const data = state.data;

  async function save(e) {
    e.preventDefault();

    if (readOnly || busy) return;

    const form = e.currentTarget;
    const values = new FormData(form);

    setBusy(true);

    try {
      const result = await api('/studio/gateway', {
        method: 'PUT',
        body: JSON.stringify({
          secret: values.get('secret') || undefined,
          active: values.has('active')
        })
      });

      form.reset();

      say(
        result.count
          ? 'Connected · ' + result.count + ' games returned'
          : 'Gateway disabled'
      );

      state.reload();

    } catch (err) {
      say(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="st-card">

      <div className="st-header">

        <div className="st-heading">

          <div className="st-icon">
            <StudioIcon name="code"/>
          </div>

          <div>
            <h3>Game API Gateway</h3>
            <p className="st-description">
              Non-lottery game API configuration
            </p>
          </div>

        </div>

        {data && (
          <StudioStatus
            status={data.enabled ? 'active' : 'inactive'}
          />
        )}

      </div>

      <Load state={state}/>

      {data && (
        <>
          <div className="st-gateway-info">

            <div className="st-info-box">
              <small>Gateway status</small>

              <strong className={
                data.enabled ? 'st-green' : 'st-red'
              }>
                {data.enabled ? 'Enabled' : 'Offline'}
              </strong>
            </div>

            <div className="st-info-box">
              <small>API credentials</small>

              <strong className={
                data.configured ? 'st-green' : 'st-yellow'
              }>
                {data.configured
                  ? 'API key saved'
                  : 'No matching API key'}
              </strong>
            </div>

            <div className="st-info-box">
              <small>Server configuration</small>

              <strong className={
                data.ready ? 'st-green' : 'st-yellow'
              }>
                {data.ready ? 'Ready' : 'Setup required'}
              </strong>
            </div>

          </div>

          {!data.ready && (
            <div className="st-warning">

              <StudioIcon name="warning" size={21}/>

              <div>
                <strong>Server configuration required</strong>

                <p>
                  Configure GAME_GATEWAY_URL,
                  GAME_LAUNCH_ORIGINS and
                  PROVIDER_KEY_BASE64.
                </p>
              </div>

            </div>
          )}

          <div className="st-divider"/>

          <form
            key={String(data.active)}
            onSubmit={save}
          >

            <fieldset disabled={readOnly || busy}>

              <label>
                Gateway API key

                <div className="st-password">

                  <input
                    type={showKey ? 'text' : 'password'}
                    autoComplete="new-password"
                    name="secret"
                    minLength={8}
                    maxLength={2048}
                    placeholder={
                      data.configured
                        ? 'Leave blank to keep current key'
                        : 'Enter gateway API key'
                    }
                  />

                  <button
                    type="button"
                    className="st-eye"
                    aria-label={
                      showKey ? 'Hide API key' : 'Show API key'
                    }
                    onClick={() => setShowKey(v => !v)}
                  >
                    <StudioIcon
                      name={showKey ? 'eyeOff' : 'eye'}
                    />
                  </button>

                </div>

              </label>

              <div className="st-toggle-row">

                <div>
                  <strong>Enable game launches</strong>

                  <small>
                    Control game launches through the gateway.
                  </small>
                </div>

                <input
                  className="st-switch"
                  type="checkbox"
                  name="active"
                  aria-label="Enable game launches"
                  defaultChecked={data.active}
                />

              </div>

              <div className="st-actions">

                <button
                  className="st-primary"
                  type="submit"
                >
                  {busy
                    ? <span className="st-spinner"/>
                    : <StudioIcon name="shield"/>}

                  {busy ? 'Checking connection…' : 'Save & test'}
                </button>

              </div>

            </fieldset>

          </form>

        </>
      )}

      {message && (
        <div className="st-notice" role="status">
          {message}
        </div>
      )}

    </section>
  );
}

function Providers({integrations, readOnly}) {

  const state = useApi('/studio/providers');

  const [row, edit] = useState(null);
  const [msg, say] = useState('');
  const [busy, set] = useState(false);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');

  const providers = state.data?.providers || [];

  const active = providers.filter(
    p => p.status === 'active'
  ).length;

  const inactive = providers.filter(
    p => p.status === 'inactive'
  ).length;

  const maintenance = providers.filter(
    p => p.status === 'maintenance'
  ).length;

  const filtered = providers.filter(p => {
    const matchesSearch = [
      p.name,
      p.code,
      p.categories
    ].join(' ').toLowerCase().includes(
      query.trim().toLowerCase()
    );

    const matchesStatus =
      !filter || p.status === filter;

    return matchesSearch && matchesStatus;
  });

  async function request(suffix, body) {

    if (readOnly || busy) return;

    try {
      set(true);

      const result = await api(
        '/studio/providers' + suffix,
        {
          method: suffix ? 'POST' : 'PUT',
          body: JSON.stringify(body)
        }
      );

      say(
        result.added != null
          ? result.added + ' games added'
          : result.count != null
            ? 'Connected · ' + result.count + ' games'
            : 'Settings saved'
      );

      state.reload();
      edit(null);

    } catch (err) {
      say(err.message);
    } finally {
      set(false);
    }
  }

  return (
    <section className="studio-modern">

      <style>{studioStyles}</style>

      {readOnly && (
        <div className="st-readonly">
          <StudioIcon name="lock"/>
          View-only access · Changes are disabled.
        </div>
      )}

      <Load state={state}/>

      {state.data && (
        <div className="st-stats">

          <StudioStat
            label="Total providers"
            value={providers.length}
            note="Registered providers"
            icon="layers"
          />

          <StudioStat
            label="Active providers"
            value={active}
            note="Active status"
            icon="check"
            color="green"
          />

          <StudioStat
            label="Inactive providers"
            value={inactive}
            note="Inactive status"
            icon="close"
            color="red"
          />

          <StudioStat
            label="Maintenance"
            value={maintenance}
            note="Under maintenance"
            icon="clock"
            color="yellow"
          />

        </div>
      )}

      <DepositPrompt readOnly={readOnly}/>
      <GameGateway readOnly={readOnly}/>

      <section className="st-card">

        <div className="st-header">

          <div className="st-heading">

            <div className="st-icon">
              <StudioIcon name="layers"/>
            </div>

            <div>
              <h3>Sandbox providers</h3>

              <p className="st-description">
                Manage provider configurations and catalogues.
              </p>
            </div>

          </div>

          {!row && (
            <div style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap'
            }}>

              <button
                className="st-primary"
                disabled={readOnly || busy}
                onClick={() => {
                  edit({status: 'inactive'});
                  say('');
                }}
              >
                <StudioIcon name="plus"/>
                Add provider
              </button>

              {readOnly && (
                <button
                  onClick={() => edit({status: 'inactive'})}
                >
                  <StudioIcon name="eye"/>
                  View form
                </button>
              )}

            </div>
          )}

        </div>

        {msg && (
          <div className="st-notice" role="status">
            {msg}
          </div>
        )}

        {!row ? (
          <>

            <div className="st-toolbar">

              <input
                placeholder="Search provider name or code..."
                value={query}
                onChange={e => setQuery(e.target.value)}
              />

              <select
                aria-label="Provider status"
                value={filter}
                onChange={e => setFilter(e.target.value)}
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="maintenance">Maintenance</option>
              </select>

              <button
                disabled={busy}
                onClick={() => {
                  state.reload();
                  say('');
                }}
              >
                <StudioIcon name="refresh"/>
                Refresh
              </button>

            </div>

            {state.data && !filtered.length && (
              <div className="st-empty">
                No matching providers found.
              </div>
            )}

            <div className="st-provider-grid">

              {filtered.map(p => (

                <article
                  className="st-provider"
                  key={p.id}
                >

                  <div className="st-provider-top">

                    <div className="st-provider-logo">

                      {p.logo ? (
                        <img
                          src={p.logo}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        (p.name || 'P')
                          .substring(0, 2)
                          .toUpperCase()
                      )}

                    </div>

                    <div className="st-provider-name">

                      <h4>{p.name}</h4>

                      <small>
                        {p.code || 'Game provider'}
                      </small>

                    </div>

                    <StudioStatus status={p.status}/>

                  </div>

                  <div className="st-provider-details">

                    <div className="st-detail-row">

                      <span>Adapter</span>

                      <strong>
                        {p.supported
                          ? 'Internal adapter'
                          : 'External adapter unavailable'}
                      </strong>

                    </div>

                    <div className="st-detail-row">

                      <span>Credentials</span>

                      <strong className={
                        p.configured ? 'st-green' : ''
                      }>
                        {p.configured
                          ? 'Credentials stored'
                          : 'No stored credentials'}
                      </strong>

                    </div>

                    <div className="st-detail-row">

                      <span>Last health check</span>

                      <strong>
                        {p.last_health_at
                          ? when(p.last_health_at)
                          : 'Not checked'}
                      </strong>

                    </div>

                    <div className="st-detail-row">

                      <span>Last catalogue sync</span>

                      <strong>
                        {p.synced
                          ? when(p.synced)
                          : 'Not synced'}
                      </strong>

                    </div>

                  </div>

                  <div className="st-actions">

                    <button
                      disabled={readOnly || busy}
                      onClick={() => {
                        edit(p);
                        say('');
                      }}
                    >
                      <StudioIcon name="settings" size={15}/>
                      Configure
                    </button>

                    {readOnly && (
                      <button onClick={() => edit(p)}>
                        <StudioIcon name="eye" size={15}/>
                        View configuration
                      </button>
                    )}

                    {p.supported && (
                      <>

                        <button
                          disabled={busy || readOnly}
                          onClick={() =>
                            request('/' + p.id + '/test', {})
                          }
                        >
                          <StudioIcon name="activity" size={15}/>
                          Test connection
                        </button>

                        <button
                          disabled={busy || readOnly}
                          onClick={() =>
                            request('/' + p.id + '/sync', {})
                          }
                        >
                          <StudioIcon name="refresh" size={15}/>
                          Sync catalogue
                        </button>

                      </>
                    )}

                  </div>

                </article>

              ))}

            </div>

          </>
        ) : (

          <form onSubmit={e => {

            e.preventDefault();

            if (readOnly || busy) return;

            const {
              name,
              code,
              secret,
              categories,
              api_base_url,
              status
            } = Object.fromEntries(
              new FormData(e.currentTarget)
            );

            request('', {
              automatic: Boolean(row.automatic),
              id: row.id,
              logo: row.logo || '',
              name,
              code,
              secret: secret || undefined,
              categories,
              api_base_url: api_base_url || null,
              status
            });

          }}>

            <div className="st-divider"/>

            <div className="st-header">

              <div>

                <h3>
                  {row.id
                    ? 'Provider configuration'
                    : 'Add new provider'}
                </h3>

                <p className="st-description">
                  {row.name || 'Provider details and settings'}
                </p>

              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => edit(null)}
              >
                <StudioIcon name="arrow"/>
                Back
              </button>

            </div>

            <fieldset
              disabled={readOnly || busy}
              className="write-controls"
            >

              <div className="st-form-grid">

                {[
                  'name',
                  'code',
                  ...(row.supported ? [] : ['api_base_url']),
                  'categories'
                ].map(k => (

                  <label key={k}>

                    {{
                      name: 'Provider name',
                      code: 'Unique provider code',
                      api_base_url: 'Official sandbox endpoint',
                      categories: 'Game categories'
                    }[k]}

                    <input
                      name={k}
                      defaultValue={row[k] || ''}
                      required={['name', 'code'].includes(k)}
                      readOnly={k === 'code' && !!row.id}
                    />

                  </label>

                ))}

                <label>

                  Provider status

                  <select
                    name="status"
                    defaultValue={row.status}
                  >
                    <option value="inactive">Inactive</option>

                    <option value="maintenance">
                      Maintenance
                    </option>

                    {row.supported && (
                      <option value="active">Active</option>
                    )}

                  </select>

                </label>

                <label>

                  Provider logo

                  <Picture
                    value={row.logo}
                    onChange={logo =>
                      edit(r => ({...r, logo}))
                    }
                  />

                </label>

                {!row.supported && state.data?.keyReady && (

                  <label>

                    Replace sandbox secret

                    <input
                      name="secret"
                      type="password"
                      autoComplete="new-password"
                      minLength="8"
                      placeholder="Enter new secret"
                    />

                  </label>

                )}

              </div>

              {row.supported ? (

                <div className="st-toggle-row">

                  <div>
                    <strong>Daily catalogue sync</strong>

                    <small>
                      Automatically synchronize the catalogue.
                    </small>
                  </div>

                  <input
                    className="st-switch"
                    type="checkbox"
                    aria-label="Daily catalogue sync"
                    checked={!!row.automatic}
                    onChange={e =>
                      edit({
                        ...row,
                        automatic: e.target.checked
                      })
                    }
                  />

                </div>

              ) : !state.data?.keyReady ? (

                <div className="st-warning">

                  <StudioIcon name="warning"/>

                  <div>
                    <strong>Secret storage unavailable</strong>

                    <p>
                      Configure a server encryption key first.
                    </p>
                  </div>

                </div>

              ) : null}

              <div className="st-actions">

                <button
                  type="submit"
                  className="st-primary"
                  disabled={busy}
                >
                  {busy
                    ? <span className="st-spinner"/>
                    : <StudioIcon name="save"/>}

                  {busy ? 'Saving…' : 'Save configuration'}
                </button>

              </div>

            </fieldset>

            <div className="st-actions">

              <button
                type="button"
                disabled={busy}
                onClick={() => edit(null)}
              >
                {readOnly ? 'Back' : 'Cancel'}
              </button>

            </div>

          </form>

        )}

      </section>

      {integrations && (

        <section className="st-card">

          <div className="st-header">

            <div className="st-heading">

              <div className="st-icon">
                <StudioIcon name="activity"/>
              </div>

              <div>
                <h3>Integration activity</h3>

                <p className="st-description">
                  API connection and configuration logs.
                </p>
              </div>

            </div>

            <button
              disabled={busy}
              onClick={state.reload}
            >
              <StudioIcon name="refresh"/>
              Refresh logs
            </button>

          </div>

          <div className="st-table-wrap">

            <table className="st-log-table">

              <thead>
                <tr>
                  <th>Date & time</th>
                  <th>Activity</th>
                  <th>Entity ID</th>
                </tr>
              </thead>

              <tbody>

                {(state.data?.logs || []).map((l, i) => (

                  <tr key={i}>

                    <td>{when(l.created_at)}</td>

                    <td>
                      {String(l.action || '')
                        .replace(/[._]/g, ' ')}
                    </td>

                    <td>#{l.entity_id || '—'}</td>

                  </tr>

                ))}

                {state.data && !state.data.logs?.length && (

                  <tr>
                    <td
                      colSpan={3}
                      style={{
                        textAlign: 'center',
                        padding: 30,
                        color: '#94a6c5'
                      }}
                    >
                      No integration activity found.
                    </td>
                  </tr>

                )}

              </tbody>

            </table>

          </div>

        </section>

      )}

    </section>
  );
}

export default function Settings({page, readOnly}) {

  return (
    <>
    {!readOnly && page === 'API integrations' && <HzuraSandbox/>}
    <Providers
      readOnly={readOnly}
      integrations={page === 'API integrations'}
    />
    </>
  );

}
