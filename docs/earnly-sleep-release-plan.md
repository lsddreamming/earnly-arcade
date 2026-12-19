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
