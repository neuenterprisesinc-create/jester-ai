# Jester PDF skill for Claude

This plugin teaches Claude to use **Jester PDF** (Jester for short), a PDF editor for Windows, for PDF work on your own PC:
reading, finding, merging, splitting, extracting pages, compressing, exporting to Word, Excel, PowerPoint or text,
making scans searchable (OCR) and comparing two versions. With Jester’s AI tools connected, Claude can also fill
forms, retype words in place, add comments and mark redactions in the PDF open in Jester, each one an Undo step,
and nothing is saved over a PDF until you say so.

This plugin is a skill only: it contains no programs and starts nothing. Claude uses what is already on your PC.

## What you need

- Windows 10 or 11 and Jester PDF 0.18.0 or later: [download Jester PDF](https://jesterpdf.com/download.html) (free; some tools need Jester Pro).
- Claude Code on that PC (it runs Jester’s command line, `jester.cmd`, which comes with Jester).
- For changes in the open PDF, connect Jester’s tools: in Jester, Settings → AI apps → turn on “Let AI apps use
  Jester”, then press Connect to Claude Desktop, or in Claude Code run once:

```
claude mcp add jester -- "%LOCALAPPDATA%\Programs\jester\Jester.exe" --mcp
```

Or install the full plugin, which starts Jester’s tools by itself: `/plugin install jester-pdf --marketplace neuenterprisesinc-create/jester-ai`.

## Try it

- “What does the lease in my Documents folder say about the deposit? Give page numbers.”
- “Merge the invoices in my Downloads folder into one PDF called March invoices.pdf.”
- “This PDF is a scan. Make it searchable, then export it to Word.”
- “What changed between contract v1.pdf and contract v2.pdf?”

## What it runs and sends

The skill tells Claude to run Jester’s own command line, which makes new files next to yours and never changes or
writes over the PDFs it is given, or to use Jester’s tools if you connected them. Neither uploads your PDFs; Jester
works on your PC. What Claude reads from a PDF goes to Claude like anything else you share in the chat.

Help: https://jesterpdf.com/help/ai-apps-connect.html · Privacy: https://jesterpdf.com/privacy.html · Support: https://jesterpdf.com/support.html

The files in this folder are MIT-licensed (see LICENSE). Jester itself is proprietary software.
