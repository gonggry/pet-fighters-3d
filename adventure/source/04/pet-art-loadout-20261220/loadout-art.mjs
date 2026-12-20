// Original opt-in visuals for the AI21 single-player adventure. No imports, network,
// clocks, render callbacks, positional guesses, gameplay mutations or texture swaps.
const ids = Object.freeze({
  0: ['lulu-bell-gauntlets','lulu-bell-bracers'],
  3: ['feifei-swallow-blades','feifei-feather-vest'],
  4: ['niangao-chestnut-mallet','niangao-layered-armor'],
});
const live = new WeakMap(), TAU=Math.PI*2;
const isId=n=>Number.isInteger(n)&&Object.hasOwn(ids,n);
export function getLoadoutIconPath(id,slot) {
  return isId(id)&&(slot==='weapon'||slot==='armor') ? 'icons/role-'+id+'-'+slot+'.svg' : null;
}
const rgb = new Map();
function linear(hex) {
  if(!rgb.has(hex))rgb.set(hex,[hex>>16&255,hex>>8&255,hex&255].map(v=>{
    const c=v/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
  }));
  return rgb.get(hex);
}
// The original actor factory shares an immutable index per role/part, while
// obtaining an independent local-position copy per instance. Cache only small
// authored accessory arrays; each instance still owns its GPU attributes/handles.
const partCache=new WeakMap();
function cached(geometry,key,make){
  const topology=geometry.index;if(!topology)throw new Error('indexed source geometry required');
  let entries=partCache.get(topology);if(!entries){entries=new Map();partCache.set(topology,entries);}
  if(entries.has(key))return entries.get(key);
  const {pos,tint}=make(),shape={pos:Float32Array.from(pos),tint:Float32Array.from(tint)};
  entries.set(key,shape);return shape;
}
function sampler(geometry) {
  // Local-space cloth envelopes: bin triangle indices by height once per role
  // instead of rescanning all triangles for every authoring strip.
  const p=geometry.getAttribute('position'),idx=geometry.index?.array,arr=p?.array;
  if(!idx||!arr||p.itemSize!==3||p.normalized||p.isInterleavedBufferAttribute)throw new Error('expected canonical indexed position data');
  let ymin=Infinity,ymax=-Infinity;
  for(let i=1;i<arr.length;i+=3){const y=arr[i];if(y<ymin)ymin=y;if(y>ymax)ymax=y;}
  const range=ymax-ymin;if(!(range>0))throw new Error('empty source extent');
  const count=28,bucket=y=>Math.min(count-1,Math.max(0,Math.floor((y-ymin)/range*count))),
    bins=Array.from({length:count},()=>[]);
  for(let i=0;i<idx.length;i+=3){
    const a=arr[3*idx[i]+1],b=arr[3*idx[i+1]+1],c=arr[3*idx[i+2]+1];
    const end=bucket(Math.max(a,b,c));
    for(let j=bucket(Math.min(a,b,c));j<=end;j++)bins[j].push(i);
  }
  const cuts=new Map();
  function cut(t) {
    if(cuts.has(t))return cuts.get(t);
    const y=ymin+range*t,lines=[],hits=new Float64Array(4);
    let loX=Infinity,hiX=-Infinity,loZ=Infinity,hiZ=-Infinity;
    for(const i of bins[bucket(y)]){
      let hit=0,a=3*idx[i+2],ay=arr[a+1];
      for(let j=0;j<3;j++){
        const b=3*idx[i+j],by=arr[b+1];
        if((ay<=y)!==(by<=y)){
          const v=(y-ay)/(by-ay);
          hits[hit++]=arr[a]+(arr[b]-arr[a])*v;
          hits[hit++]=arr[a+2]+(arr[b+2]-arr[a+2])*v;
        }
        a=b;ay=by;
      }
      if(hit!==4)continue;
      const x1=hits[0],z1=hits[1],x2=hits[2],z2=hits[3];
      loX=Math.min(loX,x1,x2);hiX=Math.max(hiX,x1,x2);
      loZ=Math.min(loZ,z1,z2);hiZ=Math.max(hiZ,z1,z2);
      lines.push(x1,z1,x2-x1,z2-z1);
    }
    const r={x:(loX+hiX)/2,z:(loZ+hiZ)/2,y,lines};cuts.set(t,r);return r;
  }
  function at(t,angle,pad) {
    const s=cut(t),x=Math.sin(angle),z=Math.cos(angle),line=s.lines;let best=-Infinity;
    for(let i=0;i<line.length;i+=4){
      const vx=line[i+2],vz=line[i+3],det=x*vz-z*vx;if(Math.abs(det)<1e-9)continue;
      const ax=line[i]-s.x,az=line[i+1]-s.z,u=(ax*z-az*x)/det,dist=(ax*vz-az*vx)/det;
      if(u>=-1e-7&&u<=1.0000001&&dist>best)best=dist;
    }
    if(!(best>=0))throw new Error('no closed gear surface at authored band');
    return [s.x+(best+pad)*x,s.y,s.z+(best+pad)*z];
  }
  return {at,cut,ymin,ymax};
}
function meshData() {
  const pos=[], tint=[];
  const tri=(a,b,c,col)=>{
    pos.push(...a,...b,...c);const k=linear(col);tint.push(...k,...k,...k);
  };
  const quad=(a,b,c,d,col)=>{tri(a,b,c,col);tri(a,c,d,col)};
  return {pos,tint,tri,quad};
}
// Faceted contour bands follow original geometry at both edges. Continuous contact
// layer, bevels and separated armor pieces; nothing is painted onto the cat's face.
function band(out,skin,start,end,t0,t1,pad,c0,c1,segments=12) {
  const inset=Math.min(.016,(t1-t0)/4);
  const rows=[[t0,.005],[t0+inset,pad],[t1-inset,pad],[t1,.005]]
    .map(([h,r])=>Array.from({length:segments+1},(_,i)=>skin.at(h,start+(end-start)*i/segments,r)));
  for(let j=1;j<rows.length;j++)for(let i=1;i<=segments;i++)
    out.quad(rows[j-1][i-1],rows[j-1][i],rows[j][i],rows[j][i-1],j===2?c0:c1);
  if(Math.abs(Math.abs(end-start)-TAU)>.0001)for(const n of [0,segments])
    out.quad(rows[0][n],rows[1][n],rows[2][n],rows[3][n],c1);
}
// Sculpt small accessories from low-sided 3D cross-sections. Position, wrapping
// facets and coloured end cheeks remain continuous when the original rig turns.
function loft(out,rows,axis,colors,n=8) {
  const rings=rows.map(([cx,cy,cz,ra,rb])=>Array.from({length:n},(_,i)=>{
    const a=(i+.5)*TAU/n,v=Math.cos(a)*ra,w=Math.sin(a)*rb;
    return axis==='x'?[cx,cy+v,cz+w]:[cx+v,cy,cz+w];
  }));
  for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
    const k=(i+1)%n;out.quad(rings[j-1][i],rings[j-1][k],rings[j][k],rings[j][i],colors[(j-1)%colors.length]);
  }
  for(const [i,reverse] of [[0,true],[rings.length-1,false]]){
    const ring=rings[i],center=rows[i].slice(0,3);
    for(let j=0;j<n;j++)out.tri(center,ring[reverse?(j+1)%n:j],ring[reverse?j:(j+1)%n],colors[i%colors.length]);
  }
}
const ink=0x393041,honey=0xf4bc57,cream=0xffe8a9,teal=0x138e92,jade=0x7cf1cf,
  plum=0xb13951, darkWood=0x653c38, wood=0xb67446, maple=0xe4ab63;
