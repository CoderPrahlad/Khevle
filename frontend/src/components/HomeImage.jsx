import { useState } from 'react';
import ClubArt from './ClubArt.jsx';

// Keep local admin uploads first. Remote URLs never become image sources.
export function localUpload(value) {
  if (typeof value !== 'string' || !value.startsWith('/')) return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin === window.location.origin &&
        (url.pathname.startsWith('/images/') || url.pathname.startsWith('/api/games/media/'))) {
      return url.pathname + url.search;
    }
  } catch {
    // Use the bundled artwork when the catalogue has a malformed path.
  }
  return null;
}

export default function HomeImage({ id, upload, category = false }) {
  const [failed, setFailed] = useState([]);
  const folder = category ? '/images/categories/' : '/images/games/';
  const bundled = /^[a-z0-9_-]+$/i.test(id) ? folder + id + '.webp' : null;
  const fallback = folder + (category ? 'original.webp' : 'fallback.webp');
  const src = [localUpload(upload), bundled, fallback].find(path => path && !failed.includes(path));

  if (!src) return <ClubArt kind="pad" />;
  return (
    <img
      src={src}
      alt=""
      width={category ? 216 : 336}
      height={category ? 216 : 448}
      loading={category ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(paths => [...paths, src])}
    />
  );
}
