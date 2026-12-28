import { Bell } from "lucide-react";
import { Link } from "react-router-dom";
import type { MouseEvent } from "react";
import { useNotificationIdentity } from "../lib/notificationIdentity";

/** Native navigation only: no hidden list or unread-count request.
 * The existing notifications page performs the verified owner-scoped read. */
export function NativeNotificationsLink({className}:{className:string}){
 const {sessionUserId,isSessionLoading}=useNotificationIdentity();
 const blockWhileLoading=(event:MouseEvent<HTMLAnchorElement>)=>{if(isSessionLoading)event.preventDefault();};
 const attributes={className,"aria-label":"Notifications",title:"Notifications","aria-busy":isSessionLoading,"aria-disabled":isSessionLoading||undefined,onClick:blockWhileLoading};
 return sessionUserId!==null?<Link to="/notifications" {...attributes}><Bell size={20} aria-hidden="true"/></Link>:<Link to="/connexion?next=%2Fnotifications" {...attributes}><Bell size={20} aria-hidden="true"/></Link>;
}
