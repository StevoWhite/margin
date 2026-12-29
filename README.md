# Margin

A Chrome extension for highlighting web pages and PDFs, adding notes, and jumping back to any saved passage.

This is version 0.6.6, an earlier version shared so you can read how it works. The current version is in private beta.

## What it does

- Highlights text on web pages and PDFs in several colors, with notes
- Finds your highlights again when you come back, even if the page has changed
- Opens PDFs in its own reader
- Keeps everything in a library you can search, sort and put in folders
- Creates citations in MLA, APA and Chicago style
- Works on your own device with no account. Backups are a file you control

## The hard problem: putting a highlight back

A web page can change between visits, so remembering a highlight's position isn't enough. Margin saves the passage, up to 70 characters on each side of it, and where it was.

On return, it tries the exact position first. If that fails, it finds every copy of the passage and scores each one:

- 10 points if the text before it matches
- 10 points if the text after it matches
- a small penalty for being far from the original spot

The best score wins. If the passage is gone, Margin doesn't mark anything, because highlighting the wrong words is worse than highlighting none. See `fallbackRange()` in `content.js`.

## Decisions behind it

**Local first.** Your notes work without an account or a server. An account is optional, and it asks for permission only when you use it.

**The page is never edited.** Highlights are drawn with the browser's CSS Custom Highlight API, so Margin doesn't add tags inside the page's own text.

**A PDF is known by its contents.** Margin takes a SHA-256 fingerprint of each file it opens.

**Pages aren't trusted.** Account commands are accepted only from Margin's own pages, never from a website.

## Where to look

| File | Job |
|---|---|
| `content.js` | Selecting, saving, finding and drawing highlights on a page |
| `background.js` | Storage, folders, backups and messages between the parts |
| `popup.js` | The library you open from the toolbar |
| `pdf-viewer/viewer.mjs` | The PDF reader |
| `group-service.js`, `groups-ui.js` | Sharing passages with a group |
| `account-service.js` | Optional email sign-in |

## Try it

1. Download this project and unzip it.
2. Open `chrome://extensions` and turn on Developer mode.
3. Choose **Load unpacked** and pick the folder.

Online accounts are turned off in this copy because `account-config.json` is blank. Opening PDFs automatically needs Chrome 151 or later. Some Chinese, Japanese and Korean PDFs also need the `cmaps` folder from PDF.js 5.4.394, which isn't included here. It goes in `pdf-viewer`.

## How I built it

I came up with the product, decided how it should behave, and set the priorities above. I worked like a lead with a developer: I gave AI coding tools clear direction, they wrote much of the code, and I tested the results in the browser and decided what to change.

## Credits and license

The PDF reader uses Mozilla's PDF.js, under its own license in `pdf-viewer/PDFJS-LICENSE.txt`. The Margin code is shared for reading and evaluation. All other rights are reserved.
