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
function digitMask(pic, quality={}, fraction=.48, aligned=false) {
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
  if(shine && hi>235){
    quality.reflection=true;
    // Above this level the background has too little headroom for reliable
    // local contrast recovery. Never infer digits through a clipped strip.
    if(hi>243){quality.clipped=true;return;}
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const t=y/h, l=tl*(1-t)+bl*t,r=tr*(1-t)+br*t;
    const v=shine ? Math.min(255,Math.round(Math.max(0,edgeLight[x]-gray[y*w+x])*(255-lo)/(255-edgeLight[x]))) :
      Math.round(Math.abs(gray[y*w+x]-(l+(r-l)*x/w)));
    hist[v]++; gray[y*w+x]=v;
  }
  let peak=255, count=0;
  while(peak>0 && count<w*h*.018) count+=hist[peak--];
  if(peak<24)return;
  const limit=Math.max(18,peak*fraction);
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
  if(aligned)return {mask,w,h};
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
// A narrow printed 1 with a rising flag can look like a 7 to the full-glyph
// classifier. Only recheck a continuous vertical stem below a sloping flag.
// A flat top (including a seven-segment 7) or a diagonal leg must not qualify.
function printedOneStem(mask,w,{x,y,width,height}) {
  if(height<30 || width<height*.24 || width>height*.52)return null;
  const cut=Math.ceil(height*.35),end=Math.floor(height*.96);
  let left=width,right=-1,flag=false;
  for(let row=0;row<end;row++){
    const offset=(y+row)*w+x;
    let a=0,b=width-1;
    while(a<width&&!mask[offset+a])a++;
    if(a===width)return null;
    if(row<cut){
      // Use pixel centers so rounding a short, tilted tip does not add a full row.
      const depth=(row+.5)/height, edge=(a+.5)/width;
      if(depth<.04 && edge<.4)return null;
      if(depth>=.06 && depth<.27 && edge<.15)flag=true;
      continue;
    }
    while(!mask[offset+b])b--;
    if(a<width*.43 || b+1<width*.84 || b-a+1<width*.14)return null;
    // Rounding during deskew can leave small gaps inside an otherwise solid stroke.
    let ink=0;
    for(let i=a;i<=b;i++)ink+=mask[offset+i];
    if(ink<(b-a+1)*.8)return null;
    left=Math.min(left,a);right=Math.max(right,b);
  }
  if(!flag || right-left+1>width*.55)return null;
  return {x:x+left,y:y+cut,width:right-left+1,height:end-cut};
}
function readNumericLine(pic, quality={}) {
  const line=decodeNumericMask(digitMask(pic,quality));
  if(!quality.reflection || !line)return line;
  // Only offer a value when both a lighter and a darker mask agree.
  return !line.includes(' ') && [.40,.56].every(t=>decodeNumericMask(digitMask(pic,{},t))===line)?line:'';
}
function decodeNumericMask(image, minimum=.91) {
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
      if(score<minimum || char==='?' || width>height*1.3 ||
        (/[0-9]/.test(char) && (bh<height*.62 || y+bh<base-height*.4)))return '';
      const stem=char==='7' && printedOneStem(mask,w,b);
      if(stem){
        const check=readGlyph(mask,w,stem);
        if(check.char!=='1' || check.score<minimum)return '';
        line+=check.char;
      }else line+=char;
    }
    last=b;
  }
  return /^[+<>-]?\d+(?:\.\d+)?(?: [+<>-]?\d+(?:\.\d+)?)*$/.test(line)?line:'';
}

// Estimate paper brightness in small tiles from the lighter pixels, then
// interpolate between tile centres. Ignore transparent padding after deskew.
function paperMask(ctx,w,h) {
  const pixels=ctx.getImageData(0,0,w,h).data;
  const gray=new Uint8Array(w*h), dark=new Uint8Array(w*h);
  const nx=Math.max(1,Math.round(w/56)),ny=Math.max(1,Math.round(h/56));
  const paper=new Uint8Array(nx*ny),hist=new Uint32Array(256);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    hist.fill(0);
    let n=0;
    for(let y=Math.floor(j*h/ny);y<Math.floor((j+1)*h/ny);y++)
      for(let x=Math.floor(i*w/nx);x<Math.floor((i+1)*w/nx);x++){
        const k=y*w+x, p=k*4;
        if(pixels[p+3]<250)continue;
        gray[k]=(pixels[p]+pixels[p+1]+pixels[p+2])/3;
        hist[gray[k]]++;n++;
      }
    let level=255, remaining=n*.2;
    while(level && remaining>hist[level])remaining-=hist[level--];
    paper[j*nx+i]=n?level:0;
  }
  for(let y=0;y<h;y++){
    const v=Math.max(0,(y+.5)*ny/h-.5),j=Math.floor(v),dy=v-j;
    const top=j*nx,bottom=Math.min(j+1,ny-1)*nx;
    for(let x=0;x<w;x++){
      const k=y*w+x;
      if(pixels[k*4+3]<250)continue;
      const u=Math.max(0,(x+.5)*nx/w-.5),i=Math.floor(u),dx=u-i,r=Math.min(i+1,nx-1);
      const a=paper[top+i]*(1-dx)+paper[top+r]*dx;
      const b=paper[bottom+i]*(1-dx)+paper[bottom+r]*dx;
      const light=a*(1-dy)+b*dy;
      dark[k]=light-gray[k]>Math.max(18,light*.2);
    }
  }
  return dark;
}

