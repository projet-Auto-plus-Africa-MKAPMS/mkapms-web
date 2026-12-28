package com.mkapms.app;

import android.Manifest;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import java.util.Arrays;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.util.PermissionHelper;
import java.util.ArrayList;
import java.util.List;

/**
 * Répond aux pages du site qui demandent la position, avec la seule autorisation
 * que les applications MKA.P-MS peuvent déclarer : la position approximative.
 *
 * Le composant d'origine de Capacitor réclame la position approximative ET la
 * position précise. Sans la seconde (retirée du manifeste), il refuse toujours la
 * position sur Android 11 et versions antérieures, même quand l'utilisateur vient
 * de l'accorder. Tout le reste (fenêtres, choix de photos…) est inchangé.
 */
public class PositionApproximativeChromeClient extends BridgeWebChromeClient {

    private static final String POSITION_APPROXIMATIVE = Manifest.permission.ACCESS_COARSE_LOCATION;

    private interface Reponse {
        void donner(boolean accordee);
    }

    private final Bridge bridge;
    private final ActivityResultLauncher<String> demande;
    private final List<Reponse> enAttente = new ArrayList<>();
    private boolean demandeAffichee = false;

    public PositionApproximativeChromeClient(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
        this.demande = bridge.registerForActivityResult(new ActivityResultContracts.RequestPermission(), this::repondre);
    }

    /** L'autorisation native du micro ne doit jamais être héritée par une
     * page WebView, un prestataire de paiement ou une redirection. Seul le
     * pont IA à confirmation native peut demander une dictée. */
    @Override public void onPermissionRequest(PermissionRequest request) {
        if ("com.mkapms.intelligence".equals(bridge.getContext().getPackageName()) && Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
            request.deny();return;
        }
        super.onPermissionRequest(request);
    }

    @Override
    public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
        // Les sites tiers autorisés pour le checkout ou la connexion ne doivent
        // jamais hériter de l'autorisation de localisation de cette application.
        if (!TrustedLocationOrigin.accepts(origin)) {
            callback.invoke(origin, false, false);
            return;
        }

        // Application sans autorisation de localisation (PRO, COMMAND, AI, Investisseur) :
        // réponse immédiate, la page propose alors la saisie d'une ville ou d'une adresse.
        if (!PermissionHelper.hasDefinedPermission(bridge.getContext(), POSITION_APPROXIMATIVE)) {
            callback.invoke(origin, false, false);
            return;
        }

        if (PermissionHelper.hasPermissions(bridge.getContext(), new String[] { POSITION_APPROXIMATIVE })) {
            callback.invoke(origin, true, false);
            return;
        }

        enAttente.add(accordee -> callback.invoke(origin, accordee, false));
        if (!demandeAffichee) {
            demandeAffichee = true;
            demande.launch(POSITION_APPROXIMATIVE);
        }
    }

    /** La page a renoncé (navigation, fermeture) : sa demande ne doit plus recevoir de réponse. */
    @Override
    public void onGeolocationPermissionsHidePrompt() {
        super.onGeolocationPermissionsHidePrompt();
        enAttente.clear();
    }

    private void repondre(boolean accordee) {
        demandeAffichee = false;
        List<Reponse> reponses = new ArrayList<>(enAttente);
        enAttente.clear();
        for (Reponse reponse : reponses) {
            reponse.donner(accordee);
        }
    }
}
