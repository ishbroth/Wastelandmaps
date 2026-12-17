import Foundation
import Capacitor
import AVFoundation

/// The navigation voice's way of being heard, as Apple Maps and Google Maps do it: while a direction is spoken, the music (or podcast) is turned down underneath it and
/// the audio is marked as a spoken prompt, and when it ends the music comes back up.
///   NavAudio.duck({ on })      music down under the voice (true), music back up (false)
///   NavAudio.speak({ text, lang, voice, rate, pitch, boost })   says it LOUD: the phone's speech is made as sound, made louder (`boost` times, softly limited) and played at once, with the music turned down meanwhile.
///                              It resolves when it has been said, and rejects if the phone made no sound (the caller then uses the ordinary voice).
///   NavAudio.halt()            stops talking
///   NavAudio.volume()          { volume } the phone's own volume, 0 to 1
@objc(NavAudioPlugin)
public class NavAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NavAudioPlugin"
    public let jsName = "NavAudio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "duck", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "volume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "speak", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "halt", returnType: CAPPluginReturnPromise),
    ]

    private let synth = AVSpeechSynthesizer()
    private let engine = AVAudioEngine()
    private let player = AVAudioPlayerNode()
    private var attached = false
    private var wired: AVAudioFormat?
    private var token = 0
    private var pending = 0
    private var ended = false
    private var got = false
    private var current: CAPPluginCall?

    private func duckOn() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
        try? session.setActive(true)
    }

    private func duckOff() {
        let session = AVAudioSession.sharedInstance()
        try? session.setActive(false, options: .notifyOthersOnDeactivation)
        try? session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try? session.setActive(true)
    }

    @objc func duck(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            if on { self.duckOn() } else { self.duckOff() }
            call.resolve()
        }
    }

    @objc func volume(_ call: CAPPluginCall) {
        call.resolve(["volume": Double(AVAudioSession.sharedInstance().outputVolume)])
    }

    /// Everything stopped, and the call that was waiting is answered.
    private func stopAll() {
        token += 1
        synth.stopSpeaking(at: .immediate)
        player.stop()
        if engine.isRunning { engine.stop() }
        pending = 0
        ended = false
        got = false
        if let c = current { current = nil; c.resolve() }
    }

    @objc func halt(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.stopAll()
            self.duckOff()
            call.resolve()
        }
    }

    /// The speech made louder, sample by sample, with a soft limit so it does not crackle.
    private func louder(_ buffer: AVAudioPCMBuffer, by boost: Float) {
        let frames = Int(buffer.frameLength)
        let channels = Int(buffer.format.channelCount)
        if let data = buffer.floatChannelData {
            for c in 0..<channels {
                for i in 0..<frames { data[c][i] = tanhf(data[c][i] * boost) }
            }
        } else if let data = buffer.int16ChannelData {
            for c in 0..<channels {
                for i in 0..<frames {
                    let v = tanhf(Float(data[c][i]) / 32768.0 * boost)
                    data[c][i] = Int16(max(-32767.0, min(32767.0, v * 32767.0)))
                }
            }
        }
    }

    private func finishIfDone(_ mine: Int) {
        guard mine == token, ended, pending == 0 else { return }
        let call = current
        current = nil
        if engine.isRunning { engine.stop() }
        duckOff()
        if got { call?.resolve() } else { call?.reject("no sound") }
    }

    private func play(_ buffer: AVAudioPCMBuffer, _ mine: Int) {
        if !attached { engine.attach(player); attached = true }
        if wired == nil || wired?.isEqual(buffer.format) != true {
            if engine.isRunning { engine.stop() }
            engine.connect(player, to: engine.mainMixerNode, format: buffer.format)
            wired = buffer.format
        }
        // the music is turned down again at the moment the voice starts to sound (starting the audio engine can undo it), so it is never left at full level under the voice
        if !player.isPlaying { duckOn() }
        if !engine.isRunning { try? engine.start() }
        if !player.isPlaying { player.play() }
        pending += 1
        player.scheduleBuffer(buffer, completionCallbackType: .dataPlayedBack) { [weak self] _ in
            DispatchQueue.main.async {
                guard let self = self, mine == self.token else { return }
                self.pending -= 1
                self.finishIfDone(mine)
            }
        }
    }

    @objc func speak(_ call: CAPPluginCall) {
        guard let text = call.getString("text"), !text.isEmpty else { call.resolve(); return }
        let lang = call.getString("lang") ?? "en-US"
        let voiceIndex = call.getInt("voice") ?? -1
        let rate = call.getFloat("rate") ?? 0.45
        let pitch = call.getFloat("pitch") ?? 1.0
        let boost = call.getFloat("boost") ?? 2.6
        DispatchQueue.main.async {
            self.stopAll()
            self.token += 1
            let mine = self.token
            self.current = call
            self.duckOn()
            let utterance = AVSpeechUtterance(string: text)
            utterance.voice = AVSpeechSynthesisVoice(language: lang)
            if voiceIndex >= 0 {
                let all = AVSpeechSynthesisVoice.speechVoices()
                if voiceIndex < all.count { utterance.voice = all[voiceIndex] }
            }
            utterance.rate = max(AVSpeechUtteranceMinimumSpeechRate, min(AVSpeechUtteranceMaximumSpeechRate, rate))
            utterance.pitchMultiplier = max(0.5, min(2.0, pitch))
            utterance.volume = 1.0
            self.synth.write(utterance) { [weak self] buffer in
                DispatchQueue.main.async {
                    guard let self = self, mine == self.token else { return }
                    guard let pcm = buffer as? AVAudioPCMBuffer else { return }
                    if pcm.frameLength == 0 {
                        // the end of the speech
                        self.ended = true
                        self.finishIfDone(mine)
                        return
                    }
                    self.got = true
                    self.louder(pcm, by: boost)
                    self.play(pcm, mine)
                }
            }
        }
    }
}
