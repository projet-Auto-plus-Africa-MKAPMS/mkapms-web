/**
 * Preuve d'un échange texte public récemment abouti, pas une sonde ni une
 * garantie de disponibilité future. Aucune lecture de contenu, identifiant
 * d'utilisateur, adresse, secret ou motif libre. Ne modifie jamais le routage.
 */
export type DomainePreuvePublic = "automobile" | "professionnel" | "generaliste";
export const FENETRE_PREUVE_MS = 10 * 60 * 1000;
const CACHE_MS = 30_000;
const PLAFOND_SESSIONS = 128;

type EtatRoute = {code:string;capability:string;status:string;wireStatus?:string};
export function routesTexteConfigurees(etats: readonly EtatRoute[]): string[] {
  return [...new Set(etats.filter(s => s.capability === "ia_texte" &&
    s.wireStatus === "CONNECTED_AND_TESTED" && (s.status === "actif" || s.status === "configure"))
    .map(s => s.code))].sort();
}

/** Indexed by existing in_sessions_cote_idx (cote, dernier_at) and
 * in_messages_session_idx (session_id), both migration 0092. At most 129
 * candidate sessions; saturation is inconclusive, never a positive result.
 * The lateral query reads only recent metadata. Last relevant exchange wins;
 * greetings from the local register cannot prove an external model response,
 * and a newer failure (even without a provider) defeats older success.
 * No scope inference: only explicit matching public domain.
 * Existing columns are UTC timestamps without timezone: normalize incoming
 * instants to UTC explicitly, independent of PostgreSQL session timezone.
 */
export const SQL_PREUVE_RECENTE = `
WITH recent_sessions AS MATERIALIZED (
  SELECT id FROM in_sessions
  WHERE cote='public' AND domaine=$1 AND dernier_at >= ($2::timestamptz AT TIME ZONE 'UTC')
  ORDER BY dernier_at DESC LIMIT $5::integer
), latest AS (
  SELECT m.* FROM recent_sessions s
  CROSS JOIN LATERAL (
    SELECT id, created_at, ok, fournisseur, modele, jetons_sortie
    FROM in_messages m
    WHERE m.session_id=s.id AND m.cote='public' AND m.role='moteur'
      AND m.created_at >= ($2::timestamptz AT TIME ZONE 'UTC') AND m.created_at <= ($3::timestamptz AT TIME ZONE 'UTC')
      AND (NOT m.ok OR (m.fournisseur IS NOT NULL AND m.fournisseur <> 'moteur'))
    ORDER BY m.created_at DESC, m.id DESC LIMIT 1
  ) m ORDER BY m.created_at DESC, m.id DESC LIMIT 1
)
SELECT CASE WHEN (SELECT count(*) FROM recent_sessions) < $5::integer
 AND ok AND fournisseur=ANY($4::text[]) AND modele IS NOT NULL
 AND modele<>'' AND jetons_sortie>0
 THEN (extract(epoch from created_at AT TIME ZONE 'UTC')*1000)::float8 ELSE NULL END AS observed_ms
FROM latest
`;

export type ChargePreuve = (domaine:DomainePreuvePublic, since:Date, until:Date, routes:string[], limit:number)=>Promise<number|null>;

/** Scope and configured route set form the cache key. All callers share one
 * in-flight SELECT per key. A cached positive result expires at the original
 * observation's deadline, never at the cache refresh time. DB errors and
 * missing, future or stale metadata all fail closed to unconfirmed.
 */
export function creerPreuveRecente(charger: ChargePreuve, horloge:()=>number=Date.now) {
  const cache = new Map<string,{expires:number; value:Promise<number|null>}>();
  return async (domaine:DomainePreuvePublic|undefined, routes:string[]):Promise<boolean> => {
    if (!domaine || routes.length===0) return false;
    const codes=[...new Set(routes)].sort();
    const key=JSON.stringify([domaine,codes]);
    const now=horloge();
    let entry=cache.get(key);
    if (!entry || entry.expires<=now) {
      // Only a few known domain/provider combinations; discard expired ones.
      for (const [k,v] of cache) if(v.expires<=now) cache.delete(k);
      const value=Promise.resolve().then(()=>charger(domaine,new Date(now-FENETRE_PREUVE_MS),new Date(now),codes,PLAFOND_SESSIONS+1)).catch(()=>null);
      entry={expires:now+CACHE_MS,value};
      cache.set(key,entry);
    }
    const observed=await entry.value;
    const age=horloge()-(observed??NaN);
    return Number.isFinite(age) && age>=0 && age<FENETRE_PREUVE_MS;
  };
}
