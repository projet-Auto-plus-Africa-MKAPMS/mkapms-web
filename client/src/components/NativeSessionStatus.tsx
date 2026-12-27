/** Une erreur réseau n'est pas une déconnexion ni une validation de session. */
export default function NativeSessionStatus({ loading }: { loading: boolean }) {
  return <section className="mx-auto max-w-lg p-6 text-center text-slate-700">{loading ? <p role="status">Vérification de la session…</p> : <div role="alert"><p>Impossible de vérifier votre session pour le moment.</p><button type="button" className="mt-3 rounded-xl border border-slate-300 px-4 py-2 font-bold" onClick={()=>window.location.reload()}>Réessayer</button></div>}</section>;
}
