# QuietBlock privacy policy

Effective December 14, 2026 · Chrome, Edge and Safari on macOS

QuietBlock filters requests in your browser. It has no account system, analytics, advertising service or telemetry. It does not send your browsing activity, page contents or saved rules to the developer or sell personal data.

## What QuietBlock uses

| Feature | What happens in your browser | What QuietBlock saves |
| --- | --- | --- |
| Network filtering | The browser compares requests against the packaged rules. | QuietBlock keeps no log of visited URLs or blocked requests. |
| Site controls | When you open the popup, QuietBlock reads the active tab’s URL to identify the site. It asks the browser for rule matches when supported. | The popup does not save the URL or the count. |
| Pause on this site | The browser makes an exception for the selected host and its subdomains. | The hostname in a local browser rule and in exclusions for the extension’s page scripts and styles. |
| Block an element | The picker examines the structure of the page and previews the item you select. | When you save, the exact hostname and a CSS selector in local extension storage. The extension also registers that hostname so the browser can reapply your choices. |
| Block & Hide | The picker checks the selected resource and looks for other elements using that address. | The browser also saves the displayed resource origin, path, type and any supported cache parameter name in local storage and a dynamic blocking rule. The numeric cache value is discarded. |

A CSS selector describes an element using tag names, IDs, classes and positions. For example, `aside.newsletter` identifies a newsletter box. The picker does not save page text, form entries or link destinations. Sites can put identifiers in hostnames, IDs and classes, so your saved rules may reveal which sites or page features you use.

## Why the extension asks for permissions

- **Website access and scripting** let QuietBlock apply styles to HTTP and HTTPS pages, run the picker when requested and hide saved elements. A site-specific script reads parts of an optional RaceFans prompt and activates **Skip for now** when it recognizes the prompt. The site can observe that action just as it can observe a manual click.
- **Declarative network request rules** let the browser block matching requests and apply your site exceptions.
- **Active tab access** lets the popup work with the current site and display a request count where supported.
- **Storage** lets the browser remember your hidden elements between visits.

## How to review or delete settings

Site choices stay in the browser profile where you made them. QuietBlock does not sync them across browsers or devices. They persist across restarts until you remove them or the browser clears the extension’s data.

- On a paused site, choose **Resume blocking** to remove the pause for the host shown in the popup and its subdomains. Pausing keeps your hidden elements.
- On the exact hostname where you saved a rule, open **Hidden elements → Restore** to delete it. You can also use **Undo** immediately after saving. A network rule remains until the last element that uses it is restored. The rule can affect matching requests from that host and its subdomains. Resource paths can contain identifiers, so review the displayed address before saving.
- Use your browser’s extension settings to restrict website access, disable QuietBlock or remove it. Disabling the extension can leave saved settings in place.

## Network connections

The installed extension uses bundled filters. **Check rules** runs locally. Websites you visit can still make requests that the browser allows, and hiding an element does not necessarily stop it from downloading.

The repository includes optional command-line tools. Running `npm run update:filters`, including its check mode, downloads the list from [EasyList](https://easylist.to/easylist/easylist.txt). Running `npm run check:site` without a local file requests the [Wccftech homepage](https://wccftech.com/). These sites receive ordinary web request information such as your IP address. Neither tool reads your browser profile or saved rules.

## Questions

Open a [GitHub issue](https://github.com/sergegl/quietblock/issues) for questions about this policy. Use a sample hostname and remove personal information from screenshots or examples before sharing them.

[Back to QuietBlock](README.md)
