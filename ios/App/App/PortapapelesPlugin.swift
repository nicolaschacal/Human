import UIKit
import Capacitor

// Referido de «Mi oficina» en iPhone sin Install Referrer: la página /r/N (landing/r.html) copia el enlace
// https://humaia.chaccal.com/r/N al portapapeles cuando tocás «Descargar en App Store». En el primer arranque
// la app lo busca acá (src/js/oficina.js → leerReferidoPortapapeles, una sola vez).
//
// Privacidad: hasURLs / hasStrings / detectPatterns NO leen el contenido y no muestran el cartel de iOS 16+
// («… quiere pegar desde Safari»). Solo si parece que hay un enlace se lee `string` (eso sí muestra el cartel).
// Devuelve el texto únicamente si es un enlace /r/N de HUMAIA; cualquier otra cosa se descarta y no sale del
// teléfono. No borra ni cambia el portapapeles.
@objc(PortapapelesPlugin)
public class PortapapelesPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PortapapelesPlugin"
    public let jsName = "Portapapeles"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "revisar", returnType: CAPPluginReturnPromise)
    ]

    private static let patron = try! NSRegularExpression(
        pattern: "^https://(abrir\\.)?humaia\\.chaccal\\.com/r/\\d{1,8}(?![0-9])")

    @objc func revisar(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let pb = UIPasteboard.general
            if pb.hasURLs {
                call.resolve(Self.resultado(pb.string ?? pb.url?.absoluteString))
                return
            }
            guard pb.hasStrings else { call.resolve([:]); return }
            // Texto plano (Safari copia con writeText): ¿parece una URL? Esto tampoco muestra el cartel.
            pb.detectPatterns(for: [.probableWebURL]) { res in
                DispatchQueue.main.async {
                    guard case .success(let patrones) = res, patrones.contains(.probableWebURL) else {
                        call.resolve([:]); return
                    }
                    call.resolve(Self.resultado(pb.string))
                }
            }
        }
    }

    private static func resultado(_ texto: String?) -> [String: Any] {
        guard let t = texto?.trimmingCharacters(in: .whitespacesAndNewlines),
              patron.firstMatch(in: t, range: NSRange(t.startIndex..., in: t)) != nil else { return [:] }
        return ["url": t]
    }
}
