import { getToken,useAuth } from "./auth";
import { trpc } from "./trpc";
import type { AccesPublicPro } from "@shared/public-assistant-policy";
export function usePublicProAccess(){
 const {user,token,isSessionLoading}=useAuth();
 const id=user&&token&&token===getToken()&&!isSessionLoading?user.id:null;
 const q=trpc.intelligences.accesPublicPro.useQuery({sessionUserId:id??0},{enabled:id!==null,retry:false,staleTime:0,gcTime:0,refetchOnWindowFocus:true});
 const access:AccesPublicPro=id===null?{disponible:false,raison:"connexion"}:q.isError?{disponible:false,raison:"indisponible"}:q.data??{disponible:false,raison:"indisponible"};
 return {access,loading:!!id&&q.isFetching,refresh:()=>void q.refetch(),connecte:id!==null};
}
