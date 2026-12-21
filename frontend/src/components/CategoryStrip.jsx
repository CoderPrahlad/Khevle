import HomeImage from './HomeImage.jsx';

import { useEffect, useState } from 'react';

export function showSection(id) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('sec-' + id)?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' });
}

export default function CategoryStrip({categories}) {
  const [current, setCurrent] = useState(categories[0].id);
  useEffect(() => {
    const panels = [...document.querySelectorAll('.club-panel')];
    function trackSection() {
      const active = panels.filter(panel => panel.getBoundingClientRect().top <= 110).pop();
      setCurrent((active || panels[0])?.id.slice(4));
    }
    trackSection();
    window.addEventListener('scroll', trackSection, {passive:true});
    return () => window.removeEventListener('scroll', trackSection);
  }, [categories]);
  return (
    <nav aria-label="Game categories" className="club-strip no-scrollbar">
      {categories.map(c => (
        <button key={c.id} aria-current={current === c.id ? 'location' : undefined} onClick={() => showSection(c.id)}>
          <HomeImage category id={c.id} upload={c.image} />
          <strong>{c.title==='Mini Games'?'Mini':c.title}</strong>
        </button>
      ))}
    </nav>
  );
}
