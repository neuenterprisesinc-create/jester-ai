# Jester PDF for Claude (and other AI apps)

This plugin lets Claude use **Jester PDF** (Jester for short), a PDF editor for Windows, to read, fill, edit, sign, redact, merge, split,
compress, OCR, compare and convert PDFs on your own PC. Claude works on the PDFs you have open in Jester and on PDF
files in the folders you allow. Every change is one Undo step in Jester, and nothing is saved over a PDF until you
say so. Your PDFs are not uploaded by Jester; Claude reads only what it asks for.

## What you need

- Windows 10 or 11 and Jester 0.21.4 or later: [download Jester PDF](https://jesterpdf.com/download.html) (free; some tools need Jester Pro). On a Mac, see Platform support below.
- In Jester: Settings → AI apps → turn on “Let AI apps use Jester”. The first time Claude uses Jester, Jester asks you to allow it.
- Claude Code or Cowork with this plugin, or Claude Desktop (Jester → Settings → AI apps → Connect to Claude Desktop).

## Platform support

- **Windows 10 and 11:** this plugin starts the Jester PDF installed on your PC and connects Claude to it.
- **Mac (macOS 13 or later):** Jester PDF runs on a Mac, but this plugin’s connection starts Jester from the Windows
  install folder, so on a Mac it doesn’t connect. Connect from Jester instead: Settings → AI apps → Connect to Claude
  Desktop, which installs the Jester PDF extension in Claude Desktop. The skill in this plugin still loads.
- Phones and browsers: not connected to AI apps yet.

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

- `list_open_pdfs`: Identify which PDF the user means before reading or editing. Lists open PDFs with session document IDs, full paths, page counts, unsaved changes and the foreground tab.
- `list_allowed_files`: Discover local PDFs and subfolders in a user-authorized folder without opening or reading them. Omit folder to list allowed roots. Use next_offset for another results page.
- `get_status`: Read the installed Jester version, active Free or Pro licence and count of open PDFs. Use to check whether a requested professional feature is available.
- `wait_for_pro`: Check whether an existing Pro entitlement has become active. Returns when the existing entitlement is active or the timeout expires.
- `open_pdf`: Open an authorized local PDF in Jester, or show its existing tab, optionally at a page. Returns the session document ID. The person enters any document password inside Jester.
- `get_pdf_info`: Inspect a PDF before reading or editing: page count, title, author, form fields, signatures, comments, sampled scan detection and unsaved changes.
- `read_pages`: Read PDF text with numbered pages for questions, summaries, quotes or extracting facts. Use a narrow page range; at most 20 pages or about 40,000 characters per call. Does not extract text from scan images.
- `find_text`: Locate exact words or phrases in an open PDF, including clauses, names and dates. Returns page references and short excerpts; scope by page range and limit (default 50, max 200).
- `list_form_fields`: Inspect fillable PDF form fields before entering values: exact names, types, current values and pages.
- `list_comments`: Review document annotations and feedback: comments, highlights, text boxes and stamps with page references and author names.
- `check_signatures`: Inspect existing certificate-based PDF digital signatures: signer, signing time and evidence of changes since signing. Does not sign the document or establish legal validity.
- `get_page_picture`: Inspect one PDF page visually for layout, image or scan questions. Returns a PNG up to 1000 pixels wide. Use read_pages for text.

**Change the open PDF (one Undo step each, never saved by itself)**

- `go_to_page`: Show the requested page in an open PDF, without changing its content.
- `highlight_text`: Annotate matching words or phrases with a colored highlight, on one page or across an open PDF. This is not a redaction. Unsaved, one Undo step.
- `add_note`: Add a sticky-note comment to an open PDF page, optionally beside specified text. Unsaved, one Undo step.
- `edit_text`: Change actual PDF text in place on one page, for example a name, date, amount or wording; retain layout where possible. Find the exact original words first. Unsaved, one Undo step.
- `replace_text`: Find and replace matching text throughout an open PDF (Jester Pro). Unsaved, one Undo step; not a redaction.
- `fill_form`: Fill existing PDF form fields with user-provided values, including checkboxes. Discover exact field names with list_form_fields first. Unsaved, one Undo step.
- `mark_for_redaction`: Mark matching sensitive text for permanent removal (Jester Pro). Marks alone do not remove information; the person must review and apply redactions in Jester.
- `organize_pages`: Reorder, rotate or delete pages of an open PDF. Specify exactly one operation per call. Unsaved, one Undo step.
- `add_bates_numbers`: Apply sequential Bates identifiers to every page of one open PDF for legal or document-production workflows (Jester Pro). Set prefix, starting number, digits and position. Unsaved, one Undo step.
- `add_watermark`: Add a text watermark such as DRAFT or CONFIDENTIAL to selected or all pages (Jester Pro). Unsaved, one Undo step.
- `add_header_footer`: Add headers, footers or page numbers to selected or all pages; <<page>> and <<pages>> become page numbers. Unsaved, one Undo step.

**Make new files (never over an existing file)**

- `save_copy_as`: Create a separate local PDF containing the open document and its unsaved edits. Never overwrites another file or changes the original.
- `merge_pdfs`: Combine several authorized local PDFs into one new PDF in the supplied order. Pass file paths directly; reading their text is unnecessary.
- `split_pdf`: Split an authorized PDF into separate PDFs by page count or ranges. Specify exactly one of every or ranges. Creates new files without changing the original.
- `extract_pages`: Copy specified pages of a PDF into a new PDF, such as an exhibit or excerpt, without changing the source.
- `compress`: Reduce the file size of a PDF and create a new local copy without changing the original. Actual size reduction varies.
- `export`: Convert a PDF into a new Word (.docx), Excel (.xlsx), PowerPoint (.pptx) or plain text file. Results depend on document content and layout; use OCR for scanned text when needed.
- `convert_to_pdf`: Create one new PDF from local images, PDFs or supported documents in the supplied order. Supports Word, Excel, CSV and text files.
- `recognize_text`: Run English OCR on selected scanned PDF pages and make a new searchable PDF with a text layer. Use for scans without selectable text; recognition quality varies.
- `compare_pdfs`: Compare older and newer PDFs and generate a local blackline report showing additions, deletions and changes (Jester Pro). Supply the old and new paths in that order.

**Ask the person in Jester**

- `save`: Request the person’s approval in Jester to save open PDF changes over the original. Preserves the prior version; report a save only after confirmation.
- `apply_redactions`: Ask the person in Jester to review and apply previously marked redactions, permanently removing the marked content (Jester Pro). Do not claim completion until confirmed.
- `sign_with_certificate`: Start certificate-based digital signing using a Digital ID in Jester (Jester Pro). The person selects the certificate, places the signature and signs inside Jester; this tool does not sign on their behalf.
- `protect_with_password`: Open Jester’s password protection interface for a PDF. The person enters the password and chooses where to save the protected copy inside Jester; never request a password in chat.

## How it works and what it can reach

On Windows the plugin starts Jester’s embedded Node runtime with the installed MCP bridge (the readable bridge.js
source is also in this folder). After updating, reconnect from Jester’s AI apps settings and restart the AI app. The
bridge talks MCP with Claude on stdin/stdout and passes each tool call to the running Jester over a private named
pipe that only your Windows user can open, with a random token Jester keeps in your profile. Jester checks every call:
AI apps turned on, the app allowed by you, the file in an allowed folder (Documents, Desktop and Downloads unless you
change them in Settings → AI apps) or open in Jester, and Pro tools only on Jester
Pro. Saving, applying redactions, signing, passwords and comparing a redacted PDF always wait for you in Jester. The
AI light on Jester’s status bar shows when Claude is connected (green), working (pulsing blue) or waiting for your OK
(orange). No network access is used by the bridge or by these tools.

## Privacy Policy

Jester PDF’s full privacy policy: https://jesterpdf.com/privacy.html. For this plugin:

- **What it collects:** nothing about you. There is no account, no analytics and no tracking, and the bridge makes no
  internet connections.
- **How data is used and stored:** the bridge passes Claude’s tool calls to Jester on your computer and passes Jester’s
  answers back. Your PDFs stay on your computer, and Jester doesn’t upload them. The bridge keeps one small file per AI
  app in Jester’s settings folder with its last connection stage, the time and the version (no document data, file
  names or paths), and replaces it at each step.
- **Third-party sharing:** what Claude reads through Jester’s tools goes to Anthropic as part of your conversation,
  under Anthropic’s terms, like anything else you share with Claude. NeuEnterprises receives nothing from the plugin.
  Jester’s own internet use (update checks, the optional Pro licence check) is described in the full policy.
- **Retention:** the plugin keeps only that connection-stage file, until you remove Jester’s settings folder. How long
  Claude keeps your conversations is set by your Claude settings and Anthropic’s policies.
- **Contact:** support@jesterpdf.com (NeuEnterprises, Inc.).

AI apps: https://jesterpdf.com/ai-apps.html · Privacy: https://jesterpdf.com/privacy.html · Support: https://jesterpdf.com/support.html

The files in this repository are MIT-licensed (see LICENSE), except the Jester PDF name, logo and icon. Jester PDF
itself is proprietary software.
