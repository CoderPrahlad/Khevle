export default function PageTitle({ title, note }) {
  return (
    <div className="px-4 pt-6">
      <h1 className="text-xl font-bold">{title}</h1>
      {note && <p className="mt-2 text-sm text-muted">{note}</p>}
    </div>
  );
}
