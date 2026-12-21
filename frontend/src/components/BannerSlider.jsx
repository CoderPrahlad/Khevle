import useWallet from '../store/walletStore';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import ClubArt from './ClubArt.jsx';
import { localUpload } from './HomeImage.jsx';
import { showSection } from './CategoryStrip.jsx';

const defaults = [
  { target: 'slots', title: 'Mega', subtitle: 'Slots', kind: 'slots', color: '#194aff' },
  { target: 'lottery', title: 'Lucky', subtitle: 'Lottery', kind: 'ball', color: '#8334dc' },
  { target: 'popular', title: 'Popular', subtitle: 'Games', kind: 'plane', color: '#bf314e' },
  { target: 'original', title: 'Club', subtitle: 'Originals', kind: 'dice', color: '#9822eb' },
  { target: 'mini', title: 'Mini', subtitle: 'Games', kind: 'rocket', color: '#0089cb' },
  { target: 'sports', title: 'Sports', subtitle: 'Arena', kind: 'crown', color: '#079978' },
];

export default function BannerSlider({categories,banners,art}) {
  const badge = useWallet(s => s.data?.demo) ? 'Demo coins only' : 'KHELV CLUB';
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState([]);
  const custom = banners.map(b => ({ ...b, src: localUpload(b.image_url) }))
    .filter(b => b.src && !failed.includes(b.src));
  const builtIn = defaults.filter(slide => categories.some(c => c.id === slide.target));
  const count = custom.length || builtIn.length || 1;
  const active = index % count;
  useEffect(() => {
    if (paused || reduced || count<2) return;
    const timer = setTimeout(() => setIndex((index + 1) % count), 5500);
    return () => clearTimeout(timer);
  }, [index, paused, reduced,count]);
  const ad = custom[active];
  const slide = builtIn[active];
  const {title, subtitle, kind, target, color} = slide || {
    title: 'Khelv', subtitle: 'Club', kind: 'crown', target: categories[0].id, color: '#194aff'
  };
  const override = localUpload(art?.[target]);
  const image = slide && (override && !failed.includes(override) ? override : '/images/banners/' + target + '.webp');
  const onImageError = event => {
    const src = event.currentTarget.getAttribute('src');
    setFailed(paths => [...paths, src]);
  };
  return (
    <section className="club-banner" aria-label="Featured games">
      <AnimatePresence initial={false}>
        <motion.div key={ad ? 'upload-' + ad.id : target} className="absolute inset-0"
          initial={{ opacity:0, x:25 }} animate={{ opacity:1, x:0 }}
          exit={{ opacity:0 }} transition={{ duration: reduced ? 0 : .35 }}>
          {ad?<Link to={/^\/(wallet|activity|promotion|account|game\/[a-z0-9-]+)?$/.test(ad.link_url)?ad.link_url:'/'}>
            <img alt="Club promotion" referrerPolicy="no-referrer" src={ad.src} onError={onImageError}/>
            <small className="absolute top-2 left-2 rounded bg-black/75 px-2">{badge}</small>
          </Link>:<button className="club-slide" style={{'--glow':color}} onClick={() => showSection(target)}>
            {override && image === override
              ? <small className="absolute top-2 left-2 z-10 rounded bg-black/75 px-2">{badge} <span className="sr-only">Explore {title} {subtitle}</span></small>
              : <span><small>{badge}</small><b>{title}</b>{subtitle}<em>Explore games →</em></span>}
            {image && !failed.includes(image)
              ? <img alt="" src={image} width="1260" height="500" onError={onImageError}/>
              : <ClubArt kind={kind} />}
          </button>}
        </motion.div>
      </AnimatePresence>
      {count>1 && <div className="club-banner-controls">
        {Array.from({length:count},(_,i) => <button className="p-2" key={i} aria-label={'Show banner '+(i+1)}
          aria-pressed={i === active} onClick={() => setIndex(i)}>
          <span className={'block h-1.5 rounded-full ' + (i === active ? 'w-5 bg-white' : 'w-1.5 bg-white/50')} />
        </button>)}
        {!reduced && <button className="absolute right-2 px-2 text-sm" aria-label={paused ? 'Resume' : 'Pause'}
          onClick={() => setPaused(!paused)}>{paused ? '▶' : 'Ⅱ'}</button>}
      </div>}
    </section>
  );
}
