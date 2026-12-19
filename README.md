# Jester PDF for Claude (and other AI apps)

This plugin lets Claude use **Jester PDF** (Jester for short), a PDF editor for Windows, to read, fill, edit, sign, redact, merge, split,
compress, OCR, compare and convert PDFs on your own PC. Claude works on the PDFs you have open in Jester and on PDF
files in the folders you allow. Every change is one Undo step in Jester, and nothing is saved over a PDF until you
say so. Your PDFs are not uploaded by Jester; Claude reads only what it asks for.

## What you need

- Windows 10 or 11 and Jester 0.18.1 or later: [download Jester PDF](https://jesterpdf.com/download.html) (free; some tools need Jester Pro).
- In Jester: Settings → AI apps → turn on “Let AI apps use Jester”. The first time Claude uses Jester, Jester asks you to allow it.
- Claude Code or Cowork with this plugin, or Claude Desktop (Jester → Settings → AI apps → Connect to Claude Desktop).

## Install

In Claude Code:

```
/plugin install jester-pdf --marketplace neuenterprisesinc-create/jester-ai
```

On an older Claude Code, add the marketplace first: `/plugin marketplace add neuenterprisesinc-create/jester-ai`, then
`/plugin install jester-pdf@jester-pdf`.

## Try it

- “Read the lease open in Jester and list every date and amount, with page numbers.”
- “Fill the form in Jester with: name Alex Morgan, date today, and tick ‘I agree’. Then ask me to save it.”
- “Merge the invoices in my Downloads folder into one PDF called March invoices.pdf.”
- “This PDF is a scan. Make it searchable, then export it to Word.”
- “Change ‘Example Company, Inc.’ to ‘Example Company LLC’ on page 1.”

## Tools

**Read**

- `list_open_pdfs`: List the PDFs open in Jester: name, full path, page count, unsaved changes, and which one is in front.
- `get_status`: Jester’s version, whether this copy is Jester Free or Jester Pro, and how many PDFs are open.
- `wait_for_pro`: After a tool answered that it needs Jester Pro and the person said they will buy it: wait until Jester Pro is turned on, then retry that tool. Returns as soon as Pro is on, or "not yet" (call it again to keep waiting). Never buy or enter a key yourself.
- `open_pdf`: Open a PDF file in Jester (or bring it to the front if it is open), optionally at a page.
- `get_pdf_info`: Page count, title, author, whether pages are scanned (no text), whether it has form fields, signatures, comments or unsaved changes.
- `read_pages`: Return the text of a page range, at most 20 pages or about 40,000 characters a call, with a note on how to read more.
- `find_text`: Find words in a PDF and return each page with a short excerpt around the match (at most 200 matches).
- `list_form_fields`: List the form fields of a PDF: name, kind (text, check box, choice, signature), current value and page.
- `list_comments`: List the comments in a PDF: page, kind (note, highlight, text box, stamp…), author and text.
- `check_signatures`: Check the digital signatures in a PDF: who signed, when, and whether the document changed since.
- `get_page_picture`: A small picture of one page (PNG, up to 1000 pixels wide), for questions about layout. Prefer read_pages for text.

**Change the open PDF (one Undo step each, never saved by itself)**

- `go_to_page`: Show a page of an open PDF in Jester.
- `highlight_text`: Highlight every place some words appear (on one page, or every page when page is left out). One Undo step; saved only when the person presses Save.
- `add_note`: Add a sticky-note comment to a page, beside some words on it when given.
- `edit_text`: Retype words in place on one page, keeping the font and layout. Use for changing a name, date, amount or wording. One Undo step.
- `replace_text`: Replace words everywhere they appear in the PDF (Jester Pro). One Undo step; nothing is saved until the person presses Save.
- `fill_form`: Fill named form fields in an open PDF (names from list_form_fields). Check boxes take true or false. One Undo step.
- `mark_for_redaction`: Mark every place some words appear to be removed (Jester Pro). Nothing is removed until the person applies redactions in Jester.
- `organize_pages`: Rotate, delete or move pages of an open PDF. One Undo step; saved only when the person presses Save.
- `add_bates_numbers`: Add Bates numbers to every page (Jester Pro), with a prefix, start number and corner. One Undo step.
- `add_watermark`: Add a text watermark across every page, e.g. DRAFT or CONFIDENTIAL (Jester Pro). One Undo step.
- `add_header_footer`: Add header and/or footer text to pages (Jester Pro); <<page>> and <<pages>> become page numbers. One Undo step.

**Make new files (never over an existing file)**

- `save_copy_as`: Save an open PDF, with its unsaved changes, as a new file. The open PDF stays as it is.
- `merge_pdfs`: Combine PDFs into one new file, in the order given.
- `split_pdf`: Split a PDF into new files: every N pages, or by page ranges such as "1-3, 4-10". Give an open PDF or a path.
- `extract_pages`: Copy some pages of a PDF into a new PDF. Give an open PDF or a path.
- `compress`: Make a smaller copy of a PDF. Give an open PDF or a path.
- `export`: Save a PDF as a new Word (.docx), Excel (.xlsx), PowerPoint (.pptx) or text file. Give an open PDF or a path.
- `convert_to_pdf`: Make one PDF from pictures (JPG, PNG), or from a Word, Excel, CSV or text file (Office files: Jester Pro).
- `recognize_text`: Make a searchable copy of a scanned PDF with OCR (English), so its text can be found, copied and edited. Give an open PDF or a path.
- `compare_pdfs`: Compare two versions of a document and save a blackline report PDF listing what was added, deleted and changed (Jester Pro).

**Ask the person in Jester**

- `save`: Ask the person, in Jester, to save the changes made to an open PDF. Returns once they choose; a copy of the file as it was is kept in Versions.
- `apply_redactions`: Show the marked redactions in Jester and ask the person to apply them (Jester Pro). Returns whether they did.
- `sign_with_certificate`: Open Jester’s Sign with certificate tool on a page (Jester Pro); the person places the box, picks their Digital ID and signs.
- `protect_with_password`: Open Jester’s Protect with a password window; the person types the password there. A password is never passed through an AI app.

## How it works and what it can reach

The plugin starts `Jester.exe --mcp` (or `node bridge.js`, the same bridge as readable source in this folder). The
bridge talks MCP with Claude on stdin/stdout and passes each tool call to the running Jester over a private named
pipe that only your Windows user can open, with a random token Jester keeps in your profile. Jester checks every call:
AI apps turned on, the app allowed by you, the file in an allowed folder or open in Jester, and Pro tools only on Jester
Pro. Saving, applying redactions, signing and passwords always wait for you in Jester. No network access is used by
the bridge or by these tools.

Help: https://jesterpdf.com/help/ai-apps-connect.html · Privacy: https://jesterpdf.com/privacy.html · Support: https://jesterpdf.com/support.html

The files in this repository are MIT-licensed (see LICENSE). Jester itself is proprietary software.
