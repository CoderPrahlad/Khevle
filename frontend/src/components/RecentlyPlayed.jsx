// Later: GET /api/games/recent (needs login). Empty until user plays.
export default function RecentlyPlayed() {
  return (
    <section className="mx-3 mt-4 overflow-hidden rounded-card border border-secondary/30 bg-panel">
      <h3 className="inline-block rounded-br-[28px] bg-grad-brand py-2 pl-4 pr-10 text-base font-bold">Recently Played</h3>
      <p className="p-4 text-sm text-muted">Games you play will appear here.</p>
    </section>
  );
}
