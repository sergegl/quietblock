# QuietBlock

QuietBlock filters ad requests locally in Chrome, Edge and Safari on macOS. You can pause filtering per site and pick individual page elements to hide.

For Safari, see the [Mac build and signing instructions](safari/README.md). The browser extension source lives in `QuietBlock/`. Run `node safari/package.mjs` to generate Safari’s resources and temporary test ZIP.

QuietBlock runs from the **QuietBlock** subfolder. Chrome and Edge load the same files and keep their own site settings. Keep the folder in place. To reinstall, open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`.

## Everyday use

- Reload any page that was already open before installation.
- Open **Extensions → QuietBlock** to see how many requests the browser reports as blocked in that tab. One blocked loader can prevent many later requests. The number can include retries and activity during navigation.
- **Pause on this site** reloads the page. The exception covers the displayed host and its subdomains in that browser until you choose **Resume blocking**. Save any unfinished edits before toggling.
- **Check rules** runs the browser's own matcher against sample requests without connecting to the sample sites. It verifies the default rules and registered styles. A paused site still has a separate override.
- To uninstall, use **Remove** in each browser's extensions manager. Any previous blocker remains a separate extension.

## Hide an element

1. Open **QuietBlock → Block an element** on a web page where blocking is active. Point at an item and click to preview the page with it hidden.
2. Use **Larger** to include the surrounding box or **Smaller** to go back. **Show** and **Preview** let you compare. Use **Move** if the toolbar is in the way. Press **Esc** to cancel.
3. Choose **Hide on this site**. Use **Undo** straight away, or open **QuietBlock → Hidden elements → Restore** on the same hostname later.

Each rule hides matching elements on all pages of the exact hostname in this browser profile. For example, a rule on `www.example.com` leaves `store.example.com` alone. Reload other open tabs to pick up the first rule. Pausing a site suspends its rules and keeps them for later.

The picker changes the page layout. A hidden resource can still download, and a page may still lock scrolling behind a dialog. Embedded frames are selected as a unit. If QuietBlock cannot identify an item uniquely, try a surrounding box. Recheck a rule if the site changes its layout or reuses the same selector for other content.

## Design and permissions

Chromium applies packaged Manifest V3 network rules. The compiler combines host lists where the action and restrictions match. CSS hides common ad containers at document start. Wccftech and RaceFans have additional site-specific styles.

On `racefans.net` and `www.racefans.net`, a local script uses the site's **Skip for now** button when the optional **Support RaceFans** ad-blocker prompt appears. It checks when a panel opens, scrolling changes or the page returns to view. No timer runs while the page is idle. It leaves other dialogs, privacy settings and the site's support links alone. **Pause on this site** also disables this behavior.

- `declarativeNetRequest` blocks ad resources, honors compatible exceptions, and stores pauses as a local dynamic rule.
- `scripting` and access to HTTP and HTTPS sites let the extension apply styles and the RaceFans script, open the picker on demand and exclude paused hosts. A small script applies saved selectors automatically only on hosts with custom rules.
- `storage` saves hostnames and CSS selectors in the browser's local extension storage. The picker uses element names, IDs, classes and positions. It does not save page text, form values or links. Rules do not sync between browsers.
- `activeTab` enables the current tab's matched-rule count when you open the popup. The extension does not record page URLs, send telemetry, or retrieve remote code. Site exceptions persist in the browser.
- The service worker runs at installation, startup, and when you change a site setting. The popup queries counts only while open.

The filter compiler uses a subset of [EasyList](https://easylist.to/). It skips unsupported modifiers, regular expressions, pop-up rules, redirects, and top-level blocking. CSS coverage is deliberately selective. Ads served inside the same media stream as the program, sponsored articles and some native ads may remain. The extension does not attempt to bypass paywalls. See [filter credits and license](QuietBlock/rules/NOTICE.txt).

## Refresh filters

Updates are manual. From this directory, run the following with Node.js 22 or later. On a fresh checkout, first install the locked development dependencies with `npm ci --ignore-scripts`.

```sh
npm run update:filters
```

The updater downloads EasyList data, builds rules in a temporary directory and runs the tests before replacing the packaged filters. Use `npm run update:filters -- --check` for a dry run. If the list changes, click **Reload** on QuietBlock in both browsers' extension managers and reload open pages.

## Development

| Command | Purpose |
| --- | --- |
| `npm run build` | Compile the saved list and site additions without network access. |
| `npm test` | Check reproducibility, scope, allowed content, element selection, pause and recovery behavior. |
| `npm run check:site` | Fetch and parse the Wccftech homepage without executing its scripts. |
| `npm run check:site -- /path/to/homepage.html` | Run the same check on saved markup. |
| `npm run icons` | Regenerate PNGs from the SVG source. |

## Browser verification for version 1.2.0

The picker was tested in Chrome, Edge and Safari on a local page with a linked promotion inside a banner. Chrome and Safari kept the selected item hidden after a reload and restored it from **Hidden elements**. In Edge, selecting **Larger** picked the enclosing banner and **Undo** brought it back. The article remained visible throughout.

## Browser verification for version 1.0.0

On the Wccftech homepage, both browsers passed all ten built-in checks. In a live comparison, each browser showed five visible ad frames when paused and zero when blocking was active. All 49 story entries were visible in both states. A Chrome article check also found a visible video embed and article body. These observations describe the tested pages and can vary with ad inventory and site changes.
