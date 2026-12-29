const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {execFileSync, spawnSync} = require('node:child_process');

const source = readFileSync(join(__dirname, '../native/EarnlyRealms.swift'), 'utf8');
const local = source.slice(source.indexOf('@objc func localReply'), source.indexOf('@objc func reminders'));
const reminders = source.slice(source.indexOf('@objc func reminders'), source.indexOf('@objc func companion'));
const swift = process.platform === 'darwin' ? 'xcrun' : 'swift';
const swiftAvailable = spawnSync(swift, process.platform === 'darwin' ? ['--find', 'swift'] : ['--version']).status === 0;

test('new methods are local to the bundled Mira page and preserve the private AR gate', () => {
  assert.match(source, /\["companion", "localReply", "reminders"\]/);
  assert.match(source, /bridge\?\.webView\?\.url/);
  assert.match(source, /url\.scheme == "capacitor" && url\.host == "localhost" && url\.port == nil/);
  assert.match(source, /url\.path == "\/mira\.html"/);
  for (const body of [local, reminders]) assert.match(body, /guard self\.inMira else/);
  const companion = source.slice(source.indexOf('@objc func companion'), source.indexOf('import SceneKit'));
  assert.match(companion, /EarnlyRealmsPreview"\) as\? Bool == true[\s\S]*?ARWorldTrackingConfiguration\.isSupported[\s\S]*?call\.reject[\s\S]*?AVCaptureDevice\.requestAccess/);
});

test('device chat uses a new bounded session, leaves private data outside instructions and falls back silently', () => {
  assert.match(local, /#if canImport\(FoundationModels\)[\s\S]*?#available\(iOS 26\.0, \*\)[\s\S]*?SystemLanguageModel\.default\.availability/);
  assert.match(local, /context\.utf16\.count <= 3600/);
  assert.match(local, /text\.utf16\.count <= 900/);
  assert.match(local, /let session = LanguageModelSession\(instructions:/);
  const instructions = local.split('instructions: """')[1].split('"""')[0];
  assert.doesNotMatch(instructions, /\\\(/);
  assert.match(local, /try\? await session\.respond\(to: prompt, options: options\)/);
  assert.match(local, /!Task\.isCancelled, self\.inMira, result\.content\.utf16\.count <= 700/);
  assert.match(local, /call\.resolve\(\["text": ""\]\)/);
  assert.doesNotMatch(local, /URLSession|UserDefaults|print\(|NSLog|conversation as/);
});

test('reminders replace one app-specific request, prompt only on explicit opt-in and never leak the chat', () => {
  assert.match(reminders, /previous\?\.cancel\(\)[\s\S]*?await previous\?\.value[\s\S]*?replaceCheckIn\(call\)/);
  assert.match(reminders, /removePendingNotificationRequests\(withIdentifiers: \[id\]\)[\s\S]*?getBool\("enabled"\) == true[\s\S]*?\.notDetermined:[\s\S]*?getBool\("request"\) == true,[\s\S]*?requestAuthorization/);
  assert.match(reminders, /24 \* 60 \* 60/);
  assert.match(reminders, /UNCalendarNotificationTrigger\(dateMatching: fields, repeats: false\)/);
  assert.match(reminders, /fire >= earliest,[\s\S]*?hours\.allows\(fire/);
  assert.match(reminders, /try await center\.add\(UNNotificationRequest\(identifier: id/);
  assert.doesNotMatch(reminders, /removeAll|getString\("(?:name|context|text|message|mood)"\)|userInfo|\.sound\s*=/);
});

test('native quiet hours handle overnight, daytime, bad input, rounding, elapsed time and DST',
  {skip: !swiftAvailable && 'Requires Swift Foundation'}, () => {
    const helper = source.match(/\/\/ BEGIN MIRA QUIET HOURS([\s\S]*?)\/\/ END MIRA QUIET HOURS/);
    assert.ok(helper);
    const swiftChecks = 'import Foundation\n' + helper[1] + `
func checkHours() {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "America/Chicago")!
    func time(_ month: Int, _ day: Int, _ hour: Int, _ minute: Int, _ second: Int = 0) -> Date {
        calendar.date(from: DateComponents(year: 2026, month: month, day: day, hour: hour, minute: minute, second: second))!
    }
    let night = MiraQuietHours(from: "22:00", to: "08:00")!
    let day = MiraQuietHours(from: "12:00", to: "14:30")!
    for bad in ["8:00", "24:00", "12:60", "08:00", "", "9:123", "11:1+"] {
        precondition(MiraQuietHours(from: bad, to: "08:00") == nil)
    }
    precondition(MiraQuietHours(from: nil, to: "08:00") == nil)
    precondition(night.allows(time(1, 1, 21, 59), calendar: calendar))
    precondition(!night.allows(time(1, 1, 22, 0), calendar: calendar))
    precondition(!night.allows(time(1, 1, 7, 59), calendar: calendar))
    precondition(night.allows(time(1, 1, 8, 0), calendar: calendar))
    precondition(night.nextAllowed(at: time(1, 1, 21, 59, 59), calendar: calendar) == time(1, 2, 8, 0))
    precondition(night.nextAllowed(at: time(1, 1, 8, 1, 1), calendar: calendar) == time(1, 1, 8, 2))
    precondition(day.nextAllowed(at: time(1, 1, 12, 0), calendar: calendar) == time(1, 1, 14, 30))
    precondition(day.nextAllowed(at: time(1, 1, 14, 30), calendar: calendar) == time(1, 1, 14, 30))
    // Spring-forward skips 02:30. The first real minute past the quiet period is 03:00.
    let gap = MiraQuietHours(from: "22:00", to: "02:30")!
    precondition(gap.nextAllowed(at: time(3, 7, 23, 30), calendar: calendar) == time(3, 8, 3, 0))
    for last in [time(3, 7, 8, 0), time(10, 31, 8, 0), time(11, 1, 0, 30)] {
        let fire = night.nextAllowed(at: last.addingTimeInterval(86400), calendar: calendar)!
        precondition(fire.timeIntervalSince(last) >= 86400 && night.allows(fire, calendar: calendar))
    }
}
checkHours()
print("Mira quiet hours passed")
`;
    const result = execFileSync(swift, process.platform === 'darwin' ? ['swift', '-'] : ['-'],
      {input: swiftChecks, encoding: 'utf8'});
    assert.match(result, /Mira quiet hours passed/);
  });
