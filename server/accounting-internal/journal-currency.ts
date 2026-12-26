/** The legacy journal has no currency column. Only explicitly linked,
 * successfully reconciled payments can corroborate an entry's currency. */
export function journalCurrency(rows:readonly {ecritureId:number|null;currency:string|null;status:string}[]){
 const map=new Map<number,Set<string>>();
 for(const row of rows){if(row.ecritureId==null||row.status!=="rapproche")continue;const values=map.get(row.ecritureId)??new Set<string>();values.add(row.currency&&/^[A-Z]{3,4}$/.test(row.currency)?row.currency:"");map.set(row.ecritureId,values);}
 return (id:number):{journalCurrency:string|null;journalCurrencySource:"rapprochement"|"non_renseignee"|"contradictoire"}=>{
  const set=map.get(id);if(!set?.size)return {journalCurrency:null,journalCurrencySource:"non_renseignee"};
  if(set.size!==1)return {journalCurrency:null,journalCurrencySource:"contradictoire"};
  const value=[...set][0];return value?{journalCurrency:value,journalCurrencySource:"rapprochement"}:{journalCurrency:null,journalCurrencySource:"non_renseignee"};
 };
}
