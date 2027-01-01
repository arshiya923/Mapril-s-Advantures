'use strict'
// Process one photo at a time, away from the list and gesture handlers.
self.onmessage=async({data:file})=>{
 let bitmap
 try{
  bitmap=await createImageBitmap(file)
  const scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height))
  const canvas=new OffscreenCanvas(Math.max(1,Math.round(bitmap.width*scale)),Math.max(1,Math.round(bitmap.height*scale)))
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
  bitmap.close()
  for(const quality of [.81,.69,.54]){
   const blob=await canvas.convertToBlob({type:'image/jpeg',quality})
   if(blob.type==='image/jpeg'&&blob.size<850000){self.postMessage(blob);return}
  }
  self.postMessage(null)
 }catch{self.postMessage(null)}
 finally{bitmap?.close()}
}
