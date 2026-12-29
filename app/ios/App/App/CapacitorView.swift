import SwiftUI
import Capacitor

/// The app's one screen, with our own recorder added.
class ReaderViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(VoicePlugin())
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
        webView?.allowsLinkPreview = false
        // iOS 26 blurs whatever is under the clock. The sky should run to the top edge untouched.
        webView?.scrollView.topEdgeEffect.isHidden = true
        webView?.scrollView.bottomEdgeEffect.isHidden = true
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        ReaderViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
