# QuietBlock for Safari on Mac

QuietBlock for Safari is a private Mac development build. Xcode signs the app and its embedded Safari web extension with the same Apple Development identity. Chrome and Edge stay independent.

## First build on a new Mac

1. Install Xcode 27.2 or later and Node.js 22 or later. From the project root, run `npm ci --ignore-scripts` followed by `node safari/package.mjs`. This generates the web resources referenced by the Xcode project.
2. Open `safari/QuietBlock/QuietBlock.xcodeproj`. In **Xcode → Settings → Apple Accounts**, sign in and check your Personal Team. Keep signing credentials on the Mac.
3. Use **Signing & Capabilities** for both targets to choose your Personal Team. Keep the original bundle identifiers for updates. Leave the team ID out of commits.
4. Build and run the QuietBlock app once, then enable the extension in Safari.

## Signed installation

Keep the app in place. In **Safari → Settings → Extensions**, enable QuietBlock and give it access to the websites you want to filter. Leave **Allow unsigned extensions** off. The signed copy does not rely on that session setting. The ZIP is only for temporary testing.

If the identity expires or becomes unavailable, check **Xcode → Settings → Apple Accounts → Personal Team → Manage Certificates** and rebuild with a valid Apple Development identity. No App Store submission is needed for this local setup.

## Rebuild the signed app

Run these commands from the project directory containing `package.json` after configuring the signing team locally. Keep that selection when updating the app.

```sh
npm test
node safari/package.mjs
xcodebuild -project safari/QuietBlock/QuietBlock.xcodeproj -scheme QuietBlock \
  -configuration Release -destination 'platform=macOS' \
  -derivedDataPath "$HOME/Library/Developer/Xcode/DerivedData/QuietBlock-local" build
```

Verify the new app before replacing the installed copy. The app and extension should report the same Personal Team identifier and an Apple Development certificate. Keep a backup of the installed copy. After replacing it, launch the app once and open **QuietBlock → Check rules** in Safari.

```sh
app="$HOME/Library/Developer/Xcode/DerivedData/QuietBlock-local/Build/Products/Release/QuietBlock.app"
codesign --verify --deep --strict "$app"
codesign -dv --verbose=2 "$app"
codesign -dv --verbose=2 "$app/Contents/PlugIns/QuietBlock Extension.appex"
```

## Temporary test

1. In Safari, open **Settings → Advanced** and enable **Show features for web developers** if needed.
2. Under **Settings → Developer**, choose **Add Temporary Extension** and select `QuietBlock-Safari.zip`. Safari may ask for authentication.
3. In **Settings → Extensions**, verify that QuietBlock is enabled. Grant website access where you want ad spaces hidden.
4. Reload [Wccftech](https://wccftech.com/) and try Pause and Resume from the extension popup. Site choices are local to Safari. The count and simulated request checks depend on the APIs available in Safari.

Safari removes a temporary extension when you quit Safari or after 24 hours, whichever comes first. See [Apple’s testing instructions](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension).

## Using the picker

With access to the current website, open **QuietBlock → Block an element** to preview and hide a banner. Use **Hidden elements → Restore** to remove a saved rule. Rules stay in Safari and apply to the exact hostname. See [picker instructions and limitations](../README.md#hide-an-element).

You can also press **B** while the QuietBlock popup is open. To restore an element from the keyboard, expand **Hidden elements** with **Space**, use **↓** and **↑** to focus a rule, then press **Space** on **Restore**.

The installation was tested on Wccftech and RaceFans. Version 1.1.0 adds rules for RaceFans ad slots and uses the site's optional **Skip for now** button on the ad-blocker notice. Pausing the site disables those rules and the automatic dismissal.
