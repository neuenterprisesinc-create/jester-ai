---
name: jester-pdf
description: Use Jester PDF (Jester for short), the PDF editor on this Windows PC, to read, change and make PDFs. Use it whenever the person asks to read, fill, sign, highlight, edit, redact, merge, split, compress, convert, OCR, compare or export a PDF, instead of writing scripts or asking them to paste the PDF into chat.
---

# Working with PDFs through Jester PDF

Jester PDF (Jester for short) is a Windows PDF editor. Its MCP server (the `jester` tools) works on the PDFs open in Jester and on PDF files
in the folders the person allowed. Prefer it to Python PDF libraries: Jester keeps fonts and layout when it retypes
words, makes every change one Undo step, and never saves over a PDF until the person agrees.

## How to work

1. Start with `list_open_pdfs`. If the PDF isn't open, `open_pdf` with its full path (e.g. `C:\Users\…\Documents\lease.pdf`).
2. Read before you change: `get_pdf_info`, then `read_pages` (20 pages a call; it says where to go on) or `find_text`.
   For a scan (`get_pdf_info` reports scanned pages), run `recognize_text` first and work on the searchable copy.
3. Change the open PDF with the change tools (`edit_text`, `fill_form`, `highlight_text`, `add_note`,
   `organize_pages`, …). Each is one Undo step, and the person sees it in Jester at once.
4. Tell the person what you changed, then call `save` only if they want it saved: Jester asks them to confirm and keeps
   the old file in Versions.
5. Make new files with the new-file tools (`merge_pdfs`, `split_pdf`, `extract_pages`, `compress`, `export`,
   `convert_to_pdf`, `save_copy_as`). Give a full output path in an allowed folder; Jester never writes over a file,
   so it may add " (2)" to the name. The result says where the file went.

## Things to know

- Retyping text: `edit_text` needs the words exactly as they are in the PDF (check with `read_pages`). It changes the
  first match on the page unless `all_on_page` is true. `replace_text` (everywhere) is Jester Pro.
- Forms: `list_form_fields` for the exact names; `fill_form` with `{ "name": "value" }`, check boxes true/false.
- Redaction is two steps on purpose: `mark_for_redaction`, then `apply_redactions`, which asks the person.
- Signing with a certificate and passwords always happen in Jester's own windows; never ask for a password in chat.
- A tool answering "… is part of Jester Pro" means this copy is Jester Free. Nothing was changed. Tell the person once,
  with the price from the answer, and ask whether they want to buy it. They buy it themselves: "Buy Jester Pro…" in
  Jester's Upgrade screen opens the buying page in their browser, and Jester turns Pro on after they pay. Never pay,
  open a payment page, or ask for, read or type a licence key. If they buy, call `wait_for_pro` (again if it says "not yet"), then
  retry the tool. If they don't, carry on without it. Don't suggest workarounds that defeat the licence.
- `get_status` says whether this copy is Jester Free or Jester Pro.
- "outside the folders AI apps may use": ask the person to add the folder in Jester → Settings → AI apps, or to open the
  PDF in Jester.
- If the tools say AI apps are turned off, the person turns them on in Jester → Settings → AI apps.

## Command line (Claude Code, Codex)

Jester also has batch commands: `"%LOCALAPPDATA%\Programs\jester\resources\jester.cmd" help`. Examples:
`jester merge a.pdf b.pdf -o both.pdf`, `jester export a.pdf --to word -o a.docx`, `jester text a.pdf --pages 1-3`.
They never change input files, never write over a PDF, and refuse to overwrite other outputs unless `--replace` is given.
