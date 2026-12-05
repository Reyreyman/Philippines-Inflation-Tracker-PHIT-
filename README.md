# Philippines Inflation Tracker (PHIT)

The extension is called **Peso Watch PH**.

A Microsoft Edge (and Chrome) extension that watches the warning signs of a big drop in the value of the Philippine peso: inflation, the dollar rate, the BSP policy rate, dollar reserves, oil and more. It turns them into one stress score from 0 to 100.

- **Toolbar badge:** the score is always on the icon. Green is Calm, orange is Watch, red is Warning, dark red is Crisis. Grey means the numbers are more than 14 days old.
- **Popup:** the score, level, four key numbers and the signs to watch.
- **New tab page:** the full dashboard, with charts, all ten warning signs, upcoming dates, past episodes and what to do at each level.
- **Price log:** write down what you really pay. It shows your own inflation, and it stays in your browser.
- **Notifications:** you get a message when the level goes up or down.

This is a thermometer, not a forecast, and not financial advice.

## Install in Edge

1. Download this repo (Code, then Download ZIP) and unzip it.
2. Open `edge://extensions`.
3. Turn on **Developer mode** (bottom left).
4. Click **Load unpacked** and pick the `extension` folder.
5. When Edge asks about the new tab page, choose **Keep changes**. If you choose "Change it back", Edge turns the extension off.
6. Pin the icon: click the puzzle piece in the toolbar, then the pin next to Peso Watch PH.

To update, replace the folder with the new one and click **Reload** on the extension's card.

## How the numbers stay fresh

`data.json` in this repo is the data feed. Every Monday morning (Manila time) a scheduled Claude task re-researches the numbers from PSA, BSP, EIA and news, updates `data.json`, and commits it here. The extension reads it from `raw.githubusercontent.com` every 6 hours. If the feed can't be reached, it uses the copy built into the extension.

`tools/make_feed.py` builds `data.json` from the separate JSON files the Claude dashboard uses.

## Files

- `extension/manifest.json`: extension settings (Manifest V3)
- `extension/background.js`: fetches the feed, sets the badge, sends notifications
- `extension/lib/score.js`: the stress score, worked out the same way as the Claude dashboard
- `extension/popup.*`: the toolbar popup
- `extension/dashboard.*`: the full dashboard and new tab page
- `extension/data/fallback.json`: the copy of the data built into the extension
- `extension/lib/d3.min.js`: the d3 chart library (ISC license, see `d3-LICENSE.txt`)
