import { useEffect } from 'react';
import { create } from 'zustand';
import client from '../api/client';
import useAuthStore from './authStore';

let request;
const empty = { data: null, error: '', refreshing: false };

const useWallet = create(set => ({
  ...empty,
  ensure: () => refresh(),
  reload: () => refresh(true),
  reset: () => {
    request?.controller.abort();
    request = undefined;
    set(empty);
  }
}));

function refresh(force = false) {
  if (!useAuthStore.getState().accessToken) return;
  if (request && !force) return request.promise;
  request?.controller.abort();
  const controller = new AbortController();
  const { signal } = controller;
  useWallet.setState({refreshing: true});
  const promise = client.get('/wallet/inr', {signal, timeout: 10000})
    .then(({data}) => {
      if (signal.aborted) return;
      if (!Number.isFinite(data?.balance) || data.currency !== (data.demo ? 'DEMO' : 'INR') || data.source !== 'wallets') {
        throw new Error('Invalid wallet response');
      }
      useWallet.setState({data, error: ''});
    })
    .catch(error => {
      if (!signal.aborted) useWallet.setState({
        data: null, error: error.response?.data?.error || 'Wallet balance unavailable.'
      });
    })
    .finally(() => {
      if (request?.controller === controller) {
        request = undefined;
        useWallet.setState({refreshing: false});
      }
    });
  request = {controller, promise};
  return promise;
}

// The wallet is intentionally memory-only. Access token renewal keeps the same session.
useAuthStore.subscribe((next, previous) => {
  if (!next.accessToken || next.refreshToken !== previous.refreshToken || next.user?.id !== previous.user?.id) {
    useWallet.getState().reset();
  }
});

export function useWalletSync() {
  const active = useAuthStore(state => Boolean(state.accessToken));
  const session = useAuthStore(state => state.refreshToken);
  const id = useAuthStore(state => state.user?.id);
  useEffect(() => {
    if (!active) return;
    const poll = () => { if (!document.hidden) refresh(); };
    poll();
    const timer = setInterval(poll, 5000);
    window.addEventListener('focus', poll);
    window.addEventListener('online', poll);
    window.addEventListener('pageshow', poll);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', poll);
      window.removeEventListener('online', poll);
      window.removeEventListener('pageshow', poll);
      document.removeEventListener('visibilitychange', poll);
      useWallet.getState().reset();
    };
  }, [active, session, id]);
}

export default useWallet;
