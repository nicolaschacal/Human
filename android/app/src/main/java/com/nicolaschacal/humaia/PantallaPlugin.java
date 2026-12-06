package com.nicolaschacal.humaia;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// window.Capacitor.Plugins.Pantalla.completa(): vuelve a poner la pantalla completa (se llama al cerrar el splash).
@CapacitorPlugin(name = "Pantalla")
public class PantallaPlugin extends Plugin {
    @PluginMethod
    public void completa(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (getActivity() instanceof MainActivity) ((MainActivity) getActivity()).pantallaCompleta();
            call.resolve();
        });
    }
}
