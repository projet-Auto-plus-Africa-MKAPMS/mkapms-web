import test from "node:test";
import assert from "node:assert/strict";
import { addDictationHistory,clearDictationHistory,readDictationHistory,DICTATION_HISTORY_KEY } from "../voicePreferences.js";

test("dictation history never exposes legacy or other owners on a shared device",()=>{
  const keys=["window","localStorage"],originals=new Map(keys.map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  const data=new Map<string,string>();
  const storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>data.set(key,value),removeItem:(key:string)=>data.delete(key)};
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:storage});
  Object.defineProperty(globalThis,"window",{configurable:true,value:{localStorage:storage,dispatchEvent:()=>true}});
  try{
    data.set(DICTATION_HISTORY_KEY,JSON.stringify([{id:"old",text:"legacy private",createdAt:new Date().toISOString(),source:"dictation"}]));
    assert.deepEqual(readDictationHistory(111),[]);
    assert.deepEqual(readDictationHistory(null),[]);
    addDictationHistory("owner A","dictation",111);
    addDictationHistory("owner B","conversation",222);
    addDictationHistory("guest should not persist","conversation",null);
    assert.deepEqual(readDictationHistory(111).map(row=>row.text),["owner A"]);
    assert.deepEqual(readDictationHistory(222).map(row=>row.text),["owner B"]);
    assert.deepEqual(readDictationHistory(null),[]);
    clearDictationHistory(111);
    assert.deepEqual(readDictationHistory(111),[]);
    assert.deepEqual(readDictationHistory(222).map(row=>row.text),["owner B"]);
    assert.ok(data.has(DICTATION_HISTORY_KEY),"Legacy unidentified data not reassigned or silently deleted");
  }finally{for(const key of keys){const d=originals.get(key);if(d)Object.defineProperty(globalThis,key,d);else delete (globalThis as Record<string,unknown>)[key];}}
});
