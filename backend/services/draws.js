const { randomInt } = require('node:crypto');

const games = {
  wingo: 'WinGo', k3: 'K3', '5d': '5D', trx: 'TRX WinGo', moto: 'Moto Racing',
};
const durations = [30,60,180,300,600];
const range = (start,end) => Array.from({length:end-start+1}, (_,i) => String(start+i));
const sides = ['Big','Small','Odd','Even'];
const digits = range(0,9);

function options(game) {
  switch (game) {
    case 'moto': return Object.fromEntries(['1st','2nd','3rd'].map(rank => [rank,[...range(1,10),...sides]]));
    case '5d': return { ...Object.fromEntries([...'ABCDE'].map(pos => [pos,[...digits,...sides]])), Sum:sides };
    case 'k3': return {Total:[...range(3,18),...sides], Pattern:['Pair','Triple','All different']};
    default: return {Number:digits, Color:['Green','Violet','Red'], Size:['Big','Small']};
  }
}

function draw(game) {
  if (game === 'moto') {
    const bikes = range(1,10);
    return Array.from({length:3}, () => Number(bikes.splice(randomInt(bikes.length),1)[0]));
  }
  if (game === 'k3') return Array.from({length:3}, () => randomInt(1,7));
  return Array.from({length:game === '5d' ? 5 : 1}, () => randomInt(10));
}

function winners(game, numbers) {
  const hits = [];
  function score(group,n,cutoff,exact=true) {
    if (exact) hits.push(group+':'+n);
    hits.push(group+':'+(n>=cutoff?'Big':'Small'), group+':'+(n%2?'Odd':'Even'));
  }
  const total = numbers.reduce((a,b)=>a+b,0);
  if (game === 'moto') numbers.forEach((n,i)=>score(['1st','2nd','3rd'][i],n,6));
  else if (game === '5d') {
    numbers.forEach((n,i)=>score('ABCDE'[i],n,5));
    score('Sum',total,23,false);
  } else if (game === 'k3') {
    score('Total',total,11);
    hits.push('Pattern:'+['','Triple','Pair','All different'][new Set(numbers).size]);
  } else {
    hits.push('Number:'+total,'Color:'+(total%2?'Green':'Red'),'Size:'+(total>=5?'Big':'Small'));
    if (total%5===0) hits.push('Color:Violet');
  }
  return hits;
}
module.exports = { games, durations, options, draw, winners };
