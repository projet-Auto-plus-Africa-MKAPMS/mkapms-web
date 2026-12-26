import {Navigate} from "react-router-dom";
/** La file d'attente est le filtre réel des rendez-vous à traiter. */
export default function FileAttenteAtelier(){return <Navigate replace to="/atelier-pro?onglet=suivi&filtre=attente"/>;}
