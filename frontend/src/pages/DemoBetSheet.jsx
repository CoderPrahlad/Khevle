import { useEffect, useRef, useState } from 'react';
import { duration } from './LotteryFrame';
import './DemoBetSheet.css';

const colors = {
  Green: '#17b86c',
  Red: '#ff4045',
  Violet: '#a83cff',
  Big: '#ffac54',
  Small: '#70a9f3',
  Even: '#17b86c',
  Odd: '#ff4045',
  Pair: '#619bff',
  Triple: '#619bff',
  'All different': '#619bff'
};

export function choiceColor(game, choice) {
  const value = String(choice || '').split(':')[1];

  if (colors[value]) return colors[value];

  const odd = Number(value) % 2;

  if (game === 'k3') {
    return odd ? '#ff4147' : '#18ba69';
  }

  const base = odd ? '#18ba69' : '#ff4045';

  if (game !== '5d' && (value === '0' || value === '5')) {
    return `linear-gradient(120deg,${base} 46%,#aa39ff 55%)`;
  }

  return base;
}

export function DemoRules({demo}) {
  return (
    <>
      Each choice can be placed once per round. Entries close 5 seconds
      before the draw. {demo ? 'Demo coins are used' : 'Available bonus covers up to 10% and your INR wallet covers the rest'} on
      confirmation and winnings are credited automatically after the draw.
    </>
  );
}

const units = [1, 10, 100, 1000];
export const multipliers = [1, 5, 10, 20, 50, 100];

export default function DemoBetSheet({
  initialMultiplier = 1,
  game,
  data,
  choice,
  availableBalance,
  choices = [],
  selectionMode = 'single',
  busy = false,
  locked = false,
  message,
  cancel,
  submit
}) {
  const dialogRef = useRef(null);

  const [unit, setUnit] = useState(1);
  const [quantity, setQuantity] = useState(1);
  const [multiplier, setMultiplier] = useState(initialMultiplier);
  const [agreed, setAgreed] = useState(true);

  const selectedChoices = choices.length
    ? choices
    : choice
      ? [choice]
      : [];

  const firstChoice = selectedChoices[0] || '';
  const [group = '', value = ''] = firstChoice.split(':');

  const isMulti = selectionMode === 'multi';

  const label = isMulti
    ? `${selectedChoices.length} choices`
    : ['5d', 'moto','k3'].includes(game)
      ? `${group} · ${value}`
      : value;

  const total =
    unit * quantity * multiplier * selectedChoices.length;

  const minimumCash = data.demo === false && !data.practice ? total * 90 : total * 100;
  const insufficient = Number.isFinite(availableBalance) && minimumCash > Math.round(availableBalance * 100);
  const rawColor = choiceColor(game, firstChoice);

  const headerColor =
    typeof rawColor === 'string' &&
    rawColor.startsWith('#')
      ? rawColor
      : '#17b86c';

  const disabled =
    busy ||
    locked ||
    !agreed ||
    insufficient ||
    total > 1000000 ||
    !Number.isFinite(total) ||
    total <= 0 ||
    selectedChoices.length === 0;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  function changeQuantity(next) {
    const number = Number(next);

    setQuantity(
      Number.isFinite(number)
        ? Math.max(1, Math.min(100, Math.floor(number)))
        : 1
    );
  }

  const accent = rawColor === '#ff4045' ? '#ff595c' : rawColor;
  const option = (number, current, change, prefix = '') => (
    <button key={number} type="button" disabled={busy}
      aria-pressed={number === current} onClick={() => change(number)}>
      {prefix}{number}
    </button>
  );
  return (
    <dialog className="demo-sheet win-confirm" ref={dialogRef}
      style={{'--pick': accent, '--ink': headerColor}}
      aria-labelledby="win-choice"
      onCancel={event => {event.preventDefault(); if (!busy) cancel();}}
      onClick={event => {if (event.target === dialogRef.current && !busy) cancel();}}>
      <div>
        <header id="win-choice">
          {data.name} {duration(data.seconds)}
          <span>Select {label}</span>
        </header>
        <div className="win-controls">
          {data.demo === false && !data.practice && <p style={{marginBottom:12}}>Up to 10% of each bet uses available bonus. Your INR wallet pays the rest.</p>}
          <div><span>Balance</span>{units.map(n => option(n, unit, setUnit))}</div>
          <div className="win-quantity">
            <span>Quantity</span>
            <button aria-label="Decrease quantity" disabled={busy} onClick={() => changeQuantity(quantity - 1)}>-</button>
            <input aria-label="Quantity" inputMode="numeric" disabled={busy} value={quantity}
              onChange={e => e.target.value === '' ? setQuantity('') : changeQuantity(e.target.value)}
              onBlur={() => changeQuantity(quantity)}/>
            <button aria-label="Increase quantity" disabled={busy} onClick={() => changeQuantity(Number(quantity) + 1)}>+</button>
          </div>
          <div>{multipliers.map(n => option(n, multiplier, setMultiplier, 'X'))}</div>
          <div className="win-agree">
            <label><input type="checkbox" checked={agreed} disabled={busy}
              onChange={e => setAgreed(e.target.checked)}/> I agree</label>
            <details><summary>《Pre-sale rules》</summary>
              {data.practice ? 'Practice points only. No wallet debit.' : <DemoRules demo={data.demo}/>}
            </details>
          </div>
          {insufficient ? <p role="alert">{data.practice ? 'Not enough practice points.' : 'Insufficient balance.'}</p>
            : total > 1000000 ? <p role="alert">Maximum amount is 1,000,000.</p>
            : message && <p role="alert">{message}</p>}
        </div>
        <footer>
          <button disabled={busy} onClick={cancel}>Cancel</button>
          <button disabled={disabled} onClick={() => submit({amount: total, unit, quantity, multiplier})}>
            {busy ? 'Placing bet...' : (data.demo === false && !data.practice ? 'Place bet ' : 'Total amount ') + (data.practice ? total + ' pts' : '\u20b9' + total.toFixed(2))}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
