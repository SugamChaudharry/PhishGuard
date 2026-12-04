# PhishGuard Architecture

PhishGuard analyzes HTTP(S) URLs locally using two independent layers:

1. Exact SHA-256 matches against a bundled local phishing indicator database.
2. A StandardScaler plus LogisticRegression model exported to the browser.

Navigation events run in the Manifest V3 service worker. The decision engine
gives confirmed IOC matches priority over model warnings and user trust
preferences. Tranco popularity and allowlists do not bypass ML analysis.

The browser does not inspect page content or send the visited URL to a server.
