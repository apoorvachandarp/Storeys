import AVFoundation
import Capacitor
import Speech
import UIKit

/// Records thoughts and turns them into words, entirely on the phone.
///
/// While recording, sound goes to a plain .caf file that stays readable even if the app is killed.
/// When recording ends it becomes a small .m4a, and only then is the .caf removed.
@objc(VoicePlugin)
public class VoicePlugin: CAPPlugin, CAPBridgedPlugin, AVAudioRecorderDelegate {
    public let identifier = "VoicePlugin"
    public let jsName = "Voice"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancel", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "transcribe", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "recover", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "define", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "awake", returnType: CAPPluginReturnPromise)
    ]
    private var recorder: AVAudioRecorder?
    private var id = ""
    private var meter: Timer?

    private var folder: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("audio", isDirectory: true)
    }
    private func raw(_ id: String) -> URL { folder.appendingPathComponent(id + ".caf") }
    private func kept(_ id: String) -> URL { folder.appendingPathComponent(id + ".m4a") }
    private func safe(_ id: String?) -> String? {
        guard let id, UUID(uuidString: id) != nil else { return nil }
        return id
    }

    override public func load() {
        let center = NotificationCenter.default
        // A phone call, another app taking the microphone, or leaving the app: keep what was said so far.
        center.addObserver(self, selector: #selector(interruption), name: AVAudioSession.interruptionNotification, object: nil)
        center.addObserver(self, selector: #selector(cutShort), name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(cutShort), name: AVAudioSession.mediaServicesWereResetNotification, object: nil)
    }

    @objc func start(_ call: CAPPluginCall) {
        guard let id = safe(call.getString("id")) else { return call.reject("Missing id") }
        AVAudioApplication.requestRecordPermission { allowed in
            DispatchQueue.main.async {
                guard allowed else { return call.reject("The microphone is off", "DENIED") }
                guard self.recorder == nil else { return call.reject("Already recording") }
                do {
                    try FileManager.default.createDirectory(at: self.folder, withIntermediateDirectories: true)
                    let session = AVAudioSession.sharedInstance()
                    try session.setCategory(.playAndRecord, mode: .spokenAudio, options: [.defaultToSpeaker, .allowBluetoothHFP])
                    try session.setActive(true)
                    let recorder = try AVAudioRecorder(url: self.raw(id), settings: [
                        AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 1,
                        AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false
                    ])
                    recorder.isMeteringEnabled = true
                    guard recorder.record() else { throw NSError(domain: "Voice", code: 1) }
                    self.recorder = recorder
                    self.id = id
                    UIApplication.shared.isIdleTimerDisabled = true
                    self.meter = Timer.scheduledTimer(withTimeInterval: 0.07, repeats: true) { [weak self] _ in
                        guard let self, let recorder = self.recorder else { return }
                        recorder.updateMeters()
                        let level = max(0, min(1, (recorder.averagePower(forChannel: 0) + 50) / 45))
                        self.notifyListeners("level", data: ["level": level, "seconds": recorder.currentTime])
                    }
                    call.resolve()
                } catch {
                    self.release()
                    call.reject("Couldn’t start recording", nil, error)
                }
            }
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let id = self.end() else { return call.reject("Not recording") }
            self.pack(id) { seconds in
                if let seconds { call.resolve(["id": id, "seconds": seconds]) } else { call.reject("Couldn’t save the recording") }
            }
        }
    }

    @objc func cancel(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let id = self.end() { try? FileManager.default.removeItem(at: self.raw(id)) }
            call.resolve()
        }
    }

    @objc private func interruption(_ note: Notification) {
        guard let type = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt, type == AVAudioSession.InterruptionType.began.rawValue else { return }
        cutShort()
    }

    @objc private func cutShort() {
        DispatchQueue.main.async {
            guard let id = self.end() else { return }
            var task = UIBackgroundTaskIdentifier.invalid
            task = UIApplication.shared.beginBackgroundTask { UIApplication.shared.endBackgroundTask(task) }
            self.pack(id) { seconds in
                if let seconds { self.notifyListeners("interrupted", data: ["id": id, "seconds": seconds], retainUntilConsumed: true) }
                UIApplication.shared.endBackgroundTask(task)
            }
        }
    }

    private func end() -> String? {
        guard let recorder else { return nil }
        recorder.stop()
        release()
        return id
    }

    private func release() {
        meter?.invalidate()
        meter = nil
        recorder = nil
        UIApplication.shared.isIdleTimerDisabled = false
        let session = AVAudioSession.sharedInstance()
        try? session.setActive(false, options: .notifyOthersOnDeactivation)
        try? session.setCategory(.playback, mode: .spokenAudio)
    }

    /// Turns the .caf into an .m4a. The .caf is only removed once the new file has been read back.
    private func pack(_ id: String, done: @escaping (Double?) -> Void) {
        DispatchQueue.global(qos: .userInitiated).async {
            let seconds = self.packed(id)
            DispatchQueue.main.async { done(seconds) }
        }
    }

    private func packed(_ id: String) -> Double? {
        let part = folder.appendingPathComponent(id + ".part.m4a")
        do {
            let source = try AVAudioFile(forReading: raw(id))
            let length = Double(source.length) / source.fileFormat.sampleRate
            guard length > 0.2 else { return nil }
            try? FileManager.default.removeItem(at: part)
            try autoreleasepool {
                let target = try AVAudioFile(forWriting: part, settings: [
                    AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 64000
                ])
                guard let buffer = AVAudioPCMBuffer(pcmFormat: source.processingFormat, frameCapacity: 65536) else { throw NSError(domain: "Voice", code: 2) }
                while source.framePosition < source.length {
                    try source.read(into: buffer)
                    if buffer.frameLength == 0 { break }
                    try target.write(from: buffer)
                }
            }
            let check = try AVAudioFile(forReading: part)
            guard Double(check.length) / check.fileFormat.sampleRate > length - 0.5 else { throw NSError(domain: "Voice", code: 3) }
            try? FileManager.default.removeItem(at: kept(id))
            try FileManager.default.moveItem(at: part, to: kept(id))
            try? FileManager.default.removeItem(at: raw(id))
            return length
        } catch {
            CAPLog.print("Voice: could not pack \(error)")
            try? FileManager.default.removeItem(at: part)
            return nil
        }
    }

    /// Recordings left behind when the app was closed while recording.
    @objc func recover(_ call: CAPPluginCall) {
        let busy = recorder == nil ? "" : id
        DispatchQueue.global(qos: .utility).async {
            let names = (try? FileManager.default.contentsOfDirectory(atPath: self.folder.path)) ?? []
            var found: [[String: Any]] = []
            for name in names where name.hasSuffix(".caf") {
                let id = String(name.dropLast(4))
                if id != busy, let seconds = self.packed(id) { found.append(["id": id, "seconds": seconds]) }
            }
            // An .m4a that finished just as the app closed. The app ignores any it already knows.
            for name in names where name.hasSuffix(".m4a") && !name.hasSuffix(".part.m4a") {
                if let file = try? AVAudioFile(forReading: self.folder.appendingPathComponent(name)) {
                    found.append(["id": String(name.dropLast(4)), "seconds": Double(file.length) / file.fileFormat.sampleRate])
                }
            }
            call.resolve(["found": found])
        }
    }

    // MARK: - Small helpers for the reader

    /// Shows the phone's own dictionary, which works offline.
    @objc func define(_ call: CAPPluginCall) {
        guard let word = call.getString("word"), !word.isEmpty else { return call.reject("Missing word") }
        DispatchQueue.main.async {
            guard let host = self.bridge?.viewController else { return call.reject("Not ready") }
            host.present(UIReferenceLibraryViewController(term: word), animated: true)
            call.resolve()
        }
    }

    @objc func awake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            if self.recorder == nil { UIApplication.shared.isIdleTimerDisabled = on }
            call.resolve()
        }
    }

    // MARK: - Words

    @objc func transcribe(_ call: CAPPluginCall) {
        guard let id = safe(call.getString("id")) else { return call.reject("Missing id") }
        let hints = (call.getArray("hints") ?? []).compactMap { $0 as? String }
        let url = kept(id)
        Task {
            do { call.resolve(["text": try await Self.words(in: url, hints: hints)]) } catch { call.reject("Couldn’t make out the words: \(error.localizedDescription)", nil, error) }
        }
    }

    private static func words(in url: URL, hints: [String]) async throws -> String {
        let wanted = Locale.preferredLanguages.map(Locale.init(identifier:)) + [Locale.current, Locale(identifier: "en-US")]
        let context = AnalysisContext()
        context.contextualStrings = [.general: hints]
        if SpeechTranscriber.isAvailable {
            for locale in wanted {
                guard let match = await SpeechTranscriber.supportedLocale(equivalentTo: locale) else { continue }
                let module = SpeechTranscriber(locale: match, preset: .transcription)
                async let text = module.results.reduce(into: "") { $0 += String($1.text.characters) }
                try await run(module, url, context)
                return try await text
            }
        }
        for locale in wanted {
            guard let match = await DictationTranscriber.supportedLocale(equivalentTo: locale) else { continue }
            let module = DictationTranscriber(locale: match, preset: .longDictation)
            async let text = module.results.reduce(into: "") { $0 += String($1.text.characters) }
            try await run(module, url, context)
            return try await text
        }
        throw NSError(domain: "Voice", code: 4, userInfo: [NSLocalizedDescriptionKey: "This phone can’t turn speech into words in your language"])
    }

    private static func run(_ module: any SpeechModule, _ url: URL, _ context: AnalysisContext) async throws {
        // The first time, iOS downloads its own language files. The recording itself never leaves the phone.
        if let request = try await AssetInventory.assetInstallationRequest(supporting: [module]) { try await request.downloadAndInstall() }
        let analyzer = SpeechAnalyzer(modules: [module])
        try await analyzer.setContext(context)
        if let last = try await analyzer.analyzeSequence(from: try AVAudioFile(forReading: url)) {
            try await analyzer.finalizeAndFinish(through: last)
        } else {
            await analyzer.cancelAndFinishNow()
        }
    }
}
