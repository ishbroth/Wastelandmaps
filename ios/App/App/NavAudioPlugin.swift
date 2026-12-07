import Foundation
import Capacitor
import AVFoundation

/// The navigation voice's way of being heard, as Apple Maps and Google Maps do it: while a direction is spoken, the music (or podcast) is turned down underneath it and
/// the audio is marked as a spoken prompt, and when it ends the music comes back up. Without this, the voice has to compete with the music at the same level.
///   NavAudio.duck({ on })    music down under the voice (true), music back up (false)
///   NavAudio.volume()        { volume } the phone's own volume, 0 to 1
@objc(NavAudioPlugin)
public class NavAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NavAudioPlugin"
    public let jsName = "NavAudio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "duck", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "volume", returnType: CAPPluginReturnPromise),
    ]

    @objc func duck(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            let session = AVAudioSession.sharedInstance()
            if on {
                try? session.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
                try? session.setActive(true)
            } else {
                // the music is let back up, then the app's usual way of playing (mixed in with whatever else is playing) is restored
                try? session.setActive(false, options: .notifyOthersOnDeactivation)
                try? session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
                try? session.setActive(true)
            }
            call.resolve()
        }
    }

    @objc func volume(_ call: CAPPluginCall) {
        call.resolve(["volume": Double(AVAudioSession.sharedInstance().outputVolume)])
    }
}
