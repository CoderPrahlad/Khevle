import {useEffect} from 'react';
import {animate, motion, useMotionValue} from 'framer-motion';

// Pip positions in a 50 x 50 face. Opposite faces always add up to seven.
const pips = [
  [], [4], [0,8], [0,4,8], [0,2,6,8], [0,2,4,6,8], [0,2,3,5,6,8],
];

function Pips({value}) {
  return <g fill={value===1 || value===4 ? '#ffea16' : '#fffdf8'}>
    {pips[value].map(i=><circle key={i} cx={10+i%3*15} cy={10+Math.floor(i/3)*15}
      r={value===1 ? 9.5 : 5.6}/>)}
  </g>;
}

export function Faces({values}) {
  return <span className="k3-faces" role="img" aria-label={'Dice: '+values.join(', ')}>
    {values.map((value,index)=><svg key={index} viewBox="0 0 50 50" aria-hidden="true">
      <rect width="50" height="50" rx="10" fill="#ff302e"/>
      <Pips value={value}/>
    </svg>)}
  </span>;
}

// The rest pose has 1 on top, 3 facing front and 2 on the right.
// The camera stays fixed. An inner cube turns the server's face upward
// while the outer reel is still spinning.
const poses = [null, [0,0], [0,-90], [90,0], [-90,0], [0,90], [180,0]];
const faceTransforms = [
  'rotateX(90deg)', 'rotateY(90deg)', 'rotateY(0deg)',
  'rotateY(180deg)', 'rotateY(-90deg)', 'rotateX(-90deg)',
];

function Reel({index,value,rolling,landing,onStop}) {
  const angle = useMotionValue(0);
  const [x,z] = poses[value];

  useEffect(()=>{
    if (!rolling) {
      angle.set(0);
      return;
    }
    const start = angle.get();
    const turnTime = 0.32-index*0.025;
    const loop = animate(angle,start-360,{
      duration:turnTime, ease:'linear', repeat:Infinity,
    });
    let brake;
    // Never stop on a timer alone. Only an actual result starts the brake.
    const delay = landing && setTimeout(()=>{
      loop.stop();
      const from = angle.get();
      const target = 360*(Math.floor(from/360)-1);
      // Match the incoming angular speed, then overshoot and settle.
      const slope = (360/turnTime)*(1.05*0.78)/(from-target+8);
      brake = animate(angle,[from,target-8,target+2,target],{
        duration:1.05,
        times:[0,0.78,0.92,1],
        ease:[[0.2,0.2*slope,0.42,1],'easeOut','easeInOut'],
        onComplete:()=>{if (index===2) onStop(landing);},
      });
    },180+index*420);
    return ()=>{
      clearTimeout(delay);
      loop.stop();
      brake?.stop();
    };
  },[angle,index,rolling,landing,onStop]);

  return <div className="k3-window">
    <motion.div className="k3-rotor" style={{rotateX:angle}}>
      <div className="k3-cube" style={{transform:
        `rotateX(-28deg) rotateY(-45deg) rotateX(${x}deg) rotateZ(${z}deg)`}}>
        {faceTransforms.map((transform,i)=>
          <div className="k3-face" key={i} data-value={i+1}
            style={{transform:transform+' translateZ(.5em)'}}>
            <svg viewBox="0 0 50 50"><Pips value={i+1}/></svg>
          </div>
        )}
      </div>
    </motion.div>
  </div>;
}

export function DiceTray({last,spinning,landing,onStop}) {
  const values = last?.result ?? [1,2,4];
  const rolling = spinning || !!landing;
  const description = rolling ? 'Rolling dice…' : last ? 'Previous roll: '+values.join(', ') : 'Preview. Waiting for first result.';
  return <div className={'k3-tray'+(rolling?' is-rolling':'')} role="img" aria-label={description} title={description}>
    <div className="k3-reels" aria-hidden="true">
      {values.map((value,index)=><Reel key={index} index={index} value={value}
        rolling={rolling} landing={landing} onStop={onStop}/>)}
    </div>
    {!last && !rolling && <span>Preview · First roll pending</span>}
  </div>;
}