function handArt(id,side,g) {
  const o=meshData(),s=sampler(g);
  if(id===0) {
    // Shoulder-facing cuff, lower glove trim. The stock padded glove stays visible:
    // never add a second boxing-glove volume over the first.
    band(o,s,0,TAU,.59,.73,.025,ink,honey,14);
    band(o,s,0,TAU,.68,.705,.032,honey,cream,14);
    for(const a of [-1.6,.05,1.7])band(o,s,a,a+.62,.29,.39,.025,honey,cream,4);
  }else if(id===3){
    // Gripped where the existing mitten ends; two short swallow-tail blades.
    // Recessed inner notch and broad teal bevel distinguish them at match scale.
    const k=s.cut(.19),x=k.x+side*.026,z=k.z+.026,y=s.ymin+.065;
    const row=(move,down,a,b)=>[x+side*move,y-down,z,a,b];
    loft(o,[row(0,0,.042,.040),row(0,.075,.046,.041),row(.005,.091,.099,.058),row(.008,.114,.074,.047)],'y',[ink,honey,cream],8);
    loft(o,[row(.015,.103,.041,.031),row(.028,.157,.095,.037),row(.060,.218,.062,.028),
      row(.102,.325,.042,.023),row(.141,.408,.009,.010)],'y',[teal,0x39b8a7,jade,0xcaefd9],4);
  }else if(id===4&&side===-1){
    const k=s.cut(.21),x=k.x,z=k.z+.055,y=s.ymin+.09;
    // Short chestnut mallet: a wooden two-ended stamp, bound with dark hoops.
    loft(o,[[x,y,z,.049,.045],[x-.03,y-.15,z,.045,.047],[x-.046,y-.31,z,.056,.055]],
      'y',[darkWood,wood],8);
    const h=y-.295,m=x-.044;
    loft(o,[[-.276,.103,.093],[-.246,.131,.126],[-.207,.143,.139],[-.177,.141,.139],
      [.177,.141,.139],[.207,.143,.139],[.246,.131,.126],[.276,.103,.093]].map(([d,a,b])=>[m+d,h,z,a,b]),'x',
      [maple,wood,ink,wood,ink,wood,maple],8);
    // A fixed forward, low carry on the near hand, identical in both facings:
    // keep the same grip on a turn instead of switching hands. Test at game size.
    const cant=-28*Math.PI/180,sin=Math.sin(cant),cos=Math.cos(cant);
    for(let i=0;i<o.pos.length;i+=3){
      const dx=o.pos[i]-x,dy=o.pos[i+1]-y;
      o.pos[i]=x+dx*cos-dy*sin;o.pos[i+1]=y+dx*sin+dy*cos;
    }
  }
  return o;
}
function bodyArt(id,g){
  const o=meshData(),s=sampler(g);
  if(id===3){
    // Thin scalloped teal/pink tabard; open at the sides for the original cloth.
    band(o,s,-1.13,1.13,.55,.685,.020,teal,jade,10);
    for(const [n,a] of [-.77,0,.77].entries())band(o,s,a-.27,a+.27,
      n===1?.452:.482,.566,.025,plum,honey,4);
  }else if(id===4){
    // Three broken rows of curved chestnut slats, joined by a dark underband.
    for(const [i,t] of [.31,.44,.57].entries()){
      band(o,s,0,TAU,t,t+.098,.014,darkWood,ink,16);
      for(let n=0;n<8;n++){
        const a=(n+(i%2)*.5)*TAU/8;
        band(o,s,a+.039,a+TAU/8-.039,t+.013,t+.093,.041,n%3===0?maple:wood,darkWood,3);
      }
    }
  }
  return o;
}
function gearMatches(id,g) {
  return isId(id)&&g?.roleId===id&&g.weapon?.id===ids[id][0]&&g.armor?.id===ids[id][1];
}
function allowed(c){return c?.mode==='story'&&c.transport==='local'&&c.ranked===false&&c.seat===0;}
/** Pass returned starting gear, never raw inventory. Call returned dispose before
 * playerLayer.close or on exit. All source objects/indices/poses remain unedited. */
