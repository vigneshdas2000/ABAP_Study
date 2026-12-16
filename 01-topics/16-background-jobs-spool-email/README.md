# 16 · Background Jobs, Spool, Email & Logs

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

---

## 1. Background jobs
| T-code | Use |
|---|---|
| SM36 | Define a job: steps (program + variant), start condition (immediate, date/time, after job, after event, periodic) |
| SM37 | Monitor jobs: status, log, spool, cancel, debug (JDBG) |
| SM62 / SM64 | Define / raise background events |
| SM69 | External OS commands |

**Job statuses:** Scheduled → Released → Ready → Active → Finished / Cancelled.

### Scheduling from ABAP
```abap
DATA: lv_jobname  TYPE tbtcjob-jobname VALUE 'Z_NIGHTLY_SALES',
      lv_jobcount TYPE tbtcjob-jobcount.

CALL FUNCTION 'JOB_OPEN'
  EXPORTING jobname  = lv_jobname
  IMPORTING jobcount = lv_jobcount.

SUBMIT zdemo_sales_report_salv
  WITH p_vkorg = '1000'
  WITH s_erdat IN lt_range
  VIA JOB lv_jobname NUMBER lv_jobcount
  AND RETURN.

CALL FUNCTION 'JOB_CLOSE'
  EXPORTING jobname   = lv_jobname
            jobcount  = lv_jobcount
            strtimmed = 'X'.         " start immediately
```
Inside a program: `IF sy-batch = abap_true.` checks whether it's running in background.

### Background restrictions
- No SAPGUI interaction: no `GUI_UPLOAD`/`GUI_DOWNLOAD`, popups, or `cl_gui_*` controls.
- Use application server files (AL11, `OPEN DATASET`) and spool output.
- The list output (WRITE / ALV) goes to the **spool**.

## 2. SUBMIT
```abap
SUBMIT zreport WITH p_bukrs = '1000' AND RETURN.            " run and come back
SUBMIT zreport USING SELECTION-SET 'VARIANT1' AND RETURN.   " with a variant
SUBMIT zreport VIA SELECTION-SCREEN AND RETURN.             " show the selection screen
SUBMIT zreport WITH SELECTION-TABLE lt_rsparams AND RETURN. " dynamic params
SUBMIT zreport EXPORTING LIST TO MEMORY AND RETURN.          " capture output
" then LIST_FROM_MEMORY → LIST_TO_ASCI / WRITE_LIST
```
Without `AND RETURN`, the calling program ends.

## 3. Spool
- **SP01**: spool requests (output controller). **SP02**: own spool requests. **SPAD**: output devices.
- Convert a spool to PDF: report **RSTXPDFT4** or the FM `CONVERT_ABAPSPOOLJOB_2_PDF` (list) / `CONVERT_OTFSPOOLJOB_2_PDF` (SmartForm/SAPscript).
- Printing a list to spool from code: `NEW-PAGE PRINT ON ... PRINT OFF` or `GET_PRINT_PARAMETERS`.

## 4. Sending email (CL_BCS)
```abap
TRY.
    DATA(lo_send) = cl_bcs=>create_persistent( ).

    DATA(lt_body) = VALUE soli_tab( ( line = 'Hello,' )
                                    ( line = 'Please find the report attached.' ) ).
    DATA(lo_doc) = cl_document_bcs=>create_document(
                     i_type = 'RAW' i_text = lt_body i_subject = 'Daily sales report' ).

    " Attachment: lv_csv (string) → xstring → solix table
    DATA(lv_xstr) = cl_bcs_convert=>string_to_xstring( iv_string = lv_csv ).
    lo_doc->add_attachment( i_attachment_type    = 'CSV'
                            i_attachment_subject = 'Sales'
                            i_att_content_hex    = cl_bcs_convert=>xstring_to_solix( lv_xstr ) ).
    lo_send->set_document( lo_doc ).

    lo_send->add_recipient( cl_cam_address_bcs=>create_internet_address( 'user@company.com' ) ).
    lo_send->set_send_immediately( abap_true ).
    lo_send->send( ).
    COMMIT WORK.                                     " mail is sent only after commit!
  CATCH cx_bcs INTO DATA(lx_bcs).
    MESSAGE lx_bcs->get_text( ) TYPE 'E'.
ENDTRY.
```
Monitor in **SOST** (send status). Configure SMTP in **SCOT**.
The older FM is `SO_NEW_DOCUMENT_ATT_SEND_API1` (obsolete). Newer (7.53+) is `CL_BCS_MAIL_MESSAGE`.

## 5. Application log (SLG1)
```abap
DATA ls_log  TYPE bal_s_log.
DATA lv_hndl TYPE balloghndl.
ls_log = VALUE #( object = 'ZSALES' subobject = 'UPLOAD' extnumber = 'Run 001' ).
CALL FUNCTION 'BAL_LOG_CREATE'  EXPORTING i_s_log = ls_log IMPORTING e_log_handle = lv_hndl.
CALL FUNCTION 'BAL_LOG_MSG_ADD' EXPORTING i_log_handle = lv_hndl
                                          i_s_msg = VALUE bal_s_msg( msgty = 'E' msgid = 'ZMSG' msgno = '001' msgv1 = lv_matnr ).
CALL FUNCTION 'BAL_DB_SAVE'     EXPORTING i_t_log_handle = VALUE bal_t_logh( ( lv_hndl ) ).
```
Define the object/subobject in **SLG0**, and view in **SLG1**. You can display it immediately with `BAL_DSP_LOG_DISPLAY`.

## 6. Parallel processing (large volumes)
- aRFC: `CALL FUNCTION 'Z_PROCESS_PACKAGE' STARTING NEW TASK lv_task DESTINATION IN GROUP DEFAULT CALLING on_end ON END OF TASK`, plus `WAIT UNTIL`.
- Or split by key ranges and schedule several background jobs.
- Newer: the `CL_ABAP_PARALLEL` class / bgRFC / the application jobs framework (S/4).

---

## Interview Q&A
**Q: How do you schedule a report to run every night?**
A: SM36: create a job with a step (program + variant), a start condition of date/time, and periodic daily. Monitor in SM37. From code, use JOB_OPEN → SUBMIT ... VIA JOB → JOB_CLOSE.

**Q: Why does my report fail in background but work in foreground?**
A: Probably front-end interaction: GUI_UPLOAD/DOWNLOAD, popups, or GUI controls such as CL_GUI_ALV_GRID without a container fallback. Use application server files, check SY-BATCH, and use SALV/list output that goes to spool.

**Q: How do you send an email with an attachment from ABAP?**
A: CL_BCS: create a persistent send request, build the document with CL_DOCUMENT_BCS (body + add_attachment as SOLIX), add recipients via CL_CAM_ADDRESS_BCS, send, then COMMIT WORK. Check SOST.

**Q: Why isn't my email going out?**
A: Missing COMMIT WORK, the SMTP node not configured in SCOT, the send job (RSCONN01) not scheduled, or an invalid address. Check the status in SOST.

**Q: How do you call one report from another with selection values?**
A: SUBMIT ... WITH param = value / WITH SELECTION-TABLE / USING SELECTION-SET variant, with AND RETURN to come back. Use EXPORTING LIST TO MEMORY to capture its output.

**Q: How do you convert a spool to PDF?**
A: Report RSTXPDFT4, or the FMs CONVERT_ABAPSPOOLJOB_2_PDF (list spools) / CONVERT_OTFSPOOLJOB_2_PDF (form spools).
