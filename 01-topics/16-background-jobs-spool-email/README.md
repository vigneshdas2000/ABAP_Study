# 16 · Background Jobs, Spool, Email & Logs

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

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

## Interview Q&A (basics)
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

---

## Deep dive (5+ years)

### Job design for robustness
- **Idempotent and restartable**: a job can be rerun after failure without duplicates. Use status tables, check existence before create, and commit per unit of work.
- **Job chains**: steps within one job (sequential), "after job" start conditions, event-triggered jobs (`BP_EVENT_RAISE` from code, SM64), or a scheduler (SAP Job Scheduling Service, Redwood/Control-M at enterprise level) with dependencies and alerting.
- **Job class** (A high, B medium, C low) and target server/server group (load distribution). Background work processes are limited, so long jobs should not block the critical ones.
- **Periodic job clean-up**: standard housekeeping jobs (SAP_REORG_JOBS, SAP_REORG_SPOOL, SAP_REORG_ABAPDUMPS...), and custom log tables with retention.
- **S/4: Application Jobs** (Fiori app "Application Jobs") with job catalog entries and templates (`SAJC`/`SAJT`, or via ADT in ABAP Cloud with `IF_APJ_DT_EXEC_OBJECT` / `IF_APJ_RT_EXEC_OBJECT`). They let business users schedule them without SM36.

### Parallel processing patterns
```abap
" aRFC with resource check
CALL FUNCTION 'SPBT_INITIALIZE'
  EXPORTING group_name = 'parallel_generators'
  IMPORTING free_pbt_wps = lv_free
  EXCEPTIONS OTHERS = 1.

LOOP AT lt_packages INTO DATA(ls_pkg).
  DO.
    CALL FUNCTION 'Z_PROCESS_PACKAGE' STARTING NEW TASK |T{ sy-tabix }|
      DESTINATION IN GROUP 'parallel_generators'
      CALLING on_task_end ON END OF TASK
      EXPORTING it_keys = ls_pkg-keys
      EXCEPTIONS resource_failure = 1 system_failure = 2 communication_failure = 3.
    IF sy-subrc = 0. gv_sent += 1. EXIT.
    ELSEIF sy-subrc = 1. WAIT FOR ASYNCHRONOUS TASKS UNTIL gv_recv >= gv_sent UP TO 5 SECONDS.
    ELSE. " log and handle the error
      EXIT.
    ENDIF.
  ENDDO.
ENDLOOP.
WAIT FOR ASYNCHRONOUS TASKS UNTIL gv_recv >= gv_sent.

METHOD on_task_end.  " IMPORTING p_task
  RECEIVE RESULTS FROM FUNCTION 'Z_PROCESS_PACKAGE' IMPORTING et_log = DATA(lt_log)
    EXCEPTIONS OTHERS = 1.
  gv_recv += 1.
  APPEND LINES OF lt_log TO gt_log.
ENDMETHOD.
```
- Size packages so each task runs from seconds to a few minutes. The aRFC tasks run in **dialog work processes**, so they're subject to the dialog timeout (`rdisp/max_wprun_time`).
- Alternatives: `CL_ABAP_PARALLEL` (simpler API, 7.52+), the **bgRFC** for guaranteed async processing, and parallel background jobs per key range (simple, robust, visible in SM37).
- Watch for **lock contention**, **DB load**, and number range bottlenecks (buffered number ranges help).

### Spool & printing in depth
- Spool requests (TSP01) vs output requests. The **access method** of the output device (local L / front end F / remote S / mail), device types (SWIN, PDF1, ZPL for label printers), and **SAPLPD / SAPSprint** for Windows printing.
- Label printing (Zebra ZPL): SmartForms with a ZPL device type, or raw ZPL strings sent to the spool via a `RAW` device (common in warehouses).
- Spool retention and clean-up (RSPO1041), and size limits. Large spools are slow, so prefer PDFs via email or archiving.

### Email & communication in depth
- **SAPconnect** (SCOT): SMTP node, address types, conversion rules (e.g. SAPscript → PDF), send job **RSCONN01** (if not sending immediately), and **SOST** for status, resend and errors.
- Bulk mails: avoid one COMMIT per mail in huge loops if not needed, but each send request is persisted. Consider attachment sizes and mail server limits.
- **Email templates** (S/4: transaction SE80/Fiori "Maintain Email Templates", `CL_SMTG_EMAIL_API`) for formatted HTML mails with CDS-based placeholders.
- Inbound mail processing (SO50 exit rules, `IF_INBOUND_EXIT_BCS`), e.g. processing replies or approvals by email.

### Application log design
- An object/sub-object per process, an external number = business key (enables search in SLG1 by document), message contexts (`BAL_S_MSG-CONTEXT` with a custom structure, e.g. material/plant), problem class and level of detail for filtering, and log retention (`ALDATE_DEL` and the `DEL_BEFORE` flag), cleaned via SLG2.
- Display in your own UI: `BAL_DSP_LOG_DISPLAY` with a profile (popup, grid, tree), or the reusable component `CL_BAL_LOGOBJ`.
- **Background**: write the log at the end of each package (`BAL_DB_SAVE`), not once at the end (a crash loses everything).

## Senior interview Q&A
**Q: A nightly job that processes 2 million documents sometimes runs past the morning window. How would you redesign it?**
A: Measure where the time goes (SAT/ST05 on a sample). Optimise the SQL (pushdown, no SELECT in loop), split into packages processed in parallel (aRFC with SPBT_INITIALIZE, or several jobs by key range), make it restartable with a status table, process only deltas (change pointers or timestamps) instead of the full volume, and schedule with job dependencies and alerting.

**Q: aRFC tasks in parallel processing fail with timeouts. Why?**
A: aRFC tasks run in dialog work processes and are subject to the dialog runtime limit. Make the packages smaller, or switch to background job parallelisation or bgRFC.

**Q: How do you trigger a job when a file arrives or another system finishes?**
A: An event-based start condition: the other process raises an SAP background event (BP_EVENT_RAISE / sapevt executable from the OS), and the job is released "after event". Enterprise schedulers can also monitor files and start SAP jobs via XBP interfaces.

**Q: How do you make sure the business is informed when a background job fails?**
A: Job monitoring and alerting (Solution Manager / Cloud ALM job monitoring or the external scheduler), plus the program writing an SLG1 log and sending an error summary email (CL_BCS) at the end, with error records persisted for reprocessing.

**Q: How do business users schedule jobs in S/4 without SM36?**
A: Through Application Jobs: create a job catalog entry and a template for the report (or an ABAP Cloud class), assign it to a business catalog, and users schedule it in the Fiori Application Jobs app with their own parameters.

**Q: Why is my email stuck in SOST with status "waiting"?**
A: The send process (RSCONN01) isn't scheduled, or the SMTP node isn't active, or the address type isn't routed in SCOT. With "send immediately" it goes out at commit, otherwise only via the send job.
