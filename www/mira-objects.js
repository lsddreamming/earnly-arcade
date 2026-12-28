// Run only during an explicit scan, off the animation thread. Load model
// assets before asking for pixels. Never post frames back or store them.
'use strict';
let model;
self.onmessage=async ({data})=>{
  try {
    if(data==='load'){
      importScripts('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
        'https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
      await tf.setBackend('cpu');
      await tf.ready();
      model=await cocoSsd.load({base:'lite_mobilenet_v2'});
      self.postMessage('ready');
      return;
    }
    const input=tf.tensor3d(data,[300,300,3],'int32');
    try{
      const results=await model.detect(input,10,.55);
      self.postMessage(results.map(item=>({name:item.class,score:item.score})));
    }finally{input.dispose();}
  }catch{self.postMessage('failed');}
};