// Find the two long rules of a cropped row. Deskew before looking for
// dividers, so a missing reading never shortens the list of cells.
function readRuledRow(pic, count) {
  const scale=Math.min(1,1800/pic.width,360/pic.height);
  const w=Math.round(pic.width*scale),h=Math.round(pic.height*scale);
  if(w<50 || h<24 || w<h)return null;
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
  ctx.drawImage(pic,0,0,w,h);
  const dark=paperMask(ctx,w,h);
  let best=0,slope=0;
  const bins=new Uint16Array(h);
  const step=Math.max(1,Math.floor(w/450));
  // Test slopes up to about six degrees, at one-pixel end-to-end steps.
  const range=Math.min(Math.floor(w*.11),h-1);
  for(let offset=-range;offset<=range;offset++){
    bins.fill(0);
    for(let x=0;x<w;x+=step){
      const dy=Math.round((x/w-.5)*offset);
      for(let y=Math.max(0,dy);y<Math.min(h,h+dy);y++)
        if(dark[y*w+x])bins[y-dy]++;
    }
    const peak=Math.max(...bins)*step;
    if(peak>best){best=peak;slope=offset/w;}
  }
  if(best<w*.5)return null;
  const error={error:'表格线不完整。请框选一整行并保留四边，或对照原图逐格填。'};
  // Keep the rotated corners, even for tightly cropped phone photos.
  const width=canvas.width=w+2*Math.ceil(h*Math.abs(slope)/2);
  const height=canvas.height=h+2*Math.ceil(w*Math.abs(slope)/2);
  ctx.translate(width/2,height/2);ctx.rotate(-Math.atan(slope));
  ctx.drawImage(pic,-w/2,-h/2,w,h);
  const mask=paperMask(ctx,width,height);
  function rules(length, span, index, vertical=false){
    const lines=[];
    for(let i=0;i<length;i++){
      let n=0;
      for(let j=0;j<span;j++)n+=mask[index(i,j)];
      if(n<(vertical?span*.74:w*.5))continue;
      if(vertical && ![1,span-2].every(j=>[-1,0,1].some(d=>mask[index(i,j+d)])))continue;
      const last=lines.at(-1);
      if(last && i-last.end<=2)last.end=i;
      else lines.push({start:i,end:i});
    }
    return lines;
  }
  const bands=rules(height,width,(y,x)=>y*width+x);
  if(bands.length!==2)return error;
  const top=bands[0].end+1,bottom=bands[1].start;
  if(bottom-top<18 || bottom-top<h*.3)return error;
  const lines=rules(width,bottom-top,(x,y)=>(top+y)*width+x,true);
  if(lines.length<2)return error;
  // Validate the actual frame, not its distance from the photo edges.
  // Reject a missing outside divider or a crop spanning several rows.
  const left=lines[0].start,right=lines.at(-1).end;
  for(const band of bands){
    let across=0,overhang=0;
    for(let x=0;x<width;x++){
      let y=band.start;
      while(y<=band.end && !mask[y*width+x])y++;
      if(y>band.end)continue;
      if(x>=left && x<=right)across++;
      else if(x<left-3 || x>right+3)overhang++;
    }
    if(across<(right-left)*.9 || overhang>(right-left)*.04)return error;
  }
  if(lines.length!==count+1)return {error:'检测到 '+(lines.length-1)+' 格，与填写格数不符。请核对原表格数和选区。'};
  const cells=[];
  // A whole-line reading may corroborate a cell, never place it.
  const row=readNumericLine(pic).split(' ');
  const values=[];
  for(let i=0;i<count;i++){
    const x=lines[i].end+3,y=top+2;
    if(lines[i+1].start-x<20)return error;
    const cell=document.createElement('canvas'), c=cell.getContext('2d',{willReadFrequently:true});
    cells.push(cell);
    cell.width=lines[i+1].start-x-2;cell.height=bottom-y-2;
    c.drawImage(canvas,x,y,cell.width,cell.height,0,0,cell.width,cell.height);
    let ink=0;
    for(let j=2;j<cell.height-2;j++)for(let k=2;k<cell.width-2;k++)
      ink+=mask[(y+j)*width+x+k];
    if(!ink){values.push('/');continue;}
    const v=decodeNumericMask(digitMask(cell,{},.48,true),.995);
    const matches=v && !v.includes(' ') &&
      v===decodeNumericMask(digitMask(cell,{},.38,true),.99) &&
      v===decodeNumericMask(digitMask(cell,{},.59,true),.99);
    if(matches)values.push(v);
    else if(row.length===count && row[i]===readNumericLine(cell))values.push(row[i]);
    else values.push('?');
  }
  return {values,cells};
}
