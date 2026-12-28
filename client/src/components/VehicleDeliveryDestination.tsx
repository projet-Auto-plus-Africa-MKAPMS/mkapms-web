import {trpc} from "../lib/trpc";
import {ProductDeliveryDestination,useProductDestinationCountry,type DeliveryOrigin} from "./ProductDeliveryDestination";
export function VehicleDeliveryDestination({id,kind,...origin}:DeliveryOrigin&{id:number;kind:"vehicle"|"rental"}){
 const selection=useProductDestinationCountry();
 const result=trpc.annonces.destinationLivraison.useQuery({id,destination:selection.destination},{enabled:!!selection.destination,retry:false,staleTime:0});
 return <ProductDeliveryDestination {...origin} {...selection} kind={kind} result={result}/>;
}
