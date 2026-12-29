import {test} from "node:test";
import assert from "node:assert/strict";
import {observeKeyboardViewport,type KeyboardObservation} from "../useStandaloneComposerKeyboard";
const initial={width:390,height:844,scale:1};
const observation:KeyboardObservation={baseline:initial,opened:false,dismissed:false};
test("same-width keyboard shrink then restoration dismisses editing, not ordinary minor resize",()=>{
 const small=observeKeyboardViewport(observation,{...initial,height:798},true);assert.equal(small.opened,false);assert.equal(small.dismissed,false);
 const open=observeKeyboardViewport(small,{...initial,height:420},true);assert.equal(open.opened,true);assert.equal(open.dismissed,false);
 assert.equal(observeKeyboardViewport(open,{...initial,height:500},true).dismissed,false);
 assert.equal(observeKeyboardViewport(open,initial,true).dismissed,true);
});
test("orientation, pinch zoom and non-editing never manufacture a keyboard closure",()=>{
 for(const changed of [{width:844,height:390,scale:1},{width:245,height:510,scale:1.6}]){
  const state=observeKeyboardViewport({...observation,opened:true},changed,true);assert.equal(state.opened,false);assert.equal(state.dismissed,false);
 }
 assert.equal(observeKeyboardViewport({...observation,opened:true},initial,false).dismissed,false);
});

test("refocusing during OS keyboard recovery establishes the recovered baseline before the next keyboard cycle",()=>{
 const small={...initial,height:360};
 const refocused:KeyboardObservation={baseline:small,opened:false,dismissed:false};
 const recovered=observeKeyboardViewport(refocused,initial,true);assert.equal(recovered.dismissed,false);assert.equal(recovered.baseline.height,844);
 const nextOpen=observeKeyboardViewport(recovered,small,true);assert.equal(nextOpen.opened,true);
 assert.equal(observeKeyboardViewport(nextOpen,initial,true).dismissed,true);
});
