import { Component, type ErrorInfo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {isChunkLoadFailure,reserveChunkReload} from "../lib/chunkRecovery";

interface Props {
  name: string;
  children: ReactNode;
}
interface State {
  hasError: boolean;
  chunkError: boolean;
}

// Isolation des univers : un univers qui plante n'affecte JAMAIS les autres.
// (« si Vente a un problème, Location continue de fonctionner »).
export default class UniversBoundary extends Component<Props, State> {
  state: State = { hasError: false, chunkError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, chunkError: isChunkLoadFailure(error) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[univers:${this.props.name}]`, error, info.componentStack);
    // React.lazy caches a rejected import. Resetting this boundary cannot load
    // a replaced chunk. Reload once per path/session to pick up current HTML;
    // ordinary runtime errors never trigger automatic navigation.
    if(isChunkLoadFailure(error)){
      try{if(reserveChunkReload(window.location.pathname,window.sessionStorage))window.location.reload();}catch{/* manual retry remains available */}
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container-page py-20 text-center">
          <h1 className="text-xl font-extrabold text-slate-900">
            L'univers « {this.props.name} » est momentanément indisponible.
          </h1>
          <p role="alert" className="mt-2 text-sm text-slate-500">
            {this.state.chunkError?"Une mise à jour ou une ressource manquante empêche le chargement. Rechargez cette page pour récupérer la version actuelle.":"Les autres univers restent accessibles. Réessayez ou revenez à l’accueil."}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button type="button" className="btn-outline" onClick={() => this.state.chunkError?window.location.reload():this.setState({ hasError: false,chunkError:false })}>
              {this.state.chunkError?"Recharger la page":"Réessayer"}
            </button>
            <Link to="/" className="btn-primary">Retour à l'accueil</Link>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
