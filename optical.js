'use strict';
// Numeric crops only. Reject incomplete segmentations instead of dropping uncertain glyphs.
let digitLayers;
function readGlyph(mask, w, {x,y,width,height}) {
  digitLayers ||= digitWeights.map(([units,scale,text]) => {
    const view=new DataView(bytes(text).buffer);
    const weights=Float32Array.from({length:view.byteLength/2},(_,i)=>view.getInt16(i*2,true)*scale);
    return {units,weights};
  });
  let a=new Float32Array(257);
  const cols=Math.min(16,Math.max(3,Math.round(20*width/height))), left=Math.floor((16-cols)/2);
  for(let j=0;j<16;j++) for(let i=0;i<cols;i++){
    let sum=0;
    for(let v=0;v<4;v++) for(let u=0;u<4;u++){
      const cy=y+Math.floor((j+(v+.5)/4)*height/16), cx=x+Math.floor((i+(u+.5)/4)*width/cols);
      sum+=mask[cy*w+cx];
    }
    a[16*j+i+left]=sum/16;
  }
  a[256]=Math.min(1,120*width/height/255);
  for(const {units,weights} of digitLayers){
    const b=new Float32Array(units);
    let offset=0;
    for(let i=0;i<units;i++){
      let t=0;
      for(let j=0;j<a.length;j++) t+=a[j]*weights[offset++];
      t+=weights[offset++];
      b[i]=units===15?t:Math.max(0,t);
    }
    a=b;
  }
  const best=Math.max(...a);
  return {char:'0123456789-+<>?'[a.indexOf(best)],score:1/a.reduce((s,v)=>s+Math.exp(v-best),0)};
}
function digitMask(pic) {
  const canvas=document.createElement('canvas'), scale=Math.min(1400/pic.width,320/pic.height,2);
  const w=canvas.width=Math.round(pic.width*scale),h=canvas.height=Math.round(pic.height*scale);
  if(w<12||h<18) return;
  const c=canvas.getContext('2d');
  c.fillStyle='#fff'; c.fillRect(0,0,w,h); c.drawImage(pic,0,0,w,h);
  const pix=c.getImageData(0,0,w,h).data;
  const gray=new Uint8Array(w*h), mask=new Uint8Array(w*h), hist=new Uint32Array(256);
  for(let i=0;i<gray.length;i++) gray[i]=(pix[i*4]+pix[i*4+1]+pix[i*4+2])/3;
  // Estimate the background along both edges, including gradual changes of lighting.
  const median=a=>a.sort((a,b)=>a-b)[a.length>>1];
  const edge=(x,y)=>{
    const values=[];
    for(let j=0;j<h*.13;j++) for(let i=0;i<w*.12;i++)
      values.push(gray[(y?h-j-1:j)*w+(x?w-i-1:i)]);
    return median(values);
  };
  const tl=edge(0,0),tr=edge(1,0),bl=edge(0,1),br=edge(1,1);
  const edgeLight=[];
  for(let x=0;x<w;x++){
    const a=[];
    for(let j=0;j<h*.08;j++)a.push(gray[j*w+x],gray[(h-1-j)*w+x]);
    edgeLight.push(median(a));
  }
  const lo=Math.min(...edgeLight), hi=Math.max(...edgeLight);
  // Normalize a bright reflection along a light LCD. Reject saturated strips.
  const shine=lo>140 && hi-lo>25 && hi>205;
  if(shine && hi>235)return;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const t=y/h, l=tl*(1-t)+bl*t,r=tr*(1-t)+br*t;
    const v=shine ? Math.min(255,Math.round(Math.max(0,edgeLight[x]-gray[y*w+x])*(255-lo)/(255-edgeLight[x]))) :
      Math.round(Math.abs(gray[y*w+x]-(l+(r-l)*x/w)));
    hist[v]++; gray[y*w+x]=v;
  }
  let peak=255, count=0;
  while(peak>0 && count<w*h*.018) count+=hist[peak--];
  if(peak<24)return;
  const limit=Math.max(18,peak*.48);
  const rows=new Uint32Array(h),cols=new Uint32Array(w);
  for(let i=0;i<gray.length;i++)if(gray[i]>limit){mask[i]=1;rows[Math.floor(i/w)]++;cols[i%w]++;}
  // Long straight grid rules must not become digits.
  const ruled=rows.some(n=>n>w*.78);
  for(let i=0;i<mask.length;i++)
    if(rows[Math.floor(i/w)]>w*.78 || (cols[i%w]>h*.78 && ruled))mask[i]=0;
  const xs=[],ys=[];
  for(let i=w+1;i<mask.length-w-1;i++)if(mask[i] && mask[i-1]+mask[i+1]+mask[i-w]+mask[i+w]>=2){
    xs.push(i%w);ys.push(Math.floor(i/w));
  }
  if(xs.length<24 || xs.length>w*h*.48)return;
  // Search a small deskew range. Horizontal and vertical strokes give sharp projections.
  let best=-Infinity,slope=0;
  const bins=new Int32Array(w+h*2), binsY=new Int32Array(h+w*2);
  for(let d=-12;d<=12;d++){
    const k=Math.tan(Math.PI*d/180);
    bins.fill(0);binsY.fill(0);
    for(let j=0;j<xs.length;j++){
      bins[h+xs[j]+Math.round(k*ys[j])]++;
      binsY[w+ys[j]-Math.round(k*xs[j])]++;
    }
    let score=0;
    for(const n of bins)score+=n*n;
    for(const n of binsY)score+=n*n;
    score*=1-Math.abs(d)*.003;
    if(score>best){best=score;slope=k;}
  }
  const W=w+2*Math.ceil(h*.23), H=h+2*Math.ceil(w*.23), result=new Uint8Array(W*H);
  for(let j=0;j<xs.length;j++){
    const x=xs[j]+(W-w)/2+Math.round(slope*ys[j]),y=ys[j]+(H-h)/2-Math.round(slope*xs[j]);
    result[y*W+x]=1;
  }
  return {mask:result,w:W,h:H};
}
// An italic digit can share x coordinates with a detached decimal point.
// Separate compact marks at the baseline before projecting the digit columns.
function separateDots(mask,w,h) {
  let top=h,base=-1;
  const seen=new Uint8Array(mask.length);
  for(let i=0;i<mask.length;i++)if(mask[i]){
    const y=Math.floor(i/w);top=Math.min(y,top);base=Math.max(y,base);
  }
  const height=base-top+1;
  const dots=[], stack=new Int32Array(mask.length);
  const offsets=[-w-1,-w,-w+1,-1,1,w-1,w,w+1];
  for(let i=Math.max(0,base-Math.ceil(height*.24))*w;i<mask.length;i++){
    if(!mask[i]||seen[i])continue;
    stack[0]=i; seen[i]=1;
    let n=1,x0=w,x1=0,y0=h,y1=0;
    for(let j=0;j<n;j++){
      const p=stack[j],x=p%w,y=Math.floor(p/w);
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      for(const d of offsets)if(mask[p+d] && !seen[p+d]){
        stack[n++]=p+d; seen[p+d]=1;
      }
    }
    const width=x1-x0+1, size=y1-y0+1;
    if(n>=6 && n>=width*size*.42 && y1>=base-height*.17 &&
       width<=height*.25 && size<=height*.25 && width>=size*.47 && size>=width*.47){
      for(let j=0;j<n;j++)mask[stack[j]]=0;
      dots.push({x:x0,y:y0,width,height:size,point:true});
    }
  }
  return dots;
}
function readNumericLine(pic) {
  const image=digitMask(pic);
  if(!image)return '';
  const {w,h,mask}=image, boxes=[];
  const dots=separateDots(mask,w,h);
  let left=-1,top=h,bottom=-1,n=0;
  for(let x=0;x<=w;x++){
    let found=false;
    for(let y=0;y<h;y++)if(x<w && mask[y*w+x]){
      found=true;top=Math.min(top,y);bottom=Math.max(bottom,y);n++;
    }
    if(found && left<0)left=x;
    if(!found && left>=0){
      if(n>=5)boxes.push({x:left,y:top,width:x-left,height:bottom-top+1});
      left=-1;top=h;bottom=-1;n=0;
    }
  }
  if(!boxes.length||boxes.length>64)return '';
  const height=Math.max(...boxes.map(b=>b.height)), base=Math.max(...boxes.map(b=>b.y+b.height));
  for(const dot of dots){
    const middle=dot.x+dot.width/2;
    if(boxes.some(b=>middle>b.x+b.width*.2 && middle<b.x+b.width*.8))return '';
  }
  boxes.push(...dots);
  boxes.sort((a,b)=>(a.x+a.width/2)-(b.x+b.width/2));
  const gaps=boxes.slice(1).map((b,i)=>b.x-boxes[i].x-boxes[i].width).sort((a,b)=>a-b);
  const spacing=(gaps.length>=3 && gaps[gaps.length>>1]>height*.32)?1.02:.64;
  let line='',last=null;
  for(const b of boxes){
    const {width,height:bh,y}=b;
    const gap=last?b.x-last.x-last.width:0;
    if(gap>height*spacing)line+=' ';
    if(b.point || (bh<height*.36 && width<height*.34 && y+bh>base-height*.24)){
      line+='.';
    }else{
      const {char,score}=readGlyph(mask,w,b);
      if(score<.91 || char==='?' || width>height*1.3 ||
        (/[0-9]/.test(char) && (bh<height*.62 || y+bh<base-height*.4)))return '';
      line+=char;
    }
    last=b;
  }
  return /^[+<>-]?\d+(?:\.\d+)?(?: [+<>-]?\d+(?:\.\d+)?)*$/.test(line)?line:'';
}
