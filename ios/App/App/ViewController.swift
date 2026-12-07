import UIKit
import Capacitor

// Controlador principal (Main.storyboard): el de Capacitor + los plugins propios de la app.
class ViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(PortapapelesPlugin())
    }
}
