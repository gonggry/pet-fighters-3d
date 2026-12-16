// Project nearby fighters into a row of non-overlapping portrait markers.
// Preserve the centroid when the group compresses. No fighter positions change.
export function markersFor(players, unit) {
  const live=players.flatMap((p,i)=>p.hp>0?[{x:p.x,y:p.y,i,alpha:0}]:[]);
  live.sort((a,b)=>a.x-b.x || a.i-b.i);
  const result=[];
  for(const a of live){
    for(const b of live){
      if(a===b)continue;
      const near=Math.min((1.58-Math.abs(a.x-b.x))/.68,(1.69-Math.abs(a.y-b.y))/.74);
      a.alpha=Math.max(a.alpha,Math.min(1,near));
    }
    result[a.i]=a;
  }
  const groups=[];
  for(const a of live){
    groups.push({sum:a.x,n:1});
    while(groups.length>1){
      const l=groups.at(-2),r=groups.at(-1);
      if(r.sum/r.n-l.sum/l.n >= (l.n+r.n)*unit*.56)break;
      l.sum+=r.sum;l.n+=r.n;groups.pop();
    }
  }
  let k=0;
  for(const {sum,n} of groups)for(let j=0;j<n;j++)
    live[k++].x=sum/n+(2*j-n+1)*unit*.56;
  return result;
}
