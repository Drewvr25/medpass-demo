# MedPass client demonstration

This is a static, fictional shift at Oakwood Behavioral Health. Use only invented entries. Nothing is sent to a pharmacy, clinical system or care team. The staff and client scenarios are independent. Reloading a page resets its data. The simulation is unsuitable for patient care or clinical decisions.

## Start without installing anything

Unzip the source archive, keep the folder together and open `index.html` in Chrome. The checked-in `workflow.css` is the precompiled stylesheet for local use. For a smaller bundle, use the **MedPass-Offline** artifact from the latest successful Demo walkthrough run.

## Three-minute walkthrough

1. Select **Start demo pass**. Show that Maya’s two actions are locked. Try #5194 to demonstrate a mismatch, then select her sample band #4821, record both items and select **Next Due Resident**.
2. For Marcus, select band #5194. Select **Test Low BP Hold**, show the blocked action and select **Log hold & simulate alert**.
3. In the witness example, try an incorrect PIN, then enter the fictional PIN `1234`. Finish the entry and close the pass. Review the controlled count and audit log from the sidebar before leaving the page. Filter by **BLOCKED** to show the mismatch and use **Print filtered log** for a demo handoff.
4. Choose **MedPass** to return home, then **Explore the client app**. Test a reminder, record it and show the updated log. **Restart demo** restores the scenario.
5. Optionally show the QR label and integration previews. Both are illustrations. The demo does not authenticate to Epic, scan clinical labels or synchronize devices.

## Build and rehearse

Use Node 22 or newer. Run `npm install` and `npm test`. The test builds the site, opens it offline in Chromium and checks the main flows. Linux uses the packaged Chromium binary. Other systems use Chrome or the executable specified by CHROME_PATH.

For an offline presentation, run `npm run build`, keep the entire generated `dist` directory together and open `dist/index.html` in Chrome. Only serve the contents of `dist`. The build bundles styles and assets locally. No API keys or server are needed.

When introducing new utility classes, run `node build.cjs --refresh-css` and commit the refreshed stylesheet with the HTML.
