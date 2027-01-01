import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Brain, ClipboardList, Home, LayoutGrid, Settings, ShieldCheck, type LucideIcon } from "lucide-react";
import { getToken, useAuth } from "../lib/auth";
import HeaderBrandLogo from "./HeaderBrandLogo";
import RegionalLocaleButton from "./RegionalLocaleButton";
import { NativeNotificationsLink } from "./NativeNotificationsLink";
import { commandActiveDestination, commandDestinations, type CommandDestinationId } from "../lib/commandNavigation";
import "./NativeCommandPortal.css";

const icons:Record<CommandDestinationId,LucideIcon>={home:Home,directory:LayoutGrid,files:ClipboardList,direction:ShieldCheck,smart:Brain,settings:Settings};

/** Native COMMAND chrome only. Uses the existing real back-office, without
 * copying any administrative data or introducing permissions. The isolated
 * Google review account and unauthenticated users receive no private shortcuts. */
export default function NativeCommandPortal({children}:{children:ReactNode}){
  const {user,token,isSessionLoading}=useAuth();
  const loc=useLocation();
  const signed=!!user&&!!token&&!isSessionLoading&&token===getToken();
  const links=commandDestinations(user?.role,signed,!!user?.isReviewDemoAccount);
  const privateNav=links.length>0;
  const active=commandActiveDestination(loc.pathname,loc.hash);
  return <div data-testid="native-service-portal-command" className={"mka-native-portal mka-native-command"+(privateNav?" mka-native-command-signed":"")}>
    <header className="mka-native-portal-header">
      <div className="mka-native-portal-bar">
        <Link to="/admin" className="mka-native-portal-brand mka-native-command-brand" aria-label="COMMAND — Accueil"><HeaderBrandLogo testPrefix="command-header"/><span>COMMAND</span></Link>
        <div className="mka-native-portal-actions">
          <RegionalLocaleButton className="text-[#123857]"/>
          <NativeNotificationsLink className="mka-native-menu-toggle"/>
        </div>
      </div>
      {!privateNav&&<nav className="mka-native-service-nav" aria-label="Navigation COMMAND"><Link to="/admin"><Home size={17} aria-hidden="true"/>Accueil COMMAND</Link></nav>}
    </header>
    <div className="mka-native-portal-content mka-native-command-content">{children}</div>
    {privateNav&&<nav className="mka-native-command-dock" aria-label="Navigation COMMAND" data-testid="command-navigation">
      {links.map(({id,to,label})=>{const Icon=icons[id];return <Link key={id} to={to} aria-label={id==="home"?"Accueil COMMAND":undefined} aria-current={active===id?"page":undefined} onClick={()=>{if(loc.pathname===to&&!loc.hash)window.scrollTo({top:0,behavior:"auto"});}}><Icon size={21} strokeWidth={2} aria-hidden="true"/><span>{label}</span></Link>;})}
    </nav>}
  </div>;
}
