// The same ribbon and medal geometry is shared by both finishes.
const gold = ['#8e2712','#c63b12','#fb7734','#ffb558','#ffe791','#fff9df','#fff7e7'];
const silver = ['#35547d','#5f80a5','#92b2d8','#c4d8ee','#e5f2ff','#ffffff','#eff7ff'];

export default function ResultMedal({won}) {
  const [shadow, fold, edge, light, high, white, emblem] = won ? gold : silver;
  const id = won ? 'gold-' : 'silver-';
  const paint = name => 'url(#' + id + name + ')';
  const gradient = (name, stops, x2=1, y2=0) =>
    <linearGradient id={id+name} x2={x2} y2={y2}>
      {stops.map(([offset,color]) => <stop key={offset} offset={offset} stopColor={color}/>)}
    </linearGradient>;

  return <svg className="result-medal" viewBox="0 0 386 170" aria-hidden="true">
    <defs>
      {gradient('silk', [[0,edge],[.14,high],[.35,light],[.62,edge],[.86,fold],[1,shadow]],1,.23)}
      {gradient('tail', [[0,light],[.12,high],[.26,edge],[.48,light],[.83,fold],[1,shadow]],.8,.52)}
      {gradient('back', [[0,shadow],[.5,fold],[1,edge]],.8,.35)}
      {gradient('feather', [[0,white],[.42,won?'#ffe5d6':'#cfdef1'],[1,edge]],.42,1)}
      {gradient('rim', [[0,high],[.22,light],[.5,edge],[.7,light],[1,high]],.25,1)}
      {gradient('face', [[0,high],[.18,won?'#ffcf60':'#c0d6f2'],[.5,won?'#ffa733':'#98b8dd'],[1,edge]],0,1)}
      <filter id={id+'shade'} x="-40%" y="-40%" width="180%" height="195%">
        <feDropShadow dx="0" dy="5" stdDeviation="3" floodColor={shadow} floodOpacity=".42"/>
      </filter>
    </defs>
    {[false,true].map(flip => <g key={String(flip)} transform={flip?'translate(386 0) scale(-1 1)':undefined}>
      <path d="M0 111C9 86 28 111 80 94L117 117C80 138 34 110 24 157Z" fill={paint('tail')}/>
      <path d="M1 110C10 89 43 116 85 94" fill="none" stroke={high} strokeWidth="3"/>
      <path d="M35 83C49 65 104 45 172 50L159 116C112 107 82 107 61 126Z" fill={paint('silk')}/>
      <path d="M36 83C61 59 124 47 172 50" stroke={high} fill="none" strokeWidth="3"/>
      <path d="M62 126C81 101 124 103 110 124C98 142 78 143 51 135Z" fill={paint('back')}/>
      <path d="M14 155C14 101 72 154 110 119C99 154 14 118 23 162Z" fill={paint('tail')} filter={paint('shade')}/>
      <path d="M23 161C19 125 97 157 110 119" fill="none" stroke={high} strokeWidth="3" strokeLinecap="round"/>
      <g fill={paint('feather')} stroke={white} strokeOpacity=".68" strokeWidth="1.2" filter={paint('shade')}>
        <path d="M151 62Q119 48 113 3Q100 38 122 66Q106 59 93 32Q93 73 126 86Q105 80 92 64Q98 91 127 99Q109 100 99 94Q107 110 137 111L164 92Z"/>
        <path d="M155 65Q124 64 113 3Q100 53 144 79Z"/>
        <path d="M148 80Q117 75 93 32Q97 76 138 91Z"/>
        <path d="M146 93Q114 91 92 64Q101 96 136 101Z"/>
        <path d="M147 99Q116 105 99 94Q115 116 147 109Z"/>
      </g>
    </g>)}
    <g filter={paint('shade')}>
      <circle cx="193" cy="69" r="67" fill={paint('rim')} stroke={light} strokeWidth="2"/>
      <circle cx="193" cy="67" r="60" fill={paint('face')} stroke={edge} strokeWidth="3"/>
      <circle cx="193" cy="67" r="56" fill="none" stroke={white} strokeOpacity=".78" strokeWidth="3"/>
      <circle cx="193" cy="67" r="52" fill="none" stroke={high} strokeOpacity=".48" strokeWidth="2"/>
    </g>
    <g fill={emblem}>
      <path d="M193 28C178 38 174 51 174 70L169 82Q168 89 174 96L183 85H203L212 96Q218 89 217 82L212 70C212 51 208 38 193 28Z"/>
      <path d="M186 95Q193 87 200 95Q201 102 193 110Q185 102 186 95"/>
      <circle cx="193" cy="62" r="12" fill={won?'#ffa22e':'#92b2db'}/>
      <path d="M195 51L185 64H192L190 73L201 60H194Z"/>
    </g>
  </svg>;
}
