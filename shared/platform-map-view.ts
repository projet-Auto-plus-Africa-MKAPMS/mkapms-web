import { countryName } from "./countries";
import { approximateHomePosition, homeDistanceKm, type HomeProximity } from "./home-proximity";
export type PublicMapPoint = {category:string;id:number;name:string;countryCode:string|null;city:string|null;lat:number;lng:number};
export function validMapPoint(p:PublicMapPoint):boolean {
  return typeof p.lat==="number"&&typeof p.lng==="number"&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
}
export function normalizedMapText(text?:string|null):string {
  return (text||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
}
export function mapPosition(latitude:number,longitude:number,accuracy:number):HomeProximity|null {
  // A 50 km view is not meaningful when the device uncertainty exceeds it.
  if(!Number.isFinite(accuracy)||accuracy<0||accuracy>50_000)return null;
  return approximateHomePosition(latitude,longitude);
}
export function selectMapPoints(points:PublicMapPoint[],filters:{category:string;country:string;search:string;position:HomeProximity|null}) {
  const tokens=normalizedMapText(filters.search).split(/\s+/).filter(Boolean);
  return points.filter(validMapPoint).filter(p=>(!filters.category||p.category===filters.category)&&(!filters.country||p.countryCode?.toUpperCase()===filters.country)&&tokens.every(t=>normalizedMapText([p.name,p.city,countryName(p.countryCode),p.countryCode].join(" ")).includes(t)))
    .map(point=>({point,distance:filters.position?homeDistanceKm(filters.position,point.lat,point.lng):null}))
    .sort((a,b)=>filters.position?(a.distance??Infinity)-(b.distance??Infinity):a.point.name.localeCompare(b.point.name,"fr"));
}
