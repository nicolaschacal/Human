package com.nicolaschacal.humaia;

import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import com.android.installreferrer.api.ReferrerDetails;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// window.Capacitor.Plugins.Referido.leer() → { referrer: "r=482917" | "" }
// Lee el "Install Referrer" de Google Play: el parámetro &referrer=… del enlace con el que se instaló el juego
// (humaia.chaccal.com/r/N manda a la Play Store con referrer=r%3DN). Sirve para "Mi oficina".
@CapacitorPlugin(name = "Referido")
public class ReferidoPlugin extends Plugin {
    @PluginMethod
    public void leer(PluginCall call) {
        final InstallReferrerClient cliente = InstallReferrerClient.newBuilder(getContext()).build();
        try {
            cliente.startConnection(new InstallReferrerStateListener() {
                @Override
                public void onInstallReferrerSetupFinished(int codigo) {
                    JSObject r = new JSObject();
                    r.put("referrer", "");
                    try {
                        if (codigo == InstallReferrerClient.InstallReferrerResponse.OK) {
                            ReferrerDetails d = cliente.getInstallReferrer();
                            r.put("referrer", d.getInstallReferrer() == null ? "" : d.getInstallReferrer());
                        }
                    } catch (Exception e) { /* sin datos */ }
                    try { cliente.endConnection(); } catch (Exception e) { /* nada */ }
                    call.resolve(r);
                }

                @Override
                public void onInstallReferrerServiceDisconnected() { /* resolve ya llamado o sin servicio */ }
            });
        } catch (Exception e) {
            JSObject r = new JSObject();
            r.put("referrer", "");
            call.resolve(r);
        }
    }
}
