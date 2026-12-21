import { site } from '../config/site.js';

export default function FooterInfo() {
  return (
    <footer className="mx-3 mt-6 pb-4 text-sm text-muted">
      <div className="mb-4 flex items-center justify-center gap-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-grad-brand text-xs font-bold text-white">18+</span>
        {site.telegramUrl && <a href={site.telegramUrl} target="_blank" rel="noreferrer" className="text-3xl">✈️</a>}
        {site.whatsappUrl && <a href={site.whatsappUrl} target="_blank" rel="noreferrer" className="text-3xl">💬</a>}
      </div>
      <ul className="space-y-2">
        <li>◆ This is a demo platform. No real money is used while demo mode is active.</li>
        <li>◆ Players must be 18 or older. Play responsibly and set limits.</li>
        <li>◆ Real-money features are enabled only after legal and provider approvals.</li>
      </ul>
    </footer>
  );
}
