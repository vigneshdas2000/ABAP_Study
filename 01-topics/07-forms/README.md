# 07 · Forms (SAPscript, SmartForms, Adobe Forms)

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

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

## Interview Q&A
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
