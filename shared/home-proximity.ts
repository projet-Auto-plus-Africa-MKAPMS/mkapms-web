import { z } from "zod";

export const HOME_RADIUS_KM = 50;
export const proximityInputSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  radiusKm: z.number().finite().min(1).max(100),
}).strict();
export type HomeProximity = z.infer<typeof proximityInputSchema>;

/** Deux décimales seulement : précision comparable aux coordonnées visibles des annonces. */
export function approximateHomePosition(latitude:number,longitude:number):HomeProximity|null {
  const validated=proximityInputSchema.safeParse({latitude,longitude,radiusKm:HOME_RADIUS_KM});
  if(!validated.success)return null;
  return {latitude:Math.round(latitude*100)/100,longitude:Math.round(longitude*100)/100,radiusKm:HOME_RADIUS_KM};
}
export function homeDistanceKm(position:HomeProximity, latitude:unknown,longitude:unknown):number|null{
  if(latitude===null||longitude===null||latitude===undefined||longitude===undefined||latitude===""||longitude==="")return null;
  const lat=Number(latitude),lng=Number(longitude);
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return null;
  const rad=(n:number)=>n*Math.PI/180;
  const h=Math.sin(rad(lat-position.latitude)/2)**2+Math.cos(rad(position.latitude))*Math.cos(rad(lat))*Math.sin(rad(lng-position.longitude)/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
