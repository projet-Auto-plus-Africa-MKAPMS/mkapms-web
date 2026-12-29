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
