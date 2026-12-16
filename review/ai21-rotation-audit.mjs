// Run from project root: node review/ai21-rotation-audit.mjs
// Requires local Chrome. All outputs stay in .qa/audit/ (not in the game).
import {build} from "esbuild";
import {chromium} from "playwright-core";
import {writeFileSync, readFileSync, mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
const folder=".qa/audit/";
mkdirSync(folder,{recursive:true});
const variant=process.argv[2]||"live";
if(!/^[a-zA-Z0-9_]+$/.test(variant)) throw Error("bad variant");
const roster=resolve(variant==="live"?"src/roster21.js":folder+variant+".js");
const browser=await chromium.launch({channel:"chrome",headless:true,args:["--enable-unsafe-swiftshader","--disable-background-networking","--mute-audio"]});
async function assay(T,animal,loadCoats,a,b){
  await loadCoats([a,b]);
  const size=216, r=new T.WebGLRenderer({antialias:true,alpha:true}), scene=new T.Scene();
  r.setSize(size,size);
  const angle=new T.OrthographicCamera(-1,1,1,-1,.01,20);
  const sun=new T.DirectionalLight(0xffedd5,2.24), rim=new T.DirectionalLight(0xfff7d7,3.01);
  sun.position.set(-4,7,4);rim.position.set(2,4,-5);
  scene.add(sun,rim,new T.HemisphereLight(0xfff8ff,0xffdaeb,1.61));
  const headAngles=[-60,-40,0,24,34,44,54,64,75,90];
  const labels=["Guard","Jab 6","Kick 9","Hurt 8","Flank -90","Flank +90","Flank +50","Rear"];
  const bodyAngles=[-.31,-.31,-.31,-.31,-Math.PI/2,Math.PI/2,Math.PI*5/18,Math.PI];
  function sheet(labels){
    const canvas=document.createElement("canvas");
    canvas.width=size*labels.length;canvas.height=size*8+26;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    ctx.fillStyle="#cabfc9";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle="#221e30";ctx.fillRect(0,0,canvas.width,26);
    ctx.fillStyle="white";ctx.font="15px sans-serif";ctx.textAlign="center";
    for(let i=0;i<labels.length;i++)ctx.fillText(labels[i],(i+.5)*size,18);
    return ctx;
  }
  const faces=sheet(headAngles.map(x=>x+"°")),bodies=sheet(labels),masks=sheet(labels);
  function draw(ctx,j,id){
    r.render(scene,angle);
    ctx.drawImage(r.domElement,j*size,id*size+26);
  }
  function place(y,width){
    angle.position.set(0,y,8);
    angle.zoom=2/width;angle.updateProjectionMatrix();
  }
  // Ellipses strictly inside the reference side-view gloves; detect side
  // UV leakage onto the jacket and legs, NOT seams at the cuffs or on arms.
  const probes=[
    [503,264,34,29],[515,651,26,28],[496,1016,41,34],[530,1397,29,29],
    [515,240,35,34],[519,607,36,35],[520,982,34,36],[532,1381,34,34]
  ];
  const baseline=new T.MeshBasicMaterial({color:0x000000,side:T.DoubleSide});
  const data=[];
  for(let id=0;id<8;id++){
    const actor=animal(id),root=actor.root;
    if(root.userData.rig!=="blender21")throw Error("Missing rebuilt character "+id);
    scene.add(root);
    const rest=()=>actor.pose({id,x:0,y:0,dir:1,act:"idle",showAngle:0},.42,true);
    rest();
    const h=actor.head.getWorldPosition(new T.Vector3()).y;
    place(h,1.51);
    for(const [j,degrees] of headAngles.entries()){
      root.rotation.y=degrees*Math.PI/180;
      draw(faces,j,id);
    }
    const targets=[];
    root.traverse(m=>{if(m.isMesh)targets.push([m,m.material,m.visible]);});
    const source=root.getObjectByName("jacket").material;
    const test=source.clone();
    test.customProgramCacheKey=()=>"assay-probe";
    test.onBeforeCompile=shader=>{
      source.onBeforeCompile(shader);
      shader.uniforms.testBox={value:new T.Vector4(...probes[id])};
      shader.fragmentShader="uniform vec4 testBox;\n"+shader.fragmentShader.replace("#include <dithering_fragment>",`
        vec2 ref=vec2(seam.x,1.-seam.y)*vec2(1024.,1536.);
        vec2 d=(ref-testBox.xy)/testBox.zw;
        // Red marks only pixels weighted >= 50% toward the glove.
        gl_FragColor=vec4((dot(d,d)<1. && seam.z>=.5)?1.:0.,.21,.25,1.);
      `);
    };
    const row=[];
    for(let j=0;j<labels.length;j++){
      const act=["guard","hit","hit","hurt"][j],t=[10,6,9,8][j];
      rest();
      if(j<4)actor.pose({id,x:0,y:0,dir:1,act,chain:j===2?3:1,len:60,left:60-t},.5,false,1/60,t,false,0,true);
      root.rotation.y=bodyAngles[j];
      for(const [m,mat,visible] of targets){
        m.material=mat;
        m.visible=visible&&(j<4||/^(jacket|leg\d|sneaker)$/.test(m.name));
      }
      place(j<4?1.29:1.07,j<4?3.25:2.15);
      draw(bodies,j,id);
      for(const [m] of targets)m.material=/^(jacket|leg\d)$/.test(m.name)?test:baseline;
      draw(masks,j,id);
      let leaked=0,body=0;
      const px=masks.getImageData(j*size,id*size+26,size,size).data;
      for(let i=0;i<px.length;i+=4){
        if(px[i+1]<40||px[i+1]>60||px[i+2]<52||px[i+2]>72)continue;
        body++;if(px[i]>180)leaked++;
      }
      if(!body)throw Error("Empty mask "+id+"/"+j);
      row.push({leaked,body});
    }
    data.push(row);scene.remove(root);test.dispose();
  }
  return {labels,headAngles,data,faces:faces.canvas.toDataURL(),bodies:bodies.canvas.toDataURL(),masks:masks.canvas.toDataURL()};
}
try{
  const errors=[];
  const page=await browser.newPage();
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(e.type()==="error"||e.text().includes("Shader Error"))errors.push(e.text())});
  const sha256=createHash("sha256").update(readFileSync(roster)).digest("hex");
  const bundle=await build({loader:{".webp":"dataurl"},plugins:[{name:"audit",setup(build){
    build.onResolve({filter:/\/roster21\.js$/},()=>({path:roster}));
  }}],stdin:{resolveDir:process.cwd(),contents:`
    import * as T from "three";
    import {animal} from "./src/pets.js";
    import {loadCoats} from "./src/atelier.js";
    import a from "./src/art/roster-a.webp";
    import b from "./src/art/roster-b.webp";
    window.audit=()=>(${assay.toString()})(T,animal,loadCoats,a,b);
  `},bundle:true,write:false});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const results=await page.evaluate(()=>window.audit());
  if(errors.length)throw Error(errors.join("\n"));
  for(const key of ["faces","bodies","masks"]){
    writeFileSync(folder+variant+"-"+key+".png",Buffer.from(results[key].split(",")[1],"base64"));
    delete results[key];
  }
  writeFileSync(folder+variant+".json",JSON.stringify({sha256,...results},null,2));
  console.log(sha256);
  console.table(results.data.map(row=>Object.fromEntries(row.map(({leaked},i)=>[results.labels[i],leaked]))));
} finally {await browser.close();}
