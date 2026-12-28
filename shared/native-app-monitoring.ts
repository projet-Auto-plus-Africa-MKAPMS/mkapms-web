import variants from "../mobile/variants.json";
import { version } from "../package.json";

/** Build configuration only: never installed/released versions or store counts. */
export function configuredNativeApplications() {
 const parts=typeof version==="string"&&/^\d+\.\d+\.\d+$/.test(version)?version.split(".").map(Number):null;
 const code=parts?parts[0]*10000+parts[1]*100+parts[2]:null;
 const versionCode=code!==null&&Number.isSafeInteger(code)&&code>0?code:null;
 return Object.entries(variants).map(([variant,app])=>({
  variant,appId:app.appId,appName:variant==="intelligence"?"AL-HUDHUD·M":app.appName,
  distribution:app.distribution,configuredVersion:versionCode===null?null:version,configuredVersionCode:versionCode,
  playStatistics:"not_connected" as const,playVitals:"not_connected" as const,
  installedVersion:null,installEvents:null,activeDevices:null,activeUsers:null,crashes:null,anrs:null
 }));
}
