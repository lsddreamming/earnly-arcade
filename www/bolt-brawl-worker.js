// Finds the player's face and fists away from the game, so the fight stays smooth.
import{makeFollower}from'./spud-slopes-track.js';import{makeHands}from'./bolt-brawl-hands.js';
let F=null,P=null,g=null,size=0;
onmessage=({data:{buf,W,H,dt,reset}})=>{const d=new Uint8ClampedArray(buf);if(!F||size!==W*H){F=makeFollower(W,H);P=makeHands(W,H);g=new Uint8Array(size=W*H)}if(reset){F.reset();P.reset()}
 for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=(d[j]*77+d[j+1]*150+d[j+2]*29)>>8;
 const f=F.step(g,dt,d),h=P.step(d,f,F.skin,dt);postMessage({f:f&&{x:f.x,y:f.y,s:f.s,seen:f.seen,quiet:f.quiet},h,buf},[buf])};
