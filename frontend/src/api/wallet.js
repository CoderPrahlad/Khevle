import client from './client';

export const getRequests = () => client.get('/wallet/requests');

export const requestCoins = (amount) => client.post('/wallet/requests', { amount });

export const getWallet = () => client.get('/wallet');

export const getTransactions = (page = 1) =>
  client.get('/wallet/transactions', { params: { page } });