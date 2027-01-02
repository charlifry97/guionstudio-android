package com.carlos.guionstudio;

import android.accounts.Account;
import android.app.Activity;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.auth.api.identity.RevokeAccessRequest;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;

import java.util.Arrays;
import java.util.List;

/**
 * Entrar con Google en Android (src/lib/androidBridge.ts, mobileGoogle).
 * Google ya no admite esquemas propios ni el bucle local en Android: AuthorizationClient da el
 * token de acceso sin navegador. El cliente OAuth «Android» (paquete + huella SHA-1) lo reconoce
 * Google por la firma de la app; no hace falta ningún identificador en el código.
 */
@CapacitorPlugin(name = "GsGoogle")
public class GsGooglePlugin extends Plugin {
    private static final List<Scope> SCOPES = Arrays.asList(
        new Scope("https://www.googleapis.com/auth/drive.file"),
        new Scope("openid"),
        new Scope("email"),
        new Scope("profile")
    );
    // Google no dice aquí cuánto dura el token (suele ser una hora): la app pide otro antes
    private static final int EXPIRES_IN = 3000;

    private ActivityResultLauncher<IntentSenderRequest> consent;
    private PluginCall waiting;
    private Account account;

    @Override
    public void load() {
        // Se registra al crear la actividad: la ventana de permiso de Google vuelve aquí
        consent = getActivity().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), result -> {
            PluginCall call = waiting;
            waiting = null;
            if (call == null) return;
            if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
                call.resolve(new JSObject()); // no dio permiso: sin token
                return;
            }
            try {
                resolveToken(call, Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(result.getData()));
            } catch (ApiException e) {
                call.reject("Google " + e.getStatusCode());
            }
        });
    }

    /** interactive = false: solo lo ya concedido, sin mostrar nada */
    @PluginMethod
    public void grant(PluginCall call) {
        boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", false));
        AuthorizationRequest request = AuthorizationRequest.builder().setRequestedScopes(SCOPES).build();
        Identity.getAuthorizationClient(getActivity()).authorize(request)
            .addOnSuccessListener(result -> {
                if (!result.hasResolution()) {
                    resolveToken(call, result);
                    return;
                }
                if (!interactive || result.getPendingIntent() == null) {
                    call.resolve(new JSObject());
                    return;
                }
                waiting = call;
                consent.launch(new IntentSenderRequest.Builder(result.getPendingIntent().getIntentSender()).build());
            })
            .addOnFailureListener(e -> call.reject(e.getMessage()));
    }

    /** Quita el permiso concedido; salir de la cuenta no debe fallar por esto */
    @PluginMethod
    public void revoke(PluginCall call) {
        if (account == null) {
            call.resolve();
            return;
        }
        RevokeAccessRequest request = RevokeAccessRequest.builder().setAccount(account).setScopes(SCOPES).build();
        Identity.getAuthorizationClient(getActivity()).revokeAccess(request)
            .addOnSuccessListener(v -> {
                account = null;
                call.resolve();
            })
            .addOnFailureListener(e -> call.resolve());
    }

    private void resolveToken(PluginCall call, AuthorizationResult result) {
        GoogleSignInAccount who = result.toGoogleSignInAccount();
        if (who != null && who.getAccount() != null) account = who.getAccount();
        JSObject out = new JSObject();
        out.put("token", result.getAccessToken());
        out.put("expiresIn", EXPIRES_IN);
        call.resolve(out);
    }
}
