type Amount = string | number | null | undefined;
type Terms = {totalAmount:Amount;depositAmount:Amount;balanceAmount:Amount};
type Confirmation = Terms & {depositConfirmed:boolean;balanceConfirmed:boolean};

/** The current order schema stores money with two decimal places. */
function cents(value:Amount) {
 if (value==null || (typeof value==="string"&&!value.trim())) return null;
 const n=Number(value);
 return Number.isFinite(n)&&n>=0?Math.round(n*100):null;
}
export function validOrderPaymentTerms(terms:Terms) {
 const total=cents(terms.totalAmount),deposit=cents(terms.depositAmount),balance=cents(terms.balanceAmount);
 return total!==null&&total>0&&deposit!==null&&balance!==null&&deposit+balance===total;
}
export function orderSaleReadiness(order:Confirmation):{ready:boolean;reason:string|null} {
 if (!validOrderPaymentTerms(order)) return {ready:false,reason:"Le prix total, l'acompte et le solde doivent être validés et cohérents avant la vente."};
 if (Number(order.depositAmount)>0&&!order.depositConfirmed) return {ready:false,reason:"Attendez la confirmation du paiement de l'acompte."};
 if (Number(order.balanceAmount)>0&&!order.balanceConfirmed) return {ready:false,reason:"Attendez la confirmation du paiement du solde."};
 return {ready:true,reason:null};
}
export function matchesOrderPayment(expected:Amount,expectedCurrency:string,amount:number,currency:string) {
 const due=cents(expected),received=cents(amount);
 return due!==null&&due>0&&received===due&&currency.toUpperCase()===expectedCurrency.toUpperCase();
}