export function mountPetLoadoutArt(actor,id,gear,context) {
  if(!actor)return null;
  let old=live.get(actor);
  if(!allowed(context)||!gearMatches(id,gear)){old?.handle.dispose();return null;}
  if(old?.id===id)return old.handle;
  old?.handle.dispose();
  if(actor.root?.userData?.rig!=='blender21')return null;
  const body=actor.root.getObjectByName?.('jacket');
  const limbs=actor.limbs;
  if(!body?.isMesh||!Array.isArray(limbs)||limbs.length!==2)return null;
  const originals=[...limbs].sort((a,b)=>a.side-b.side).map((l,i)=>{
    const glove=l.hand?.getObjectByName?.('boxing-glove');
    return l.side===(i?1:-1)&&glove?.isMesh&&glove.userData?.side===l.side ? [l.side,glove]:null;
  });
  if(originals.some(l=>!l))return null;
  let data;
  try{
    data=originals.map(([side,glove])=>[glove,cached(glove.geometry,id+':hand:'+side,()=>handArt(id,side,glove.geometry)),'hand-'+side]);
    if(id!==0)data.push([body,cached(body.geometry,id+':body',()=>bodyArt(id,body.geometry)),'body']);
  }catch{return null;} // Art is optional. An unexpected source mesh cannot interrupt a run.
  const built=[];let triangles=0,closed=false;
  const material=new body.material.constructor({vertexColors:true,roughness:.78,metalness:.12,side:2});
  const close=()=>{if(closed)return;closed=true;
    for(const [anchor,mesh] of built){anchor.remove(mesh);mesh.geometry.dispose();}
    material.dispose();
    if(live.get(actor)?.handle===handle)live.delete(actor);
  };
  const handle=Object.freeze({get triangles(){return triangles},get drawCalls(){return built.length},dispose:close});
  try {
    for(const [anchor,shape,part] of data){
      if(!shape.pos.length)continue;
      const g=new body.geometry.constructor(), Attr=body.geometry.getAttribute('position').constructor;
      try {
        g.setAttribute('position',new Attr(shape.pos,3));
        g.setAttribute('color',new Attr(shape.tint,3));
        g.computeVertexNormals();
        const mesh=new body.constructor(g,material);mesh.name='adventure-loadout-'+id+'-'+part;
        mesh.castShadow=false;mesh.receiveShadow=false;built.push([anchor,mesh]);
      }catch(e){g.dispose();throw e;}
      triangles+=shape.pos.length/9;
    }
    for(const [anchor,mesh] of built)anchor.add(mesh);
    live.set(actor,{id,handle});return handle;
  }catch(e){close();throw e;}
}
