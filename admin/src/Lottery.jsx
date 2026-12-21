import { useEffect, useState } from 'react';
import { api } from './api';
import { when, periodId } from '../../shared/ist.mjs';
import './Lottery.css';

const duration = s => s < 60 ? `${s} sec` : `${s / 60} min`;
const label = value => String(value ?? '').replace(':', ' · ');

const symbols = {
  live: 'M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0 M6 6a8.5 8.5 0 0 0 0 12 M18 6a8.5 8.5 0 0 1 0 12',
  refresh: 'M20 11a8 8 0 1 0-2 6 M20 4v7h-7',
  clock: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M12 7v5l3 2',
  people: 'M5 8a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0 M2 20v-1a6.5 5 0 0 1 13 0v1 M16 5a3.5 3.5 0 0 1 0 7 M18 15q4 1 4 5',
  wingo: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M8 9h8l-5 8',
  k3: 'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3 M7 7h1 M12 12h1 M17 17h1',
  '5d': 'M12 2l10 9-10 11L2 11z M2 11h20 M12 2l4 9-4 11-4-11z',
  trx: 'M13 2L4 14h7l-1 8L20 9h-8z',
  moto: 'M5 22V3m0 1c6-4 9 4 16 0v10c-7 4-10-4-16 0'
};

function RoundIcon({name}) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={symbols[name] || symbols.live}/>
  </svg>;
}

function Pager({ page, total, limit, change }) {
  const pages = Math.max(1, Math.ceil(total / (limit || 1)));
  if (pages === 1 && page === 1) return null;

  return (
    <div className="round-pages">
      <button disabled={page === 1} onClick={() => change(page - 1)}>
        ‹ Previous
      </button>
      <span>{page} / {pages}</span>
      <button disabled={page >= pages} onClick={() => change(page + 1)}>
        Next ›
      </button>
    </div>
  );
}

function useMonitor(path) {
  const [state, set] = useState({});
  const [version, refresh] = useState(0);

  useEffect(() => {
    let stopped = false;
    let busy = false;
    let timer;
    const controller = new AbortController();

    async function load() {
      if (stopped || busy || document.hidden) return;
      clearTimeout(timer);
      busy = true;
      let delay = 10000;

      try {
        const start = performance.now();
        const d = await api(path, {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(15000)
          ])
        });

        if (stopped) return;

        const elapsed = performance.now() - start;
        const transit = Math.max(
          0,
          (elapsed - (d.now - d.receivedAt)) / 2
        );
        const deadline = Date.now() + d.current - d.now - transit;

        set({ path, data: { ...d, deadline } });

        delay = Math.min(
          d.enabled ? 8000 : 20000,
          Math.max(1200, deadline - Date.now() + 850)
        );

        if (d.enabled && !d.round) {
            delay = Math.min(delay, 1000);
        }
      } catch (e) {
        if (!stopped) {
          set(old => ({
            path,
            data: old.path === path ? old.data : null,
            error: e.message
          }));
        }
      } finally {
        busy = false;
        if (!stopped) timer = setTimeout(load, delay);
      }
    }

    load();
    document.addEventListener('visibilitychange', load);

    return () => {
      stopped = true;
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, [path, version]);

  return {
    ...(state.path === path ? state : {}),
    retry: () => refresh(v => v + 1)
  };
}

function Remaining({ deadline }) {
  const [now, tick] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => tick(Date.now()), 250);
    return () => clearInterval(interval);
  }, []);

  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  const pad = v => String(v).padStart(2, '0');

  return (
    <strong role="timer">
      {pad(Math.floor(left / 60))}:{pad(left % 60)}
    </strong>
  );
}

