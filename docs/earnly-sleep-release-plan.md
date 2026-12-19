# Earnly Sleep — initial gated preview

Owner goal: within Earnly Arcade app/site, free sleep tracking and unlimited sound recording/playback. No music library in this release.

## Implemented in this draft
- Responsive original Sleep page linked from Home; included by existing root-file native packaging.
- Explicit microphone consent, independent playable compressed 20-second recordings, event-only or all-audio capture, and local IndexedDB storage.
- Event label is relative loud sound only, not a validated snore/talking classifier.
- Guest timer/manual logs, night summaries, seven-session time trends, playback and deletion. Tracked interval is not measured sleep duration or sleep stages.
- Foreground-only recording: hidden/locked page stops and saves as interrupted; no promise of overnight lock-screen capture. Wake lock requested where supported.
- No third-party scripts, analytics, account sync, ad SDK, subscription or upload on the sleep screen. No audio/health data passed to any ads.
- Native microphone permission added to the build configuration for webview foreground validation, not a native background recorder.

## Release gates
1. Verify desktop/mobile browser flow including permissions denied, interrupted recording, storage full, multi-tab, playback and deletion using Playwright and real phones.
2. Native iOS AVAudioSession record category/background audio mode and a native disk-backed recorder, explicitly started/stopped by the user. Validate battery, thermal behavior, interruption/recovery, locked screen 8-hour recording and local file protection on physical iPhone. Use native file storage excluded from cloud backup. Browser never promises lock-screen recording.
3. Add on-device acoustic classification after labeled validation; no diagnosis. Apple Health integration only with opt-in, correct data-source attribution and accurate privacy disclosure.
4. Ads: separate non-personalized placement on non-sensitive navigation, after every third qualifying open, at most one per day initially. Never during microphone capture, playback or alarm; no audio or sleep data passed to ad/analytics SDK, no access gate, ad failure never blocks. Review privacy and SDK behavior before enabling.
5. Update privacy disclosures and App Store privacy metadata; submit existing app only by owner authorization after test. No public rollout while lock-screen and privacy gates are incomplete.

The initial preview does not implement ads, alarm, Apple Health, sleep staging, music or native background recording.

## Native background recorder prototype (added after first commit)
- A Capacitor bridge uses AVAudioRecorder with compressed 20-second files, local manifests, metering, and explicit start/stop. A short native timer rotates independent files and counters while the audio session is active.
- Native app files are in application support with file protection that permits locked-device recording after first unlock and excluded from backup. No network requests. Native files are exposed only for playback of known recorded IDs.
- The shared page uses this bridge when available, retains the foreground-only browser fallback otherwise, and reloads native status when returning to the screen. Manual and timer-only logs stay in IndexedDB.
- **Not built or validated on an iPhone yet.** Native duration, uninterrupted lock-screen recording and segment rotation, media-service interruptions, file access, battery, disk exhaustion, and App Review disclosures remain hard release gates. Stop on interruption; never quietly claim a stopped recorder is still running. Ads and snore classification remain unimplemented.
