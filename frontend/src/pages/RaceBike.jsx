import {useId} from 'react';

export default function RaceBike({color,number,rider=false}) {
  const id=useId().replaceAll(':','');
  const paint='url(#'+id+'paint)';
  const steel='url(#'+id+'steel)';
  return <svg viewBox={rider?'0 0 240 210':'0 84 240 120'} aria-hidden="true">
    <defs>
      <linearGradient id={id+'paint'} x2="0.3" y2="1">
        <stop stopColor="white"/><stop offset=".24" stopColor={color}/><stop offset=".67" stopColor={color}/><stop offset="1" stopColor="#141e49"/>
      </linearGradient>
      <linearGradient id={id+'steel'} x2=".7" y2="1">
        <stop stopColor="#fff"/><stop offset=".38" stopColor="#7a93a9"/><stop offset=".55" stopColor="#e1f7ff"/><stop offset="1" stopColor="#384769"/>
      </linearGradient>
    </defs>
    <ellipse cx="122" cy="193" rx="115" ry="7" fill="#071132" opacity=".45"/>
    {[48,191].map(x=><g key={x} transform={'translate('+x+' 156)'}>
      <circle r="38" fill="#101421" stroke="#31394c" strokeWidth="4"/>
      <circle r="29" fill="#233556" stroke={color} strokeWidth="3"/>
      {Array.from({length:10},(_,i)=><path key={i} transform={'rotate('+i*36+')'} d="M-3 0L-2-29H2L6 0Z" fill={steel}/>)}
      <circle r="17" fill="#526579" stroke={steel} strokeWidth="4"/>
      <circle r="11" stroke="#16233d" strokeWidth="3" strokeDasharray="3 2" fill={steel}/>
    </g>)}
    <path d="M48 156L110 143 191 156M48 156L76 104" stroke="#111932" strokeWidth="12" fill="none"/>
    <path d="M48 156L77 104M190 156L113 153" stroke={steel} strokeWidth="6"/>
    <path fill={steel} d="M113 171L163 164 205 130 211 135 173 173 108 179Z"/>
    <path d="M18 127Q43 99 78 121L82 131Q46 114 18 135Z" fill={paint}/>
    <path d="M68 104L81 80 102 94Q127 78 142 103L163 104 191 85 225 87 176 118 146 146 98 151Z" fill="#101624"/>
    <path d="M166 106L192 87 225 87 207 96 163 112Z" fill={paint}/>
    <path d="M37 101L63 88 84 96 112 86Q138 82 146 109L126 125 143 165 89 167 68 119 39 116Z" fill={paint} stroke="#102052" strokeWidth="2"/>
    <path d="M42 102L65 96 76 107 50 110ZM91 154L132 142 137 152 99 162Z" fill="white"/>
    <path d="M49 95L71 73 86 94Z" fill="#102657" opacity=".8"/>
    <path d="M52 92L71 73 75 78Z" fill="#bbeaff"/>
    <path d="M72 94L85 89 91 92" fill="none" stroke={steel} strokeWidth="4"/>
    <circle cx="98" cy="124" r="19" fill="#101830" stroke={steel} strokeWidth="3"/>
    <text x="98" y="133" fontSize="25" fontWeight="900" fontStyle="italic" textAnchor="middle" fill="white">{number}</text>
    {rider&&<g strokeLinejoin="round">
      <path d="M118 43L140 34 161 43 184 72 162 102 150 92 163 71 154 63 159 104 115 104 119 62 103 78 112 95 97 102 80 76Z" fill={paint} stroke="#102459" strokeWidth="2"/>
      <path d="M113 53L160 53 166 61H143L142 86H136L135 61H110Z" fill="white"/>
      <path d="M128 30H150L149 42 139 48 128 41Z" fill="#cc7351"/>
      <path d="M127 14Q139 1 151 14L150 29 145 36H134L128 30Z" fill="#f4ad79"/>
      <path d="M126 23Q120 4 137 4Q155 2 152 24L146 15 140 18 133 14Z" fill="#15162b"/>
      <path d="M130 22h5m7 0h5m-12 8q4 3 8 0" stroke="#422531" strokeWidth="1.6" fill="none"/>
      <path d="M117 97L157 97 171 145 182 192H161L139 126 132 160 131 195H112L110 153Z" fill={paint} stroke="#14265a" strokeWidth="2"/>
      <path d="M120 104L116 158 120 183M152 104L173 182" fill="none" stroke="#eef5ff" strokeWidth="4"/>
      <path d="M111 181H132V201H102Q98 195 111 190ZM159 181H180L181 190Q197 195 190 201H163Z" fill="#151829"/>
      <path d="M114 94H159M123 100H157" stroke="white" strokeWidth="3"/>
      <path d="M157 87L167 96 158 106 149 100Z" fill="#141a2f"/>
      <path d="M86 89Q82 63 103 64Q125 65 119 93L111 105 94 103Z" fill={steel} stroke="#26305b" strokeWidth="2"/>
      <path d="M86 76H118L114 90 92 88Z" fill="#101832"/>
      <path d="M90 79h22" stroke="#9befff" strokeWidth="2"/>
      <path d="M93 94L109 96 112 101 96 100Z" fill={color}/>
    </g>}
  </svg>;
}
