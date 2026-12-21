
import { useState } from 'react';
import { Panel } from './Member';

export default function AnnouncementBar({ announcements = [] }) {
  const [open, setOpen] = useState(false);

  const message = announcements
    .map(a => a.title + ' · ' + a.content)
    .join('   •   ');

  if (!announcements.length) return null;

  return (
    <div className="club-announcement">
      <div className="flex items-center gap-2 rounded-full bg-panel px-3 py-2 border border-secondary/40">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#62eaff"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M3 9h5l11-5v16L8 15H3zM6 15l2 6h3l-2-6M22 9v6" />
        </svg>

        <div className="flex-1 overflow-hidden whitespace-nowrap">
          <div className="inline-block pl-[100%] animate-[announcement-scroll_24s_linear_infinite] motion-reduce:animate-none motion-reduce:pl-0 text-sm text-white/90">
            {message}

          </div>
        </div>

        <button
          onClick={() => setOpen(true)}
          className="rounded-full bg-grad-brand px-4 py-1.5 text-sm font-semibold"
        >
          Details
        </button>
      </div>

      {open && (
        <Panel
          title="Announcements"
          onClose={() => setOpen(false)}
        >
          {announcements.map(a => (
            <article key={a.id}>
              <b>{a.title}</b>
              <p>{a.content}</p>
            </article>
          ))}
        </Panel>
      )}

      <style>
        {`@keyframes marquee {
          0% { transform: translateX(0) }
          100% { transform: translateX(calc(-50% - 16px)) }
        }`}
      </style>
    </div>
  );
}
