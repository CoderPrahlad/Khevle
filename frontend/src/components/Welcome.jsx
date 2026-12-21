import {useEffect, useRef, useState} from 'react';
import {localUpload} from './HomeImage';
import Logo from './Logo';
import './Welcome.css';

const bundled = '/images/welcome.webp';
function markVisit(settings, write = false) {
  if (settings?.enabled === false) return false;
  const { frequency = 'load', image = bundled } = settings || {};
  if (frequency === 'load') return true;
  try {
    const storage = frequency === 'once' ? localStorage : sessionStorage;
    const key = 'khelv-welcome-' + frequency;
    if (write) storage.setItem(key, image || bundled);
    return storage.getItem(key) !== (image || bundled);
  } catch { return true; }
}

export default function Welcome({settings}) {
  // Evaluate once per document. Background refreshes must not interrupt a game.
  const initial = useRef(settings);
  const [open, setOpen] = useState(() => markVisit(settings));
  const [image, setImage] = useState(() => localUpload(settings?.image) || bundled);
  const [ready, setReady] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    if (!open) return;
    const el = dialog.current;
    el.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timeout = setTimeout(() => setOpen(false), 5500);
    return () => {
      clearTimeout(timeout);
      el.close();
      document.body.style.overflow = previous;
    };
  }, [open]);
  useEffect(() => {
    if (!ready || !open) return;
    markVisit(initial.current, true);
    const id = setTimeout(() => setOpen(false), 3000);
    return () => clearTimeout(id);
  }, [ready, open]);
  function dismiss() { markVisit(initial.current, true); setOpen(false); }
  if (!open) return null;
  return <dialog className={ready ? "club-welcome" : "club-welcome loading"} ref={dialog} aria-label="Welcome to KHELV CLUB"
    onCancel={dismiss}>
    {image && <img src={image} alt="" fetchpriority="high" onLoad={() => setReady(true)}
      onError={() => {
        if (image !== bundled) setImage(bundled);
        else { setImage(null); setReady(true); }
      }}/>}
    <button className="welcome-skip" onClick={dismiss}>Skip ›</button>
    <div className="welcome-brand">
      <Logo fallback={<h1>KHELV <span>CLUB</span></h1>}/>
      <p>Free arcade · Demo coins only</p>
      <button onClick={dismiss}>Enter club <span aria-hidden="true">→</span></button>
      {ready && <div className="welcome-progress"/>}
    </div>
  </dialog>;
}
