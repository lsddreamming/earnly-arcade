// Body control runs here, off to the side, so finding the player never slows the game down.
import{makeFollower}from'./spud-slopes-track.js';
let F=null,g=null,size=0;
onmessage=({data:{buf,W,H,dt,reset}})=>{const d=new Uint8ClampedArray(buf);if(!F||size!==W*H){F=makeFollower(W,H);g=new Uint8Array(size=W*H)}if(reset)F.reset();
 for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=(d[j]*77+d[j+1]*150+d[j+2]*29)>>8;
 const f=F.step(g,dt,d);postMessage({f:f&&{x:f.x,y:f.y,s:f.s,seen:f.seen,quiet:f.quiet},buf},[buf])};
