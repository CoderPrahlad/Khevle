import client from './client';
import auth from '../store/authStore';
import wallet from '../store/walletStore';

export const firstTimer = game => ['k3','5d','moto'].includes(game) ? 60 : 0;
let prepared;
auth.subscribe((next, prev) => {
  if (next.refreshToken !== prev.refreshToken || next.user?.id !== prev.user?.id || !next.accessToken) prepared = undefined;
});

export async function fetchRound(url, seconds, viewer, signal) {
  const saved = prepared;
  if (saved && saved.url === url && saved.seconds === seconds && saved.viewer === viewer &&
      performance.now() - saved.at < 1500 && saved.data.closes_at - saved.data.now > performance.now() - saved.at) {
    queueMicrotask(() => { if (prepared === saved && !signal.aborted) prepared = undefined; });
    return {...saved.data, now: saved.data.now + Math.floor(performance.now() - saved.at)};
  }
  prepared = undefined;
  const {data} = await client.get(url, {
    params: {seconds}, headers: viewer ? {'X-Viewer-Demo':'1'} : {}, signal, timeout: 10000
  });
  if (!data?.seconds || !Number.isFinite(data.now) || !Number.isFinite(data.closes_at) ||
      !Array.isArray(data.mine) || !Array.isArray(data.history)) throw Error('Invalid round');
  return data;
}

export async function prepareGame(game, signal) {
  const session = auth.getState();
  if (session.accessToken && !wallet.getState().data) await wallet.getState().ensure();
  if (signal.aborted) return;
  const balance = wallet.getState().data;
  if (session.accessToken && !balance) throw Error('Wallet unavailable');
  const viewer = Boolean(session.accessToken && (session.user?.demo || balance?.demo));
  const url = (session.accessToken ? '/lottery/' : '/lottery/practice/') + game;
  const seconds = firstTimer(game);
  const start = performance.now();
  const data = await fetchRound(url, seconds, viewer, signal);
  if (signal.aborted || auth.getState().refreshToken !== session.refreshToken ||
      auth.getState().user?.id !== session.user?.id) return;
  const latency = data.receivedAt ? Math.max(0, (performance.now()-start-(data.now-data.receivedAt))/2) : 0;
  const entry = {url, seconds, viewer, data, at: performance.now()-latency};
  prepared = entry;
  setTimeout(() => { if (prepared === entry) prepared = undefined; }, 1500);
}
