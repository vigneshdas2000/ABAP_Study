# 07 · Forms (SAPscript, SmartForms, Adobe Forms)

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

---

## 1. Comparison
| | SAPscript | SmartForms | Adobe Forms |
|---|---|---|---|
| T-code | SE71 | SMARTFORMS | SFP |
| Client dependent | **Yes** (transport via SCC1 / RSTXSCRP) | No | No |
| Generates FM | No | Yes (`/1BCDWB/SF...`) | Yes |
| Main windows | Up to 99 | 1 per page | Content area / flowed subforms |
| Logic in form | No (all in driver program) | Yes (program lines, loops, conditions) | Yes (ABAP in interface + FormCalc/JavaScript) |
| Layout | Text-based | Graphical | Adobe LiveCycle Designer |
| Status | Legacy | Widely used | **SAP's strategic direction** (S/4 output management) |

## 2. SAPscript essentials
- Components: header, pages, windows (MAIN, VAR, CONST), page windows, paragraph/character formats.
- Driver program FMs: `OPEN_FORM` → `START_FORM` → `WRITE_FORM` (element, window) → `END_FORM` → `CLOSE_FORM`.
- Calling a subroutine from the form: `/: PERFORM get_addr IN PROGRAM zprog USING &VAR& CHANGING &OUT&`.
- Standard texts: **SO10**, included with `/: INCLUDE`.

## 3. SmartForms
**Structure:** Global settings (form attributes, **form interface**, **global definitions**: types, data, initialization, form routines) → pages → windows (main, secondary, copies, final) → nodes (text, table, loop, alternative, program lines, command, graphic, address).

**Driver program pattern**
```abap
DATA: lv_fm      TYPE rs38l_fnam,
      ls_ctrl    TYPE ssfctrlop,
      ls_outopt  TYPE ssfcompop.

CALL FUNCTION 'SSF_FUNCTION_MODULE_NAME'     " FM name differs per system!
  EXPORTING  formname = 'ZSF_INVOICE'
  IMPORTING  fm_name  = lv_fm
  EXCEPTIONS OTHERS   = 1.

ls_ctrl-no_dialog = 'X'.
ls_ctrl-preview   = 'X'.
ls_outopt-tddest  = 'LP01'.

CALL FUNCTION lv_fm
  EXPORTING
    control_parameters = ls_ctrl
    output_options     = ls_outopt
    user_settings      = space
    is_header          = ls_header
  TABLES
    it_items           = lt_items
  EXCEPTIONS
    OTHERS             = 1.
```
**Why SSF_FUNCTION_MODULE_NAME?** The generated FM name (`/1BCDWB/SF00000123`) differs between DEV, QAS and PRD, so you never hard-code it.

**Table vs template**: a *table* node has dynamic rows (header/main/footer areas, line types). A *template* has a fixed layout of cells.

**PDF / email**: get OTF (`ls_ctrl-getotf = 'X'`) → `CONVERT_OTF` to PDF → send with `CL_BCS`.

**Styles**: SMARTSTYLES (paragraph and character formats).

## 4. Adobe Forms (SFP)
- **Interface** (ABAP dictionary-based or XML) + **form** (context + layout in LiveCycle Designer).
- Requires **ADS** (Adobe Document Services) on the Java stack or a cloud service.
- Driver program: `FP_JOB_OPEN` → `FP_FUNCTION_MODULE_NAME` → call the generated FM → `FP_JOB_CLOSE`.
- Supports **interactive forms** (fillable PDFs), scripting in FormCalc/JavaScript.
- S/4HANA output management uses BRF+ for output determination and Adobe forms.

## 5. Output determination (NACE)
Application (V1 sales, V3 billing, ME purchasing…) → output type → driver program + form routine + form name. Processing log in the document → Extras → Output.

---

