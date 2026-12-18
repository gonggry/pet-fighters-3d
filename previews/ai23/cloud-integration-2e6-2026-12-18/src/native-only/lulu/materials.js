export function finishMaterial(mat,name) {
  const fur=/Toffee undercoat|Sable tips|Toasted ear/.test(name),jacket=/Mulberry wool/.test(name);
  const cloth=jacket||/Rib knit|Cream twill|Sleeve\./.test(name),leather=/leather/.test(name);
  const eye=/Integrated eye surface/.test(name);
  if(!fur&&!cloth&&!leather&&!eye)return;
  const id=eye?'eye':fur?'fur':jacket?'jacket':leather?'leather':'knit';
  mat.customProgramCacheKey=()=>('LuLuPreview_'+id);
  mat.onBeforeCompile=shader=>{
    if(!eye){
      shader.vertexShader='varying vec3 bindCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bindCoord=position;');
      shader.fragmentShader=[
        'varying vec3 bindCoord;',
        'float hashF(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}',
        'float fibre(vec3 p){vec3 i=floor(p),v=fract(p);v=v*v*(3.-2.*v);',
        'float a=mix(mix(hashF(i),hashF(i+vec3(1,0,0)),v.x),mix(hashF(i+vec3(0,1,0)),hashF(i+vec3(1,1,0)),v.x),v.y);',
        'i.z+=1.;float b=mix(mix(hashF(i),hashF(i+vec3(1,0,0)),v.x),mix(hashF(i+vec3(0,1,0)),hashF(i+vec3(1,1,0)),v.x),v.y);',
        'return mix(a,b,v.z)-.5;}'
      ].join('\n')+'\n'+shader.fragmentShader;
      const shade=fur?[
        'vec3 plush=vec3(bindCoord.x*157.+bindCoord.y*37.,bindCoord.y*51.,bindCoord.z*157.-bindCoord.y*31.);',
        'float faded=1.-smoothstep(.45,1.65,length(fwidth(plush)));',
        'float tuft=fibre(plush)*faded+.4*fibre(plush*.42);',
        'diffuseColor.rgb*=vec3(.94,.965,1.045)*(1.+.27*tuft);'
      ].join('\n'):cloth?[
        'vec2 weave=vec2(bindCoord.x+bindCoord.z,bindCoord.y)*510.;',
        'float faded=1.-smoothstep(1.,3.3,length(fwidth(weave)));',
        'float yarn=sin(weave.x+.43*sin(weave.y))*sin(weave.y);',
        'diffuseColor.rgb*='+(jacket?'vec3(1.19,1.50,1.63)':'vec3(1.)')+'*(1.+.074*yarn*faded+.10*fibre(bindCoord*82.));'
      ].join('\n'):'diffuseColor.rgb*=1.+.062*fibre(bindCoord*104.);';
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+shade);
    }
    const finish=eye?[
      'vec3 softbox=normalize(normalize(vViewPosition)+normalize(vec3(-.56,.74,.72)));',
      'float shine=pow(max(0.,dot(softbox,normal)),136.);',
      'outgoingLight+=vec3(.96,.97,1.)*1.9*shine;'
    ].join('\n'):fur?[
      'float fuzz=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.65);',
      'outgoingLight+=vec3(.104,.070,.043)*fuzz;'
    ].join('\n'):jacket?'outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(.94,1.02,1.18),.19);':'';
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>');
  };
  mat.needsUpdate=true;
}

