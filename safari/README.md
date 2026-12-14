# QuietBlock for Safari on Mac

Build QuietBlock locally on your Mac. Xcode signs the app and its embedded Safari web extension with the same Apple Development identity. Safari keeps its own copy of the filters and site settings.

[Main guide](../README.md) · [Privacy policy](../PRIVACY.md) · [License and filter credits](../README.md#licensing)

## First build on a new Mac

1. Install Xcode and Node.js 22 or later. This project was tested with Xcode 27.2. From the repository root, run `node safari/package.mjs`. This creates `safari/WebExtension/` and `safari/QuietBlock-Safari.zip` from the bundled source and rules.
2. Open `safari/QuietBlock/QuietBlock.xcodeproj`. In **Xcode → Settings → Apple Accounts**, sign in and check your Personal Team.
3. Under **Signing & Capabilities**, choose the same team for the **QuietBlock** and **QuietBlock Extension** targets. Keep signing credentials on your Mac. Before committing Xcode changes, check that both `DEVELOPMENT_TEAM` entries in the staged project are empty.
4. Select the **QuietBlock** scheme and **My Mac**, then choose **Product → Run**. Enable the extension in Safari as described below.

If Xcode reports a bundle identifier conflict on a new installation, choose a unique app identifier and append `.Extension` to it for the extension target. Update `extensionBundleIdentifier` in [ViewController.swift](QuietBlock/QuietBlock/ViewController.swift) to match the extension target. For updates, keep the same identifiers and signing team.

## Signed installation

Keep the app in place. In **Safari → Settings → Extensions**, enable QuietBlock and give it access to the websites you want to filter. Leave **Allow unsigned extensions** off. The signed copy does not rely on that session setting. The ZIP is only for temporary testing.

If the identity expires or becomes unavailable, check **Xcode → Settings → Apple Accounts → Personal Team → Manage Certificates** and rebuild with a valid Apple Development identity. No App Store submission is needed for this local setup.

## Rebuild the signed app

Run these commands from the project directory containing `package.json` after configuring the signing team locally. Run `npm ci --ignore-scripts` once to install the development dependencies used by the tests.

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

Generate the test ZIP with `node safari/package.mjs` from the repository root. This option is useful for a short test without a signed app.

1. In Safari, open **Settings → Advanced** and enable **Show features for web developers** if needed.
2. Under **Settings → Developer**, choose **Add Temporary Extension** and select `QuietBlock-Safari.zip`. Safari may ask for authentication.
3. In **Settings → Extensions**, verify that QuietBlock is enabled. Grant website access where you want ad spaces hidden.
4. Reload [Wccftech](https://wccftech.com/) and try Pause and Resume from the extension popup. Site choices are local to Safari. The count and simulated request checks depend on the APIs available in Safari.

Safari removes a temporary extension when you quit Safari or after 24 hours, whichever comes first. See [Apple’s testing instructions](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension).

## Using the picker

With access to the current website, open **QuietBlock → Block an element** to preview and hide a banner. Use **Hidden elements → Restore** to remove a saved rule. Rules stay in Safari and apply to the exact hostname. See [picker instructions and limitations](../README.md#hide-an-element).

You can also press **B** while the QuietBlock popup is open. To restore an element from the keyboard, expand **Hidden elements** with **Space**, use **↓** and **↑** to focus a rule, then press **Space** on **Restore**.

The installation was tested on Wccftech and RaceFans. Version 1.1.0 adds rules for RaceFans ad slots and uses the site's optional **Skip for now** button on the ad-blocker notice. Pausing the site disables those rules and the automatic dismissal.