function ResultPreview({game}) {
  const count = game === '5d' ? 5 : ['k3','moto'].includes(game) ? 3 : 1;
  const start = ['k3','moto'].includes(game) ? 1 : 0;
  const options = Array.from({length: game === 'k3' ? 6 : 10}, (_,i) => i + start);
  const [values,setValues] = useState(() => options.slice(0,count));
  const duplicate = game === 'moto' && new Set(values).size !== count;
  return (
    <details>
      <summary>Preview a sample result</summary>
      <p>Preview only. Live draws, history and payouts stay unchanged.</p>
      <div className="dash-tools">
        {values.map((value,i) => (
          <label key={i}>
            {game === '5d' ? 'ABCDE'[i] : game === 'moto' ? 'Rank ' + (i+1) : game === 'k3' ? 'Die ' + (i+1) : 'Number'}
            <select value={value} onChange={e => setValues(values.map((n,j) => i === j ? Number(e.target.value) : n))}>
              {options.map(n => <option key={n}>{n}</option>)}
            </select>
          </label>
        ))}
        <output>{duplicate ? 'Choose a different bike for each rank.' : values.join(' / ')}</output>
      </div>
    </details>
  );
}

function LiveResultEditor({ readOnly, game, seconds, round, preset, retry, options }) {
  const [busy, setBusy] = useState(false);
  const [status, say] = useState('');
  const count = game === '5d' ? 5 : ['k3', 'moto'].includes(game) ? 3 : 1;
  const start = ['k3', 'moto'].includes(game) ? 1 : 0;
  const numberOptions = Array.from({ length: game === 'k3' ? 6 : 10 }, (_, i) => i + start);
  const [values, setValues] = useState(() =>
    preset?.slice(0, count) ?? Array.from({ length: count }, () => start)
  );

  // The parent key resets the draft only when the round or saved result changes.

  function selectChoice(choice) {
    const [group, value] = String(choice).split(':');
    const number = Number(value);

    if (game === 'moto') {
      const index = ['1st', '2nd', '3rd'].indexOf(group);
      if (index >= 0 && Number.isInteger(number) && number >= 1 && number <= 10) {
        setValues(current => current.map((item, i) => i === index ? number : item));
      } else if (index >= 0 && ['Big', 'Small'].includes(value)) {
        setValues(current => current.map((item, i) => i === index ? (value === 'Big' ? 6 : 4) : item));
      }
      return;
    }

    if (game === '5d') {
      const index = 'ABCDE'.indexOf(group);
      if (index >= 0 && Number.isInteger(number) && number >= 0 && number <= 9) {
        setValues(current => current.map((item, i) => i === index ? number : item));
      } else if (index >= 0 && ['Big', 'Small', 'Odd', 'Even'].includes(value)) {
        setValues(current => current.map((item, i) =>
          i === index
            ? value === 'Big' ? 5 : value === 'Small' ? 4 : value === 'Odd' ? 5 : 4
            : item
        ));
      } else if (group === 'Sum' && ['Big', 'Small', 'Odd', 'Even'].includes(value)) {
        setValues(value === 'Big' ? [5, 5, 5, 5, 5] :
          value === 'Small' ? [4, 4, 4, 4, 4] :
          value === 'Odd' ? [5, 5, 5, 5, 5] :
          [4, 4, 4, 4, 4]);
      }
      return;
    }

    if (game === 'k3') {
      if (group === 'Total' && Number.isInteger(number) && number >= 3 && number <= 18) {
        for (let first = 1; first <= 6; first++) {
          for (let second = 1; second <= 6; second++) {
            const third = number - first - second;
            if (third >= 1 && third <= 6) {
              setValues([first, second, third]);
              return;
            }
          }
        }
      }
      return;
    }

    if (group === 'Number' && Number.isInteger(number) && number >= 0 && number <= 9) {
      setValues([number]);
      return;
    }

    if (group === 'Size') {
      if (value === 'Big') setValues([5]);
      if (value === 'Small') setValues([4]);
      return;
    }

    if (group === 'Color') {
      if (value === 'Green') setValues([1]);
      if (value === 'Red') setValues([2]);
      if (value === 'Violet') setValues([5]);
    }
  }

  async function save(event) {
    event.preventDefault();
    if (readOnly || busy) return;
    if (game === 'moto' && new Set(values).size !== count) {
      say('Choose a different bike for each rank.');
      return;
    }

    setBusy(true);
    say('');
    try {
      await api('/lottery/' + game + '/result', {
        method: 'PUT',
        body: JSON.stringify({
          seconds,
          closes_at: round.closes_at,
          result: values
        })
      });
      say('Pre-result saved. It will publish after the round closes.');
      retry();
    } catch (error) {
      say(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (readOnly || busy) return;
    setBusy(true);
    say('');
    try {
      await api('/lottery/' + game + '/result', {
        method: 'PUT',
        body: JSON.stringify({
          seconds,
          closes_at: round.closes_at,
          result: null
        })
      });
      say('Automatic draw restored.');
      retry();
    } catch (error) {
      say(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (readOnly) return null;
  if (!round) return (
    <section className="surface round-controls">
      <h3>Result Override</h3>
      <p>Waiting for an open round. Controls will appear automatically.</p>
    </section>
  );

  return (
    <section className="surface round-controls">
      <h3>Result Override</h3>
      <p>{preset ? 'Saved override: ' + preset.join(' · ') : 'Automatic draw'} · This round only</p>
      {options && (
        <div className="round-choice-picker">
          <div className="round-choice-heading">
            <span>Choose the winning result</span>
            <small>Quick select</small>
          </div>
          {game !== 'wingo' && game !== 'trx' && (
            <div className="round-choice-label">Game options</div>
          )}
          <div className="round-choice-chips">
            {options.Number && (
              <div className="round-number-grid" role="group" aria-label="Winning number">
                {options.Number.map(choice => (
                  <button key={choice} type="button" aria-label={label('Number:' + choice)}
                    aria-pressed={values[0] === Number(choice)}
                    data-digit={choice} data-odd={Number(choice) % 2 === 1}
                    onClick={() => selectChoice('Number:' + choice)}>
                    <span>{choice}</span>
                  </button>
                ))}
              </div>
            )}
            {Object.entries(options).filter(([group]) => group !== 'Number').flatMap(([group, choices]) =>
              choices.map(choice => (
                <button
                  type="button"
                  key={group + ':' + choice}
                  className={
                    (group === 'Size' && ((choice === 'Big' && values[0] >= 5) || (choice === 'Small' && values[0] < 5)))
                      ? 'active-choice'
                      : ''
                  }
                  onClick={() => selectChoice(group + ':' + choice)}
                >
                  {label(group + ':' + choice)}
                </button>
              ))
            )}
          </div>
        </div>
      )}
      <form onSubmit={save}>
        <fieldset disabled={busy}>
          <div className="round-result-controls">
            <div className="round-result-values">
            {Array.from({ length: count }, (_, i) => (
              <label key={i}>
                {game === '5d' ? 'ABCDE'[i] : game === 'moto' ? 'Rank ' + (i + 1) : game === 'k3' ? 'Die ' + (i + 1) : 'Number'}
                <select
                  name={'result-' + i}
                  value={values[i]}
                  onChange={e => setValues(current =>
                    current.map((item, index) => index === i ? Number(e.target.value) : item)
                  )}
                >
                  {numberOptions.map(value => <option key={value}>{value}</option>)}
                </select>
              </label>
            ))}
            </div>
            <div className="round-result-actions">
            <button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save override'}</button>
            <button type="button" disabled={!preset || busy} onClick={cancel}>Cancel override</button>
            </div>
          </div>
          <output>{status}</output>
        </fieldset>
      </form>
    </section>
  );
}

function Monitor({ readOnly, game, durations, initial }) {
  const [query, update] = useState({
    seconds: initial.timers[0],
    page: 1,
    historyPage: 1
  });

  const { seconds, round, page, historyPage } = query;
  const change = fields => update(prev => ({ ...prev, ...fields }));
  const selectRound = value => change({ round: value, page: 1 });

  const params = new URLSearchParams(
    Object.entries(query).filter(([, v]) => v)
  );

  const { data: d, error, retry } = useMonitor(
    '/lottery/' + game + '/monitor?' + params
  );

  const [config, store] = useState(initial);

  useEffect(() => {
    if (!d) return;
    store(d.config);

    if (page > 1 && !d.rows.length) {
      update(prev => ({ ...prev, page: 1 }));
    }
    if (historyPage > 1 && !d.history.length) {
      update(prev => ({ ...prev, historyPage: 1 }));
    }
  }, [d, page, historyPage]);

  function filter(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    change({
      ...f,
      historyPage: 1,
      page: 1
    });
  }

  const selected = d?.round;
  const status = !d?.catalogueActive
    ? 'Catalogue offline'
    : !d.config.enabled
      ? 'Paused'
      : !d.config.timers.includes(seconds)
        ? 'Timer off'
        : !selected
          ? 'Awaiting round'
          : 'Active';

  return (
    <div className="lottery-monitor">
      {error && (
        <p className="error" role="alert">
          {error} <button onClick={retry}>Retry</button>
        </p>
      )}

      <section className="round-overview" aria-label="Round overview">
        {!d && <p className="round-loading" role="status">{error ? 'Round unavailable' : 'Retrieving round…'}</p>}
        {d && (
          <div className="round-summary">
            <div className="round-identity">
              <div className="round-meta">
                <b>{initial.name} · {duration(seconds)}</b>
                <span className={status === 'Active' && !round ? 'round-live' : ''}>{round ? 'Completed round' : status}</span>
              </div>
              <small>Period ID</small>
              <h2>{selected ? periodId(selected.closes_at) : 'No scheduled round'}</h2>
            </div>
            <div className="round-schedule">
              <div><small>Start</small><b>{when(selected?.starts_at)}</b></div>
              <div><small>End</small><b>{when(selected?.closes_at)}</b></div>
            </div>
            <div className="round-clock">
              <small><RoundIcon name="clock" />{round ? 'System result' : 'Time remaining'}</small>
              {round ? (
                <strong>{selected?.result?.join(' · ')}</strong>
              ) : selected && d.enabled ? (
                <Remaining deadline={d.deadline} />
              ) : (
                <strong>—</strong>
              )}
            </div>
            <div className="round-people">
              <small><RoundIcon name="people" />Participants</small>
              <strong>{d.participants}</strong>
            </div>
          </div>
        )}
        <div className="dash-tools round-tools">
          <label>
            Duration
            <select
              value={seconds}
              onChange={e => change({
                seconds: +e.target.value,
                page: 1,
                historyPage: 1,
                round: null
              })}
            >
              {durations.map(s => (
                <option key={s} value={s}>
                  {duration(s)}
                  {config.timers.includes(s) ? '' : ' · off'}
                </option>
              ))}
            </select>
          </label>

          <button onClick={() => selectRound(null)} aria-pressed={!round}>
            <RoundIcon name="live" /> Live round
          </button>
          <button onClick={retry}><RoundIcon name="refresh" /> Refresh</button>
          <small>All times in IST</small>
        </div>
      </section>

      {d && (
        <>
          {!round && (
            <LiveResultEditor
              key={`${game}-${seconds}-${selected?.closes_at}-${selected?.preset_result?.join('.') || 'auto'}`}
              readOnly={readOnly}
              game={game}
              seconds={seconds}
              round={selected}
              preset={selected?.preset_result}
              retry={retry}
              options={d.options}
            />
          )}

          <div className="round-job">
            Scheduler · {d.job?.status || 'Unavailable'}
            {'　'}Last success · {when(d.job?.last_success)}
            {d.job?.error_code && (
              <span className="error">
                {' '}{d.job.error_code} · {d.job.failures} failures
              </span>
            )}
            {round && d.enabled && (
              <button onClick={() => selectRound(null)}>
                Live · {periodId(d.current)} ↗
              </button>
            )}
          </div>
        </>
      )}

      {d && (
        <section className="surface">
          <div className="live-bets-heading">
            <div>
              <h3>Live player entries</h3>
              <small>{round ? 'Completed round entries' : `Updates every second · ${periodId(d.current)}`}</small>
            </div>
            <strong>{d.entries} entries</strong>
          </div>
          {!d.rows.length ? (
            <p className="empty-state">No entries in this round yet.</p>
          ) : (
            <div className="dash-table live-bets-table">
              <table>
                <thead>
                  <tr>
                    <th>Player</th>
                    <th>Selection</th>
                    <th>Amount</th>
                    <th>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {d.rows.map(row => (
                    <tr key={row.id}>
                      <td>
                        <b>{row.public_id}</b>
                        {row.nickname && <small>{row.nickname}</small>}
                      </td>
                      <td><span className="choice-badge">{label(row.choice)}</span></td>
                      <td><strong>{row.reward ?? 0}</strong></td>
                      <td>{when(row.submitted_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager
            page={page}
            total={d.matches}
            limit={d.limit}
            change={page => change({ page })}
          />
        </section>
      )}



      {d && (
        <section className="surface">
          <h3>Completed rounds · {d.historyTotal}</h3>

        <form className="dash-tools" onSubmit={filter}>

          <label>
            From <input type="date" name="from" />
          </label>
          <label>
            To <input type="date" name="to" />
          </label>

          <button>Filter draws</button>
          <button
            type="reset"
            onClick={() => change({
              from: '',
              to: '',
              page: 1,
              historyPage: 1,
              round: null
            })}
          >
            Reset
          </button>
        </form>

          {!readOnly && <ResultPreview key={game} game={game}/>}
          {!d.history.length ? (
            <p>No completed rounds in this range.</p>
          ) : (
            <div className="dash-table">
              <table>
                <thead>
                  <tr>
                    <th>Period ID</th>
                    <th>End time</th>
                    <th>System result</th>
                    <th>Participants</th>
                  </tr>
                </thead>
                <tbody>
                  {d.history.map(r => (
                    <tr key={r.closes_at}>
                      <td>{periodId(r.closes_at)}</td>
                      <td>{when(r.closes_at)}</td>
                      <td>{r.result.join(' · ')}</td>
                      <td>
                        <button
                          aria-pressed={r.closes_at === round}
                          onClick={() => {
                            selectRound(r.closes_at);
                            window.scrollTo(0, 0);
                          }}
                        >
                          View round
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <Pager
            page={historyPage}
            total={d.historyTotal}
            limit={d.limit}
            change={historyPage => change({ historyPage })}
          />
        </section>
      )}
    </div>
  );
}

export default function Lottery({readOnly}) {
  const [data, set] = useState(null);
  const [error, say] = useState('');
  const [game, select] = useState('');

  function load() {
    say('');
    api('/lottery?scope=config')
      .then(d => {
        set(d);
        select(d.configs[0]?.id);
      })
      .catch(e => say(e.message));
  }

  useEffect(() => { load(); }, []);

  if (error) {
    return (
      <p role="alert">
        {error} <button onClick={load}>Retry</button>
      </p>
    );
  }

  if (!data) return <p role="status">Retrieving games…</p>;

  if (!data.configs.length) {
    return <p>No lottery games configured.</p>;
  }

  return (
    <div className="lottery-page">
      <h2>Lottery Management</h2>

      <div
        role="group"
        aria-label="Lottery game"
        className="round-games"
      >
        {data.configs.map(c => (
          <button
            key={c.id}
            aria-pressed={game === c.id}
            onClick={() => select(c.id)}
          >
            <RoundIcon name={c.id} />{c.name}
          </button>
        ))}
      </div>

      <Monitor readOnly={readOnly}
        key={game}
        game={game}
        initial={data.configs.find(c => c.id === game)}
        durations={data.durations}
      />
    </div>
  );
}
