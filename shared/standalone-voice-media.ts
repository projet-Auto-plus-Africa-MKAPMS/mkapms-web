/** Inactive wire primitives. Exactly 20ms mono PCM signed little-endian at 24kHz.
 * Never use JSON or base64 for live PCM and never expose upstream provider messages.
 */
export const VOICE_PCM_RATE = 24_000;
export const VOICE_FRAME_SAMPLES = 480;
export const VOICE_FRAME_BYTES = VOICE_FRAME_SAMPLES * 2;
export const VOICE_FRAME_MS = 20;
export const VOICE_PACKET_BYTES = VOICE_FRAME_BYTES + 4;

export function pcmRms(frame: Uint8Array): number {
  if (!(frame instanceof Uint8Array) || frame.byteLength !== VOICE_FRAME_BYTES) throw new RangeError("PCM_FRAME");
  const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
  let squares = 0;
  for (let i = 0; i < frame.byteLength; i += 2) {
    const sample = view.getInt16(i, true) / 32768;
    squares += sample * sample;
  }
  return Math.sqrt(squares / VOICE_FRAME_SAMPLES);
}
/** Four-byte sequence prefix, no client identity/timestamp/permission claims. */
export function encodeVoicePacket(sequence: number, frame: Uint8Array): Uint8Array {
  if (!Number.isInteger(sequence) || sequence < 0 || sequence >= 0xffffffff ||
      !(frame instanceof Uint8Array) || frame.byteLength !== VOICE_FRAME_BYTES) throw new RangeError("VOICE_PACKET");
  const packet = new Uint8Array(VOICE_PACKET_BYTES);
  new DataView(packet.buffer).setUint32(0, sequence, false);
  packet.set(frame, 4);
  return packet;
}
export function decodeVoicePacket(packet: Uint8Array, expectedSequence: number): Uint8Array {
  if (!(packet instanceof Uint8Array) || packet.byteLength !== VOICE_PACKET_BYTES ||
      !Number.isInteger(expectedSequence) || expectedSequence < 0 || expectedSequence >= 0xffffffff ||
      new DataView(packet.buffer, packet.byteOffset, packet.byteLength).getUint32(0, false) !== expectedSequence) {
    throw new RangeError("VOICE_PACKET_SEQUENCE");
  }
  return new Uint8Array(packet.subarray(4)); // Buffer.slice aliases; always own a copy
}

/** Server→browser ordered media stream, separate from microphone packet format.
 * One bounded generation number identifies a response. FLUSH removes queued
 * audio for that generation and older generations; it is NOT provider stop or
 * billing evidence. Controls and audio share contiguous wire sequence.
 */
export const VOICE_OUTPUT_HEADER_BYTES=9;
export const VOICE_OUTPUT_MAX_GENERATION=200;
export const validVoiceGeneration=(id:unknown):id is number=>typeof id==="number"&&Number.isSafeInteger(id)&&id>=1&&id<=VOICE_OUTPUT_MAX_GENERATION;
export type VoiceOutputPacket=
  | Readonly<{kind:"audio";generation:number;pcm:Uint8Array}>
  | Readonly<{kind:"flush";generation:number}>;
export function encodeVoiceOutput(sequence:number,event:VoiceOutputPacket):Uint8Array{
  if(!Number.isInteger(sequence)||sequence<0||sequence>=0xffffffff||!validVoiceGeneration(event?.generation)||
     (event?.kind!=="audio"&&event?.kind!=="flush")||
     (event.kind==="audio"&&(!(event.pcm instanceof Uint8Array)||event.pcm.byteLength!==VOICE_FRAME_BYTES)))throw new RangeError("VOICE_OUTPUT_PACKET");
  const p=new Uint8Array(VOICE_OUTPUT_HEADER_BYTES+(event.kind==="audio"?VOICE_FRAME_BYTES:0));
  const d=new DataView(p.buffer);d.setUint8(0,event.kind==="audio"?1:2);d.setUint32(1,sequence,false);d.setUint32(5,event.generation,false);
  if(event.kind==="audio")p.set(event.pcm,VOICE_OUTPUT_HEADER_BYTES);
  return p;
}
export function decodeVoiceOutput(packet:Uint8Array,expectedSequence:number):VoiceOutputPacket{
  if(!(packet instanceof Uint8Array)||packet.byteLength<VOICE_OUTPUT_HEADER_BYTES||
     !Number.isInteger(expectedSequence)||expectedSequence<0||expectedSequence>=0xffffffff)throw new RangeError("VOICE_OUTPUT_SEQUENCE");
  const d=new DataView(packet.buffer,packet.byteOffset,packet.byteLength),kind=d.getUint8(0),generation=d.getUint32(5,false);
  if(d.getUint32(1,false)!==expectedSequence||!validVoiceGeneration(generation))throw new RangeError("VOICE_OUTPUT_SEQUENCE");
  if(kind===1&&packet.byteLength===VOICE_OUTPUT_HEADER_BYTES+VOICE_FRAME_BYTES)
    return {kind:"audio",generation,pcm:new Uint8Array(packet.subarray(VOICE_OUTPUT_HEADER_BYTES))};
  if(kind===2&&packet.byteLength===VOICE_OUTPUT_HEADER_BYTES)return {kind:"flush",generation};
  throw new RangeError("VOICE_OUTPUT_PACKET");
}

/** Receiver-side credits cover all frames posted to the audio graph but not
 * acknowledged, including canceled generations. A flush request is NOT an ack.
 * This pure state machine is used by the browser controller; invalid ordering
 * causes the caller to close rather than borrow more buffer capacity.
 */
export function createVoiceOutputQueue(){
  let sequence=0,flushedThrough=0,lastGeneration=0,lastFlushAck=0,pending=0;
  const byGeneration=new Map<number,number>(),flushes:number[]=[];
  return Object.freeze({
    receive(packet:Uint8Array):VoiceOutputPacket|null{
      const event=decodeVoiceOutput(packet,sequence++);
      if(event.kind==="flush"){
        if(event.generation<=flushedThrough||event.generation<lastGeneration||flushes.length>=4)throw Error("VOICE_FLUSH_ORDER");
        flushedThrough=event.generation;flushes.push(event.generation);
        return event;
      }
      if(event.generation<=flushedThrough)return null;
      if(event.generation<lastGeneration||pending>=25)throw Error("VOICE_BACKPRESSURE");
      lastGeneration=event.generation;pending++;
      byGeneration.set(event.generation,(byGeneration.get(event.generation)??0)+1);
      return event;
    },
    ackRendered(generation:unknown){
      if(!validVoiceGeneration(generation)||generation<=lastFlushAck)throw Error("VOICE_RENDER_ACK");
      const n=byGeneration.get(generation)??0;
      if(pending<1||n<1)throw Error("VOICE_RENDER_ACK");
      pending--;if(n===1)byGeneration.delete(generation);else byGeneration.set(generation,n-1);
    },
    ackFlushed(generation:unknown){
      if(!validVoiceGeneration(generation)||generation!==flushes[0]||generation<=lastFlushAck)throw Error("VOICE_FLUSH_ACK");
      flushes.shift();lastFlushAck=generation;
      for(const [id,count] of byGeneration)if(id<=lastFlushAck){pending-=count;byGeneration.delete(id);}
    },
    get pendingFrames(){return pending;},
    get pendingFlushes(){return flushes.length;},
  });
}
