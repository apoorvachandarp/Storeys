#!/bin/zsh
# Double-click to rebuild Storeys from the latest code and reinstall it on the iPhone.
# Signing is renewed each time, so the free 7-day limit starts again.
# It installs over the existing app, so books and moments are kept. It never uninstalls.

export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
setopt pipefail

HERE="${0:A:h}"
APP="$HERE/app"
# Your iPhone's identifier, kept out of git. Find it with: xcrun devicectl list devices
PHONE="${READER_PHONE:-$(cat "$HERE/.phone-id" 2>/dev/null)}"
BUNDLE="dev.eveningstreet.reader"
CONFIG="${READER_CONFIG:-Debug}"
WORK="$HOME/Library/Caches/minimal-reader-refresh"
PROFILES="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
HELD="$WORK/old-profiles"
LOG="$WORK/log.txt"
BUILT="$WORK/build/Build/Products/$CONFIG-iphoneos/App.app"

mkdir -p "$WORK" "$HELD"
: > "$LOG"

finish() { [[ -t 0 ]] && { print; read -sk "?Press any key to close."; print; }; exit $1; }
fail() {
  # Put the old signing profile back, unless a new one has replaced it.
  for f in "$HELD"/*.mobileprovision(N); do mv -n "$f" "$PROFILES/"; done
  print "\n✗ $1\n"
  print "Last lines of the log ($LOG):"
  tail -15 "$LOG"
  finish 1
}
field() { security cms -D -i "$1" 2>/dev/null | plutil -extract "$2" raw -o - - 2>/dev/null; }

print "Refreshing Storeys on your iPhone\n"

[[ -n $PHONE ]] || fail "Put your iPhone's identifier in $HERE/.phone-id first. Find it with: xcrun devicectl list devices"

print "1/5  Looking for the iPhone (keep it unlocked)..."
found=""
# lockState needs a live connection; "info details" answers from memory even when the phone is away.
for try in 1 2 3; do
  if xcrun devicectl device info lockState --device "$PHONE" --timeout 10 >>"$LOG" 2>&1; then found=1; break; fi
  sleep 3
done
[[ -n $found ]] || fail "Can't reach the iPhone. Unlock it and connect the cable, or join the same Wi-Fi, then try again."

print "2/5  Checking the code..."
cd "$APP" || fail "The project folder is missing: $APP"
npm test >>"$LOG" 2>&1 || fail "A test failed, so nothing was installed."

print "3/5  Building the latest version..."
npm run ios >>"$LOG" 2>&1 || fail "The app didn't build, so nothing was installed."

print "4/5  Renewing the signing (can take a few minutes)..."
# Xcode reuses a profile until it expires. Setting it aside makes Xcode fetch a new one.
rm -f "$HELD"/*.mobileprovision(N)
for f in "$PROFILES"/*.mobileprovision(N); do
  [[ "$(field "$f" Name)" == *": $BUNDLE" ]] && mv "$f" "$HELD/"
done
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration "$CONFIG" \
  -destination "generic/platform=iOS" -derivedDataPath "$WORK/build" \
  -allowProvisioningUpdates build >>"$LOG" 2>&1 \
  || fail "Signing or building failed. Check the internet connection, and that Xcode > Settings > Accounts is signed in."
expires="$(field "$BUILT/embedded.mobileprovision" ExpirationDate)"
[[ -n $expires ]] || fail "The built app has no signing date, so it wasn't installed."
rm -f "$HELD"/*.mobileprovision(N)  # The new profile works, so the old one is no longer needed.

print "5/5  Installing..."
xcrun devicectl device install app --device "$PHONE" "$BUILT" >>"$LOG" 2>&1 \
  || fail "The install failed. Unlock the iPhone and try again."

until_local="$(date -j -f "%Y-%m-%dT%H:%M:%SZ %z" "$expires +0000" "+%A %d %B, %H:%M" 2>/dev/null)"
print "\n✓ Done. Storeys works until ${until_local:-$expires}."
finish 0
