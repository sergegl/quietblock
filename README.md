# QuietBlock

QuietBlock blocks ad requests, closes empty ad spaces and lets you hide individual page elements in **Chrome, Edge and Safari on Mac**. Filtering happens in your browser with bundled rules. No account or analytics service is involved.

[Install](#install) · [Hide an element](#hide-an-element) · [Privacy](PRIVACY.md) · [Update filters](#update-filters) · [Licensing](#licensing)

<p>
  <a href="docs/images/picker.png"><img src="docs/images/picker.png" width="61%" alt="QuietBlock highlights a newsletter banner on a demo article. The toolbar offers Preview and Hide on this site."></a>
  <a href="docs/images/popup.png"><img src="docs/images/popup.png" width="35%" alt="The QuietBlock popup shows the saved newsletter rule under Hidden elements and a Restore button."></a>
</p>

*Select the newsletter banner with the picker, then restore it from the popup. Open either screenshot for a closer look.*

## Install

Choose **Code → Download ZIP** on GitHub and extract the archive, or clone the repository. Keep the folder in a permanent location.

### Chrome and Edge

The filters are already built. You can load the extension directly without installing Node.js.

1. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
2. Turn on **Developer mode**, then choose **Load unpacked**.
3. Select the **[QuietBlock](QuietBlock/)** subfolder that contains [manifest.json](QuietBlock/manifest.json).
4. Reload any open pages. Open **Extensions → QuietBlock** on a regular website and choose **Check rules** to verify the installation.

Repeat in each browser you use. Each profile keeps separate settings. To uninstall, choose **Remove** on the browser’s extensions page.

### Safari on macOS

Safari uses a Mac app with an embedded web extension. For a local build, install Node.js 22 or later and Xcode. See the [Safari guide](safari/README.md) for the tested setup, signing and temporary testing.

1. From the repository root, run `node safari/package.mjs` to generate the web resources.
2. Open [QuietBlock.xcodeproj](safari/QuietBlock/QuietBlock.xcodeproj/) in Xcode. Choose your signing team for both **QuietBlock** and **QuietBlock Extension**, then build and run the app.
3. In **Safari → Settings → Extensions**, enable QuietBlock, grant access to the websites you want to filter and reload those pages.

Keep the signed app installed. The generated ZIP is for [temporary testing](safari/README.md#temporary-test) and expires when Safari quits or after 24 hours.

## Hide an element

1. Open **QuietBlock → Block an element**. In Safari you can also press **B** with the popup open.
2. Click the item to preview the page without it. If a box remains, choose **Larger** to include its container. Choose **Smaller** to narrow the selection.
3. Use **Show** and **Preview** to compare. Choose **Move** if the toolbar covers the item. Press **Esc** to cancel.
4. Choose **Block & Hide** to hide the item and block future matching requests. Review the address in the toolbar first. Choose **Hide only** for a layout change that still allows downloads.
5. Select **Undo** immediately or return to the same site and open **QuietBlock → Hidden elements → Restore**. Both actions remove the saved choice and its associated network block. Reload to fetch content that was blocked.

The picker offers network blocking when it finds a single distinct image, frame, audio or video source. It skips shared sources, ambiguous containers and most URLs with query parameters. A recognized numeric cache parameter such as `?cb=123` may change between visits. Existing hidden elements stay **Hide only** until you restore and pick them again.

Layout rules match the exact hostname. Network rules match GET requests for the indicated address and resource type from that host and its subdomains, including the same resource elsewhere on the site. They cannot undo previous requests or cover unrelated tracking calls or rotating addresses. Reload other open tabs to pick up layout changes.

## Site controls

| Control | What it does |
| --- | --- |
| **Pause on this site** | Suspends filtering and saved element rules for the displayed host and its subdomains. Save unfinished work first because the page reloads. |
| **Resume blocking** | Removes the matching pause shown in the popup. If you paused a parent domain, resuming also affects its other subdomains. |
| **Check rules** | Checks the active filter lists and registered styles. Where supported, the browser also simulates sample requests locally. |
| **Blocked request count** | Shows matches in the current tab when the browser provides them. A single blocked script can prevent more requests, and retries can count more than once. |

## How filtering works

The browser applies packaged Manifest V3 network rules. QuietBlock groups compatible host rules and uses CSS to collapse common ad containers as pages load. The service worker registers styles at installation, startup and when you change site settings.

Wccftech and RaceFans have additional rules for ad spaces. On RaceFans, a script recognizes the optional **Support RaceFans** prompt and uses its **Skip for now** button. It leaves other dialogs alone and runs no timer while the page is idle. Pausing the site disables this behavior.

The compiler supports a subset of [EasyList](https://easylist.to/). It skips unsupported modifiers, regular expressions, pop-up rules, redirects and top-level blocking. Ads inside a video stream, sponsored articles and some native ads may remain. QuietBlock does not bypass paywalls.

The [privacy policy](PRIVACY.md) explains website access, permissions, what gets saved and how to remove it.

## Update filters

Updates are manual. With Node.js 22 or later, run these commands from the repository root. The first command installs the locked development dependencies.

```sh
npm ci --ignore-scripts
npm run update:filters -- --check
npm run update:filters
```

The check downloads EasyList, compiles it in a temporary directory and runs the tests without replacing the current rules. The last command repeats the checks and installs the updated files if they pass.

- **Chrome and Edge** — Click **Reload** on QuietBlock’s extension card in each browser, then reload open pages.
- **Safari** — [Regenerate the resources and rebuild the signed app](safari/README.md#rebuild-the-signed-app). The installed Safari app has its own copy of the rules.

## Development

After `npm ci --ignore-scripts`, run these commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run build` | Compile the saved filter list and site additions offline. |
| `npm test` | Check reproducibility, scope, allowed content, element selection, pause and recovery behavior. |
| `npm run check:site` | Fetch and parse the Wccftech homepage without executing its scripts. |
| `npm run check:site -- /path/to/homepage.html` | Run the same check against saved markup offline. |
| `npm run icons` | Regenerate PNGs from the SVG source. |
| `node safari/package.mjs` | Prepare the Safari web resources and temporary test ZIP on macOS. |

<details>
<summary>Browser checks for previous builds</summary>

**1.2.0** — On a local page with a linked promotion, Chrome and Safari kept the item hidden after a reload and restored it from **Hidden elements**. In Edge, **Larger** selected the enclosing banner and **Undo** restored it. The article stayed visible in all three browsers.

**1.0.0** — Chrome and Edge passed all ten built-in checks. On the Wccftech homepage, each showed five visible ad frames when paused and zero with blocking active. All 49 story entries remained visible. A Chrome article check also preserved the video embed and article body. Results can vary with the page and its ad inventory.

</details>

## Licensing

QuietBlock’s original code and documentation are available under the [MIT License](LICENSE). Include the MIT notice when redistributing the software.

The [EasyList snapshot](filters/easylist.txt) and the adapted filter data in `QuietBlock/rules/block.json`, `allow.json` and `exclusions.js` are covered separately by [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Credit **[The EasyList authors](https://easylist.to/)**, describe changes and retain the [filter notice](QuietBlock/rules/NOTICE.txt) when sharing the data. Share adaptations under the same or a compatible license. See [EasyList’s licensing terms](https://easylist.to/pages/licence.html).
