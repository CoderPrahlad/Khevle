import {Art,useSite} from './Site';
export default function Logo({fallback}) {
  const {site}=useSite();
  return <Art src={site?.logo} className="max-h-8 max-w-28 object-contain" alt={site?.title||'KHELV CLUB'} fallback={fallback ?? (
    <div className="flex items-center gap-2">
      <div className="h-9 w-9 rounded-xl bg-grad-brand flex items-center justify-center font-black text-lg shadow-lg">K</div>
      <span className="font-extrabold tracking-wide text-gold">KHELV<span className="text-white"> CLUB</span></span>
    </div>
  )}/>;
}
