import { useId } from 'react';

export default function ClubArt({ kind, label }) {
  const id = useId().replaceAll(':', '');
  const paint = name => 'url(#' + id + name + ')';
  const gold = paint('gold'), blue = paint('blue'), red = paint('red');
  const colors = {
    gold: ['#fffabb','#ffbd22','#b84400','#ffe779'],
    blue: ['#eaffff','#34eaff','#196aff','#2814ae'],
    red: ['#fff0b5','#ff6261','#ed1045','#750733'],
    white: ['white','white','#afdfff','#6369cb'],
  };
  const pip = (x,y) => <circle key={x+'-'+y} cx={x} cy={y} r="5" fill="white"/>;
  const gem = <>
    <path d="M6 42 27 17H73L94 42 50 88Z" fill={blue} stroke="#c6fbff" strokeWidth="3"/>
    <path fill="#fff" d="M6 42 27 17 33 42 50 18 66 42 73 17 94 42Z" opacity=".7"/>
    <path fill="#087aff" d="M27 17 50 18 33 42ZM50 18 73 17 66 42ZM6 42H33L50 88Z"/>
    <path d="M33 42 50 88 66 42 50 18Z" fill={blue}/>
    <path d="M6 42H94M27 17 50 88 73 17" stroke="white" fill="none" opacity=".8"/>
  </>;
  const art = {
    gem,
    slots: <g transform="rotate(6 50 50)">
      <path d="M84 66 95 34" stroke={gold} strokeWidth="6"/><circle cx="95" cy="32" r="6" fill={red}/>
      <rect x="5" y="23" width="85" height="60" rx="13" fill={gold} stroke="#fff176" strokeWidth="2"/>
      <rect x="10" y="29" width="75" height="46" rx="7" fill="#721238"/>
      {[12,36,60].map(x=><g key={x}><rect x={x} y="33" width="22" height="37" rx="4" fill={paint('white')}/><text x={x+11} y="62" fontSize="29" fontWeight="1000" fill="#ee1936" textAnchor="middle">7</text></g>)}
      <path d="M23 24 16 6 36 15 47 1 59 15 79 6 72 24Z" fill={gold} stroke="#fff38b"/>
      <circle cx="47" cy="15" r="5" fill={red}/>
      {[17,29,41,53,65,77].map(x=><circle key={x} cx={x} cy="79" r="2" fill="#fffebe"/>)}
    </g>,
    crown: <g fill={gold} stroke="#fff9af" strokeWidth="2"><path d="M17 73 6 24 31 41 50 10 69 41 94 24 83 73Z"/><rect x="16" y="74" width="68" height="10" rx="5"/><path d="M50 32 63 50 50 68 37 50Z" fill={red}/></g>,
    dice: <g transform="rotate(-18 50 50)"><rect x="15" y="15" width="72" height="76" rx="16" fill="#920837"/><rect x="15" y="10" width="72" height="72" rx="16" fill={red} stroke="#ffcf98" strokeWidth="3"/>{pip(31,26)}{pip(71,26)}{pip(51,46)}{pip(31,66)}{pip(71,66)}</g>,
    rocket: <g transform="rotate(38 50 50)"><path d="M39 69Q38 89 50 103Q62 89 61 69" fill={gold}/><path d="M37 44Q14 50 21 85L50 66 79 85Q86 50 63 44" fill={red}/><path d="M50 0Q22 28 38 73H62Q78 28 50 0" fill={paint('white')}/><path d="M50 0Q41 9 37 22H63Q59 9 50 0" fill={red}/><circle cx="50" cy="40" r="11" fill={blue} stroke="#293696" strokeWidth="3"/></g>,
    ball: <g transform="rotate(-17 50 50)"><circle cx="50" cy="50" r="41" fill={label==='5D'?blue:red}/><circle cx="50" cy="50" r="26" fill={paint('white')}/><text x="50" y="60" fill="#2b287b" fontSize="29" textAnchor="middle" fontWeight="1000">{label || '8'}</text></g>,
    pad: <><path d="M14 34Q19 18 36 26H64Q81 18 86 34L96 70Q97 92 75 78L63 65H37L25 78Q3 92 4 70Z" fill={paint('white')} stroke="#72dbff" strokeWidth="3"/><path d="M18 46H40M29 35V57" stroke="#262873" strokeWidth="8"/><circle cx="68" cy="49" r="6" fill={blue}/><circle cx="79" cy="38" r="6" fill={red}/></>,
    plane: <g transform="rotate(-30 50 50)" fill={red} stroke="#ffd3ae" strokeWidth="2"><path d="M34 45 23 4H42L66 45M15 51 1 25H14L36 45"/><path d="M6 45H86Q109 49 87 60H21Z"/><path d="M38 54 19 92H41L70 54"/><path d="M68 44Q73 26 85 44" fill={blue}/></g>,
  };
  return <svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>{Object.entries(colors).map(([name, stops])=><linearGradient key={name} id={id+name} x2=".24" y2="1">{stops.map((color,i)=><stop key={i} offset={i/3} stopColor={color}/>)}</linearGradient>)}</defs>
    {art[kind]}
    <path fill="white" d="M22 10 25 21 36 24 25 27 22 38 19 27 8 24 19 21ZM82 66 84 73 91 75 84 77 82 84 80 77 73 75 80 73Z"/>
  </svg>;
}
