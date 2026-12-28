import {trpc} from "../lib/trpc";
import {ProductDeliveryDestination,useProductDestinationCountry,type DeliveryOrigin} from "./ProductDeliveryDestination";
export function PartDeliveryDestination({id,...origin}:DeliveryOrigin&{id:number}){
 const selection=useProductDestinationCountry();
 const result=trpc.pieces.destinationLivraison.useQuery({id,destination:selection.destination},{enabled:!!selection.destination,retry:false,staleTime:0});
 return <ProductDeliveryDestination {...origin} {...selection} kind="part" result={result}/>;
}
