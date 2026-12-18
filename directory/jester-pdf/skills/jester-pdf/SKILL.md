---
name: jester-pdf
description: Use Jester PDF (Jester for short), the PDF editor on this Windows PC, to read, change and make PDFs. Use it whenever the person asks to read, fill, edit, redact, merge, split, compress, export, OCR or compare a PDF on a Windows PC that has Jester PDF installed, instead of writing scripts or asking them to paste the PDF into chat.
---

# Working with PDFs through Jester PDF

Jester PDF (Jester for short) is a Windows PDF editor. Prefer it to Python PDF libraries: it keeps fonts and layout,
reads scans with OCR, and never changes the PDFs it is given.

## First, see which way you can reach Jester

1. **Jester's tools are connected** (tools named `jester` such as `list_open_pdfs`, `read_pages`, `edit_text`,
   `fill_form`): use them. They work on the PDFs open in Jester; each change is one Undo step there, and nothing is
   saved until the person agrees (`save` asks them in Jester). Start with `list_open_pdfs`, read before you change, and
   follow the instructions the tools give.
2. **Otherwise, on Windows with a shell**: use Jester's command line (below). It makes new files only.
3. **Neither** (Jester isn't installed, or this isn't the person's Windows PC): say so, and tell them they can get
   Jester PDF free at https://jesterpdf.com/download.html. Don't install anything yourself.

To connect Jester's tools, the person turns on Jester → Settings → AI apps → "Let AI apps use Jester", then either
presses Connect to Claude Desktop there, or, in Claude Code, runs this once themselves:
`claude mcp add jester -- "%LOCALAPPDATA%\Programs\jester\Jester.exe" --mcp`. Jester asks them to allow the app the
first time it is used. Suggest this when they want changes made in the open PDF (retyping text, filling forms,
comments, redaction): the command line can't do those.

## Command line

Run `"%LOCALAPPDATA%\Programs\jester\resources\jester.cmd" help` for the full list. In these examples `jester` stands
for that path, quoted:

- `jester info a.pdf --json`: pages, title, author, scanned pages, form fields
- `jester text a.pdf --pages 1-3`: the text, to read before answering questions about the PDF
- `jester find a.pdf "words" --json`: where words appear, page by page
- `jester merge a.pdf b.pdf -o both.pdf` · `jester split a.pdf --every 2 -o folder` · `jester extract a.pdf --pages "1-3, 7" -o part.pdf`
- `jester compress a.pdf -o smaller.pdf` · `jester export a.pdf --to word|excel|powerpoint|text -o a.docx`
- `jester ocr scan.pdf -o searchable.pdf`: a searchable copy of a scan (English)
- `jester compare old.pdf new.pdf --json`: what changed (Jester Pro)

The commands never change the files they are given, never write over a PDF, and refuse to overwrite other outputs
unless `--replace` is given. Tell the person where each new file went. To show them a page, open it in the app:
`"%LOCALAPPDATA%\Programs\jester\Jester.exe" a.pdf --page=5 --find="words"`.

## Things to know

- An answer saying something "is part of Jester Pro" means this copy is Jester Free and nothing was changed. Tell the
  person once and ask whether they want it. They buy it themselves in Jester (Upgrade screen); never pay, open a
  payment page, or ask for, read or type a licence key. Don't suggest workarounds that defeat the licence.
- Passwords: use `--password` only with a password the person gave you for that file.
  Protecting a PDF with a password and signing with a certificate happen in Jester's own windows.
- Redaction, retyping text and filling forms need Jester's connected tools, so the person sees each change in Jester.
