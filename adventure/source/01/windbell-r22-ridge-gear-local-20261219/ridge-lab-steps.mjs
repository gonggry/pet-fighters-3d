// Isolated lab input/owner bridge. No RAF, DOM, assets, or storage writes.
export function createRidgeLabSteps(run,stepOwned=mask=>({result:run.step(mask),settlement:null})){
  if(typeof run?.step!=="function"||typeof run?.getRidgeView!=="function"||
     typeof run?.snapshot!=="function"||typeof run?.restart!=="function"||
     typeof stepOwned!=="function")throw new TypeError("Expected one Ridge run and step adapter");
  function fixed({movement=0,attack=false}={}){
    const before=run.snapshot().segment;
    const legal=Number.isInteger(movement)&&0<=movement&&movement<=511?movement&39:0;
    const {result,settlement=null}=stepOwned(legal|(before==="arena"&&attack===true?16:0));
    const {frame}=result;
    const entered=before==="ridge"&&frame.segment==="arena";
    if(entered&&(frame.tick!==0||result.cleared||result.cues!==null||run.getRidgeView()!==null))
      throw new Error("bad Ridge handoff");
    const stopped=result.cleared||frame.phase==="failed";
    return Object.freeze({result,settlement,entered,stopped,ridgeView:run.getRidgeView()});
  }
  return Object.freeze({fixed,restart:(nextBrace)=>run.restart(nextBrace),snapshot:()=>run.snapshot(),
    ridgeView:()=>run.getRidgeView(),acceptRidgeCue:token=>run.acceptRidgeCue(token)});
}
