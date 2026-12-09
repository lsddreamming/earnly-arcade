/* Pure mechanical lock rules. Cosmetic precision never changes coin rewards. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SafeCrackerEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const chapters=[{name:'Blue Steel',color:'#71dfff',dark:'#102943'},{name:'Laser Gallery',color:'#b49aff',dark:'#282447'},{name:'Gold Reserve',color:'#ffd685',dark:'#3d2c24'},{name:'Jade Chamber',color:'#80f0c4',dark:'#123c38'},{name:'Core Vault',color:'#ff9ebc',dark:'#3b203c'}];
 const normalize=value=>((Number(value)||0)%100+100)%100;
 function distance(a,b){const raw=Math.abs(normalize(a)-normalize(b));return Math.min(raw,100-raw);}
 function create(score=0,cleared=0,random=Math.random){
  const vault=(cleared+1)%10===0,tumblers=vault?4:3,startDirection=random()<.5?1:-1;
  const directions=Array.from({length:tumblers},(_,index)=>index%2===0?startDirection:-startDirection);
  const combination=[];let previous=Math.floor(random()*100);
  combination.push(previous);
  for(let index=1;index<tumblers;index++){
   let next=previous,tries=0;
   while(distance(previous,next)<18&&tries++<12)next=Math.floor(random()*100);
   if(distance(previous,next)<18)next=normalize(previous+37);
   combination.push(next);previous=next;
  }
  return {vault,tumblers,directions,combination,tolerance:Math.max(2.8,6-score*.05)+(vault?.7:0),limit:Math.max(10000,17000-score*25)+(vault?2500:0),chapter:Math.floor(cleared/10)+1};
 }
 function proximity(config,step,dial){
  if(!config||step<0||step>=config.tumblers)return 0;
  const d=distance(dial,config.combination[step]),reach=Math.max(12,config.tolerance*2.6);
  return Math.max(0,1-d/reach);
 }
 function grade(config,step,dial,direction){
  if(!config||step<0||step>=config.tumblers)return 'miss';
  if(direction!==config.directions[step])return 'direction';
  const d=distance(dial,config.combination[step]);
  if(d>config.tolerance)return 'miss';
  return d<=1.25?'perfect':'clean';
 }
 function directionLabel(direction){return direction>0?'RIGHT':'LEFT';}
 function chapter(cleared){return chapters[Math.floor(cleared/10)%chapters.length];}
 return {chapters,normalize,distance,create,proximity,grade,directionLabel,chapter};
});