## Common pitfalls
- Hard-coding the SmartForm FM name.
- Forgetting SAPscript is client-dependent (it's not in the transport by default).
- Loops in the form doing DB selects: fetch everything in the driver program instead.
- Page overflow issues: the main window must be used for data that flows across pages.

## Interview Q&A (basics)
**Q: SAPscript vs SmartForms?**
A: SAPscript is client-dependent, text-based, allows multiple main windows, and all logic sits in the driver program. SmartForms are client-independent, graphical, generate an FM, allow one main window per page, and support logic inside the form.

**Q: Why use SSF_FUNCTION_MODULE_NAME?**
A: The generated function module name is system-specific, so you fetch it at runtime.

**Q: How do you send a SmartForm as a PDF email?**
A: Set control_parameters-getotf = 'X' and no_dialog = 'X', call the form, convert the OTF to PDF with CONVERT_OTF, convert to binary/xstring, then build and send the email with CL_BCS (attachment via CL_DOCUMENT_BCS).

**Q: How do you debug a SmartForm?**
A: Put a breakpoint in a Program Lines node (BREAK-POINT / BREAK username), or debug the generated FM. In SAPscript, use RSTXDBUG / Form → Activate debugger.

**Q: What's the difference between a table and a template in SmartForms?**
A: A table handles a variable number of rows (internal table data). A template is a fixed grid, e.g. an address block.

**Q: Where do you configure which form prints for a sales order?**
A: In NACE: the output type's processing routine (driver program, FORM routine, form name), plus condition records (VV11 etc.).

---

## Deep dive (5+ years)

### Output management architecture
- **ECC / classic: NAST-based output control (message control)**. Condition technique: output type → access sequence → condition records (e.g. VV11 for sales). It creates NAST entries, processed by **RSNAST00** or immediately; the processing routine is the program + FORM (`ENTRY` with `return_code` and `us_screen`). Medium: print (1), fax (2), EDI (6), email (5/external send), special function (8).
- **S/4HANA output management**: new framework, with determination via **BRF+** (decision tables per application object type), output request items (`APOC_D_OR_ITEM`), output channels (print, email, XML, IDoc), forms mostly **Adobe Forms with a gateway-based OData form data provider** (*form templates* uploaded via the "Maintain Form Templates" Fiori app), and email templates. Some apps (billing, purchasing) still allow switching back to NAST (an SPRO setting). A senior must know which framework their system uses per application.
- **Adobe Document Services (ADS)**: needs the Java stack/ADS or a cloud service (SAP Forms service by Adobe on BTP). Configuration problems (`FPCONNECT`, ADS user, SSL) are a frequent cause of "the form doesn't print".

### Forms performance & design rules
- All data fetched in the **driver program / interface** in one go. No SELECTs inside form loops. Pass prepared tables (headers, items, totals, texts).
- Texts: standard texts (SO10) or include texts (`READ_TEXT`) for multilingual content. Translation via SE63 (forms) and SO10 per language.
- Mass printing: batch output via RSNAST00 or output request jobs, spool per document vs collective spool, and the PDF size.
- **Barcodes, QR codes** (SE73 barcodes in SAPscript/SmartForms; native in Adobe), **logos** (SE78, BDS graphics), **fonts and Unicode** (e.g. Devanagari/Chinese need suitable device types: SWINCF / PDFUC / Adobe font settings).

### SmartForms details seniors get asked
- Page protection (protected block), page break (`Command` node: go to new page), conditional pages (copy windows, final window for totals that need the full page count, `&SFSY-FORMPAGES&`).
- **Totals and carry-forward**: calculate in the table's calculations tab or program lines, and show subtotals in the footer.
- Multiple forms in one spool: `control_parameters-no_open` / `no_close` across calls, so many documents go into one spool request.
- Debugging the generated FM: `/1BCDWB/SF*`, or a breakpoint in program lines.

### Adobe Forms details
- Interface types: **ABAP dictionary-based**, **XML schema-based** (for Gateway/S/4 output management), and **smart forms compatible**.
- The context maps interface data to the layout. Conditions and loops can be in the context.
- Scripting: FormCalc (simple) or JavaScript for dynamic visibility, totals and pagination.
- **Interactive forms** (fillable PDF, offline) with data extraction back into ABAP (`FP_*` via PDF object `CL_FP_PDF_OBJECT` / IF_FP_PDF_OBJECT).
- Output parameters: `getpdf = 'X'` to receive the PDF xstring (for email/archiving), and `fp_outputparams-nodialog`.

### Archiving & email of documents
- Archive output via **ArchiveLink** (`ARCHIV_CREATE_OUTGOING_WITH_OUT`, archive device), and link to the business object (OAC3 link tables).
- Email PDF via CL_BCS with the address from BP/customer master (ADR6), with fallback rules and SOST monitoring.

## Senior interview Q&A
**Q: An invoice output isn't printed for some billing documents. How do you troubleshoot?**
A: Check the output log in the document (VF03 → Output → processing log). Check whether the output was determined at all (condition records, access sequence, requirement routine), the NAST status (0 not processed, 1 OK, 2 error), whether the dispatch time is 1 (batch, so RSNAST00 needs to run) vs 4 (immediately), and printer/spool/ADS errors. In S/4, check the output request items and BRF+ determination in the Output Parameter Determination app.

**Q: How do you send 10,000 invoices as PDF emails at month-end efficiently?**
A: Process in a background job (RSNAST00 / output requests) with parallel processing. Generate the PDF via getpdf/getotf, send via CL_BCS with one commit per document or per package, and monitor SOST. Ensure no SELECTs in form loops and reuse the form FM name lookup.

**Q: How do you print several sales orders in a single spool request with a SmartForm?**
A: Call the form FM once per document, setting control_parameters-no_open = 'X' for all but the first and no_close = 'X' for all but the last.

**Q: What changes with S/4HANA output management?**
A: BRF+-based determination instead of NAST condition records (for supported applications), output requests, Adobe forms with gateway-based OData form data providers, email templates, and Fiori apps for monitoring. Custom fields need extension of the form data provider (CDS / OData extension).

**Q: Why might an Adobe form work in DEV but fail in QAS?**
A: ADS connection configuration differs (the FP_ADS destination in SM59, ADS user password, SSL certificates, a Java stack down). Test with FP_TEST_00 / FP_CHECK_DESTINATION_SERVICE.

**Q: How do you handle multilingual forms?**
A: Keep static texts as text modules / SO10 texts and translate them (SE63, SO10 per language). Pass the document language (customer language) to the form, and use language-dependent master data texts.
