import { useEffect,useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Clock, ShieldAlert, Upload } from "lucide-react";
import { trpc } from "../lib/trpc";
import { useAuth,getToken } from "../lib/auth";
import {
  profilesForRole,
  PROFILE_LIST,
  documentsObligatoires,
  type ProfileDef,type DocType,
} from "@shared/profiles";
import FileUpload from "../components/FileUpload";
import DedicatedAuthBrand from "../components/DedicatedAuthBrand";
import {dedicatedAuthVariant,dedicatedAuthPresentation} from "../lib/appVariant";
import "./connexion.css";
import {useScopedRead} from "../lib/useScopedRead";

const STATUS_LABEL: Record<string, string> = {
  non_demarre: "Non démarré",
  en_cours: "En cours",
  en_validation: "En attente de validation",
  valide: "Validé",
  refuse: "Refusé",
  expire: "Expiré",
};

export default function Validation() {
  const { user } = useAuth();const credential=getToken();
  const variant=dedicatedAuthVariant(),presentation=dedicatedAuthPresentation();
  const nativeValidation=!!variant&&presentation?.signup===true;
  const utils = trpc.useUtils();
  const myProfile=useScopedRead(!!user,"own-kyc",signal=>utils.client.kyc.myProfile.query(undefined,{signal}));
  const durees = trpc.suppressionCompte.conditions.useQuery().data?.durees;
  const submit = trpc.kyc.submitDocuments.useMutation({
    onSuccess: () => {setDocs({});myProfile.refetch();void utils.kyc.myProfile.invalidate();},
  });

  // Profils possibles pour le rôle ; l'utilisateur confirme son activité.
  const options: ProfileDef[] = useMemo(() => {
    const byRole = user ? profilesForRole(user.role) : [];
    return byRole.length ? byRole : PROFILE_LIST.filter((p) => p.needsValidation);
  }, [user]);

  const [profileType, setProfileType] = useState<string>(options[0]?.type ?? "pro_vente");
  const profile = options.find((p) => p.type === profileType) ?? options[0];
  const [docs, setDocs] = useState<
    Record<string, { url: string; mimeType?: string; size?: number }>
  >({});

  useEffect(()=>{setDocs({});const known=myProfile.data?.profile?.profileType;if(known&&options.some(p=>p.type===known))setProfileType(known);},[user?.id,myProfile.data?.profile?.profileType]);
  if (!user) {
    return (
      <div className="container-page py-16 text-center" data-native-auth={nativeValidation?variant:undefined}>
        {nativeValidation&&<DedicatedAuthBrand title="Validation de votre compte professionnel"/>}
        <p className="text-slate-600">Connectez-vous pour accéder à la validation de votre compte.</p>
        <Link to="/connexion" className="btn-primary mt-4 inline-block">Se connecter</Link>
      </div>
    );
  }

  const status = myProfile.data?.profile?.status;
  const submitted = myProfile.data?.documents ?? [];
  const correctionRequest=myProfile.data?.correctionRequest;
  const extraRequested=(correctionRequest?.requested??[]).filter(r=>!profile?.documents.some(d=>d.docType===r.docType&&d.label===r.fileName));

  function setDoc(key: string, value: { url: string; mimeType?: string; size?: number }) {
    if(credential===getToken())setDocs((d) => ({ ...d, [key]: value }));
  }

  // Une pièce compte comme fournie si elle vient d'être déposée ou si elle est
  // déjà enregistrée dans le dossier (même type et même libellé).
  function estFournie(docType: string, label: string, key: string): boolean {
    if (docs[key]) return true;
    return submitted.some((s)=>s.docType===docType&&(!s.expiresAt||new Date(s.expiresAt)>new Date())&&((s.fileName??"")===label||profile?.documents.filter(d=>d.docType===docType).length===1));
  }

  const manquantes = profile
    ? documentsObligatoires(profile).filter((d) => {
        const index = profile.documents.findIndex(
          (x) => x.docType === d.docType && x.label === d.label,
        );
        return !estFournie(d.docType, d.label, `${d.docType}_${index}`);
      })
    : [];

  function handleSubmit() {
    if (!profile || manquantes.length) return;
    const payload:{docType:DocType;fileUrl:string;fileName?:string;mimeType?:string;sizeBytes?:number}[] = profile.documents
      .map((d, i) => {
        const fichier = docs[`${d.docType}_${i}`];
        return {
          docType: d.docType,
          fileUrl: fichier?.url.trim() ?? "",
          fileName: d.label,
          mimeType: fichier?.mimeType,
          sizeBytes: fichier?.size,
        };
      })
      .filter((d) => d.fileUrl.length > 0);
    for(const r of extraRequested){const f=docs["requested_"+r.id];if(f)payload.push({docType:r.docType as DocType,fileUrl:f.url,fileName:r.fileName??undefined,mimeType:f.mimeType,sizeBytes:f.size});}
    if (!payload.length) return;
    submit.mutate({ profileType: profile.type, documents: payload });
  }

  return (
    <div className={`container-page py-10 ${nativeValidation?"mka-auth-page":""}`} data-native-auth={nativeValidation?variant:undefined}>
      {nativeValidation?<div className="mx-auto max-w-lg"><DedicatedAuthBrand member title="Validation de votre compte professionnel"/></div>:<h1 className="text-2xl font-extrabold text-slate-900">Validation de votre compte professionnel</h1>}
      <p className="mt-2 text-slate-500">
        Soumettez vos documents. Un membre de l'équipe MKA.P-MS les vérifie avant d'activer l'accès complet.
      </p>

      {myProfile.isError&&<p role="alert" className="mt-4 text-red-700">Dossier indisponible. <button className="underline" onClick={myProfile.refetch}>Réessayer</button></p>}
      {correctionRequest&&<section className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4"><h2 className="font-bold">Compléments demandés par l’équipe</h2><p className="whitespace-pre-wrap mt-2">{correctionRequest.message}</p><p className="mt-2 text-sm">Vos pièces valides déjà enregistrées sont conservées. Remplacez les justificatifs signalés.</p></section>}
      {status && (
        <div className={`mt-6 flex items-center gap-3 rounded-xl border p-4 ${
          status === "valide" ? "border-green-200 bg-green-50 text-green-700"
          : status === "refuse" ? "border-red-200 bg-red-50 text-red-700"
          : "border-amber-200 bg-amber-50 text-amber-700"}`}>
          {status === "valide" ? <CheckCircle2 size={20} /> : status === "refuse" ? <ShieldAlert size={20} /> : <Clock size={20} />}
          <div>
            <p className="font-semibold">Statut : {STATUS_LABEL[status] ?? status}</p>
            {myProfile.data?.profile?.rejectionReason && (
              <p className="text-sm">Motif : {myProfile.data.profile.rejectionReason}</p>
            )}
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-6 md:grid-cols-3">
        <div className="card p-5 md:col-span-1">
          <label className="text-xs font-semibold text-slate-500">Mon activité</label>
          <select
            className="input mt-1"
            value={profileType}
            onChange={(e) => {setProfileType(e.target.value);setDocs({});}}
          >
            {options.map((p) => (
              <option key={p.type} value={p.type}>{p.label}</option>
            ))}
          </select>
          {profile && <p className="mt-2 text-xs text-slate-400">{profile.description}</p>}
        </div>

        <div className="card p-5 md:col-span-2">
          <h2 className="font-bold text-slate-900">Documents requis</h2>
          <div className="mt-4 space-y-4">
            {profile?.documents.map((d, i) => {
              const key = `${d.docType}_${i}`;
              const already = submitted.find((s) => s.docType === d.docType&&((s.fileName??"")===d.label||profile.documents.filter(x=>x.docType===d.docType).length===1));
              return (
                <div key={key}>
                  <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                    <Upload size={14} className="text-gold-dark" /> {d.label}
                    {already && <span className="badge bg-green-100 text-green-700">déjà soumis</span>}{correctionRequest?.requested.some(r=>r.id===already?.id)&&<span className="badge bg-amber-100 text-amber-900">À remplacer</span>}
                  </label>
                  <div className="mt-1">
                    <FileUpload
                      label={`Ajouter ${d.label}`}
                      accept="image/*,.pdf,.doc,.docx"
                      multiple={false}
                      maxFiles={1}
                      onUploaded={(files) => {
                        if (files.length > 0) {
                          setDoc(key, {
                            url: files[0].url,
                            mimeType: files[0].mimeType,
                            size: files[0].size,
                          });
                        }
                      }}
                      iaAnalysis
                    />
                    {docs[key] && (
                      <p className="mt-1 text-xs text-green-600">Fichier ajouté</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {submit.error && <p className="mt-3 text-sm text-red-600">{submit.error.message}</p>}
          {submit.isSuccess && <p className="mt-3 text-sm text-green-600">Documents envoyés. Dossier en attente de validation.</p>}

          {manquantes.length > 0 && (
            <p className="mt-3 text-sm text-amber-700">
              Pièces encore manquantes : {manquantes.map((d) => d.label).join(", ")}.
            </p>
          )}

          {extraRequested.map(r=><div key={r.id} className="border rounded-lg p-3 mt-4"><p className="font-semibold">Justificatif à remplacer : {r.fileName??r.docType}</p><FileUpload label="Déposer le remplacement" multiple={false} maxFiles={1} onUploaded={files=>{if(files[0])setDoc("requested_"+r.id,{url:files[0].url,mimeType:files[0].mimeType,size:files[0].size})}}/></div>)}
          <button
            className="btn-primary mt-5"
            disabled={submit.isPending || manquantes.length !== 0 || !Object.keys(docs).length}
            onClick={handleSubmit}
          >
            {submit.isPending ? "Envoi…" : "Envoyer pour validation"}
          </button>
          <p className="mt-3 text-xs text-slate-500">
            Vos pièces servent à vérifier votre compte. Seule l'équipe MKA.P-MS peut les ouvrir.{" "}
            {durees ? `Elles sont ${durees.pieces} ` : null}
            <Link to="/confidentialite" className="font-semibold text-blue-700 underline">Politique de confidentialité</Link>
          </p>
        </div>
      </div>
      {nativeValidation&&presentation&&<div className="mt-5 text-center"><Link to={presentation.start} className="btn-outline inline-flex">{presentation.back}</Link><p className="mt-2 text-xs text-slate-600">L’accès aux services soumis à validation reste limité jusqu’à décision de l’équipe.</p></div>}
    </div>
  );
}
