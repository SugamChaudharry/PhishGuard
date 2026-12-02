# Manual Test Checklist

- [ ] Load the unpacked `extension/` folder in Chrome.
- [ ] Load the unpacked `extension/` folder in Edge.
- [ ] Visit google.com and wikipedia.org; confirm a green badge.
- [ ] Visit `http://192.168.0.1/login/verify`; confirm it is not green.
- [ ] Switch tabs and confirm the badge follows the active tab.
- [ ] Disconnect from the internet and confirm local checking still works.
- [ ] Open DevTools for the extension service worker and confirm no external network requests.
- [ ] Open the popup and confirm URL, verdict, score, reasons, and footer.
