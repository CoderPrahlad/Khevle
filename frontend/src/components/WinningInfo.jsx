const money = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2
});

export default function WinningInfo({items, avatar}) {
  return <section className="ranking-panel">
    <h3 className="ranking-heading">Winning information</h3>
    {items.length ? <ul>
      {items.slice(0,3).map((item,i)=><li className="ranking-row ranking-recent" key={i}>
        {avatar(item,i)}
        <span>{item.player}<small>{item.game}</small></span>
        <small>Winning amount</small>
        <strong>{money.format(item.amount)}</strong>
      </li>)}
    </ul> : <p className="ranking-note">No winning results to show yet.</p>}
  </section>;
}
