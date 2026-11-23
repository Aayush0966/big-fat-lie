const A=(()=>{let c,m,on=true,mi,want=0;try{on=localStorage.snd!='0'}catch(_){}
const cx=()=>{if(!c){c=new(window.AudioContext||window.webkitAudioContext)();m=c.createGain();m.connect(c.destination)}return c};
const t=(f,d,ty='square',v=.07,s=0,e)=>{if(!on)return;try{const x=cx(),o=x.createOscillator(),g=x.createGain(),T=x.currentTime+s;o.type=ty;o.frequency.setValueAtTime(f,T);e&&o.frequency.exponentialRampToValueAtTime(e,T+d);g.gain.setValueAtTime(v,T);g.gain.exponentialRampToValueAtTime(.0001,T+d);o.connect(g);g.connect(m);o.start(T);o.stop(T+d)}catch(_){}};
const arp=(n,d,ty,v)=>n.forEach((f,i)=>t(f,d*1.6,ty,v,i*d));
const run=()=>{clearInterval(mi);if(!on||!want)return;let k=0;const L=[110,110,165,110,147,110,165,196];
 mi=setInterval(()=>{const f=L[k++%8];t(f,.2,'triangle',.05);if(k%2)t(f*4,.04,'square',.012)},230)};
return{unlock(){try{const x=cx();if(x.state!='running')x.resume()}catch(_){}},
pop:()=>t(520,.12,'sine',.12,0,900),tick:()=>t(1200,.04,'square',.04),ding:()=>arp([660,990],.09,'triangle',.12),
stamp:()=>{t(110,.25,'sawtooth',.15,0,40);t(1800,.05,'square',.05)},win:()=>arp([523,659,784,1047],.08,'triangle',.13),
buzz:()=>t(160,.4,'sawtooth',.09,0,70),truth:()=>arp([392,523,659,784,1047],.09,'triangle',.14),
fan:()=>arp([392,392,523,659,784,659,784,1047],.13,'square',.08),
music(){want=1;run()},stop(){want=0;clearInterval(mi)},
toggle(){on=!on;try{localStorage.snd=on?1:0}catch(_){}if(on){run();t(520,.12,'sine',.12,0,900)}else clearInterval(mi);return on},get on(){return on}}})();
