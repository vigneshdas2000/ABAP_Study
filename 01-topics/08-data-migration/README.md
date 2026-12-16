# 08 · Data Migration (BDC, LSMW, BAPI, Migration Cockpit)

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

Uploading legacy or bulk data into SAP is the **"C" (Conversions) in RICEF**.

---

## 1. BDC (Batch Data Communication)
It simulates screen input from a recording (**SHDB**). It's driven by the BDCDATA table (program, dynpro, dynbegin, fnam, fval).

```abap
DATA: lt_bdc TYPE TABLE OF bdcdata,
      lt_msg TYPE TABLE OF bdcmsgcoll.

PERFORM bdc_dynpro USING 'SAPMM03M' '0060'.
PERFORM bdc_field  USING 'RMMG1-MATNR' ls_data-matnr.
PERFORM bdc_field  USING 'BDC_OKCODE'  '/00'.
" ...

CALL TRANSACTION 'MM02' USING lt_bdc
     MODE   'N'          " A = all screens, E = errors only, N = no display
     UPDATE 'S'          " S = synchronous, A = asynchronous, L = local
     MESSAGES INTO lt_msg.

FORM bdc_dynpro USING p_prog p_dynpro.
  APPEND VALUE #( program = p_prog dynpro = p_dynpro dynbegin = 'X' ) TO lt_bdc.
ENDFORM.
FORM bdc_field USING p_fnam p_fval.
  APPEND VALUE #( fnam = p_fnam fval = p_fval ) TO lt_bdc.
ENDFORM.
```

### Call transaction vs session method
| | Call Transaction | Session Method |
|---|---|---|
| Processing | Synchronous, immediate | Asynchronous, processed later in **SM35** |
| Speed | Faster | Slower |
| Error handling | Manual (BDCMSGCOLL → `FORMAT_MESSAGE`) | Automatic log, errors can be reprocessed |
| DB update | Sync or async | Synchronous |
| FMs | `CALL TRANSACTION` | `BDC_OPEN_GROUP` → `BDC_INSERT` → `BDC_CLOSE_GROUP` |
| Multiple transactions | One per call | Many in one session |

**Typical approach:** call transaction first, and push failed records into a session for reprocessing.

**Weakness of BDC:** it depends on screens, so it breaks when screens or field layouts change (and with Fiori-only apps).

## 2. File upload
```abap
CALL FUNCTION 'GUI_UPLOAD'          " presentation server (desktop)
  EXPORTING filename = lv_file filetype = 'ASC' has_field_separator = 'X'
  TABLES    data_tab = lt_raw.

" Excel
CALL FUNCTION 'TEXT_CONVERT_XLS_TO_SAP'
  EXPORTING i_tab_raw_data = lt_raw i_filename = p_file i_line_header = 'X'
  TABLES    i_tab_converted_data = lt_data.

" Application server
OPEN DATASET lv_path FOR INPUT IN TEXT MODE ENCODING DEFAULT.
DO.
  READ DATASET lv_path INTO lv_line.
  IF sy-subrc <> 0. EXIT. ENDIF.
ENDDO.
CLOSE DATASET lv_path.
```
`GUI_UPLOAD` **doesn't work in background jobs** (there's no SAPGUI). Use the application server (AL11) for batch jobs.
F4 for a file path: `F4_FILENAME` or `cl_gui_frontend_services=>file_open_dialog`.

## 3. BAPI
BAPIs are RFC-enabled FMs exposed as methods of business objects (**BAPI explorer: BAPI** transaction, BOR: SWO1).

```abap
CALL FUNCTION 'BAPI_SALESORDER_CREATEFROMDAT2'
  EXPORTING order_header_in = ls_header
  IMPORTING salesdocument   = lv_vbeln
  TABLES    return          = lt_return
            order_items_in  = lt_items
            order_partners  = lt_partners.

IF line_exists( lt_return[ type = 'E' ] ) OR line_exists( lt_return[ type = 'A' ] ).
  CALL FUNCTION 'BAPI_TRANSACTION_ROLLBACK'.
ELSE.
  CALL FUNCTION 'BAPI_TRANSACTION_COMMIT' EXPORTING wait = 'X'.
ENDIF.
```
**BAPI rules:** no COMMIT inside (the caller commits), no screen output, errors come back in the **RETURN** parameter (BAPIRET2), and many BAPIs use **X-structures** (e.g. `HEADERX`) to flag which fields to update.

Common BAPIs: `BAPI_MATERIAL_SAVEDATA`, `BAPI_PO_CREATE1`, `BAPI_SALESORDER_CREATEFROMDAT2`, `BAPI_ACC_DOCUMENT_POST`, `BAPI_GOODSMVT_CREATE`, `BAPI_CUSTOMER_CREATEFROMDATA1` (in S/4: Business Partner APIs).

## 4. LSMW (Legacy System Migration Workbench)
A step-by-step tool needing little or no coding. Import methods: **standard batch input**, **batch input recording**, **BAPI**, **IDoc**.
Main steps: maintain object attributes → source structures → source fields → structure relations → field mapping & conversion rules → specify/assign files → read data → convert data → create batch input session / start IDoc processing.
It's **not recommended in S/4HANA**. Use the Migration Cockpit instead.

## 5. S/4HANA Migration Cockpit (LTMC → "Migrate Your Data" Fiori app)
Predefined **migration objects** (customer/BP, material, open items…), staging tables or file templates (XML/Excel), plus mapping and simulation. Custom objects go through **LTMOM**.

## 6. Choosing a method
| Situation | Choose |
|---|---|
| A standard BAPI exists | **BAPI** |
| No BAPI, simple screen | BDC |
| One-time load, functional consultant doing it | LSMW (ECC) / Migration Cockpit (S/4) |
| S/4HANA initial load | Migration Cockpit |
| System-to-system, continuous | IDoc / interfaces |

---

## Interview Q&A (basics)
**Q: Why prefer BAPI over BDC?**
A: BAPIs don't depend on screens (so they're upgrade-safe and faster), have a stable interface, return structured messages, support commit control, and can be called remotely.

**Q: Explain the modes in CALL TRANSACTION.**
A: A shows all screens, E shows only on error, N shows no screens (background). Update: S synchronous, A asynchronous, L local.

**Q: Your BDC for 10,000 records fails for 200. How do you handle it?**
A: Capture the messages in BDCMSGCOLL, format them with FORMAT_MESSAGE, and log the errors to an ALV or file. Create a BDC session for the failed records so they can be corrected and reprocessed in SM35.

**Q: Why doesn't my upload program work in background?**
A: GUI_UPLOAD needs the presentation server (SAPGUI). In background, read from the application server with OPEN DATASET / READ DATASET.

**Q: What is BAPI_TRANSACTION_COMMIT and why WAIT = 'X'?**
A: BAPIs don't commit, so the caller does. WAIT = 'X' waits for the update task to finish, so subsequent reads or BAPIs see the posted data.

**Q: What are X-structures in BAPIs?**
A: Flag structures (e.g. POHEADERX) where you set 'X' for each field you want changed, so the BAPI distinguishes "set to blank" from "not supplied".

---

## Deep dive (5+ years)

### Migration strategy (what leads decide)
- **Approach by object**: master data first (org structures/config → BP/customer/vendor → material → BOM/routing → prices), then open transactional items (open POs/SOs, open AR/AP items, GL balances, stock), with **cut-over sequencing** and reconciliation reports for each.
- **Tool selection in S/4**: the **Migration Cockpit** (file/staging tables or a direct transfer from SAP ECC) is the standard. For custom objects use the **Migration Object Modeler (LTMOM)** or a custom BAPI program. Avoid BDC for objects with an API.
- **Data quality**: extract → cleanse (duplicates, mandatory fields, mappings like old to new GL accounts / payment terms) → mapping tables (value mapping maintained by functional teams) → simulate → load → reconcile.
- **Mock loads**: at least 2–3 mock cycles with timing measurement, to plan the cut-over window (hours per object, parallelism).

### High-volume loading techniques
- **Parallel processing**: split by key range or packet and process with aRFC (`STARTING NEW TASK ... DESTINATION IN GROUP`), using `SPBT_INITIALIZE` to get free resources and `WAIT UNTIL` with a counter, or with parallel background jobs.
- **Commit strategy**: commit per document (simple, slower) vs per package. BAPIs require BAPI_TRANSACTION_COMMIT per logical unit. A failure in a package shouldn't roll back successes.
- **Restartability**: a status table per record (new / processed / error + message), so a rerun processes only the remainder. It's essential for loads over many hours.
- **Number assignment**: internal vs external numbers (keep legacy numbers?), and number range buffering impact.
- **Locking contention**: parallel BAPIs on the same material/customer lock each other (`foreign lock`), so packetise by the locked object.
- Turn off unnecessary follow-on processing during the load (output determination, workflows, change pointers, credit checks) with functional agreement.

### BAPI expertise
- **Extension parameters**: `EXTENSIONIN` (BAPIPAREX) with the structure name, e.g. `BAPI_TE_MEPOITEM` + `BAPI_TE_MEPOITEMX`, mapped to customer fields (CI include). The container is 960 characters, split into VALUEPART1–4. Use `cl_abap_container_utilities=>fill_container_c` for non-character types.
- **Test run** parameters (`TESTRUN`, `SIMULATION`) for validation passes.
- **BAPI buffer issues**: some BAPIs buffer data across calls in the same session (e.g. material/PO BAPIs). Call `BAPI_TRANSACTION_COMMIT` and refresh FMs, or process each document in a fresh session (RFC DESTINATION 'NONE').
- **Messages**: evaluate all RETURN rows (E and A types). Some BAPIs return success with warnings, and some return errors in other tables (e.g. `RETURN` vs `MESSAGES`).
- Where no BAPI exists: look for **released class APIs** (S/4: e.g. `CL_MD_BP_MAINTAIN` for BP, the RAP BO interface via EML for released objects like `I_PurchaseOrderTP_2`), **IDoc inbound FMs** (callable with `IDOC_INBOUND_SINGLE`), **direct input** programs (legacy, e.g. RMDATIND), and BDC last.

### S/4HANA specifics
- **Business partner** migration: customer/vendor → BP via CVI. Number ranges and BP grouping must be aligned. Load via the Migration Cockpit BP objects or `CL_MD_BP_MAINTAIN=>maintain`.
- **Material**: 40-character MATNR, plus extended field lengths in interfaces.
- **Finance**: open items and balances go to ACDOCA. Asset migration has its own objects. Reconcile with standard reports.
- **Brownfield conversion** (system conversion) keeps data. Data migration only applies to greenfield or selective transitions (SNP/Datavard-style tools for selective data transition).

## Senior interview Q&A
**Q: You need to load 5 million open sales order items in a 10-hour cut-over window. How do you design it?**
A: Use the standard Migration Cockpit object if available, otherwise a BAPI-based program. Packetise by sales org/customer to avoid lock conflicts, run parallel aRFC tasks sized with Basis (available dialog work processes), keep a status table for restartability, and commit per document. Disable output/credit checks with functional sign-off, measure throughput in mock loads to size the parallelism, and run reconciliation reports afterwards.

**Q: How do you pass custom fields through BAPI_PO_CREATE1?**
A: Extend CI_EKPODB (the table) and BAPI_TE_MEPOITEM/X (the BAPI extension structures), then fill EXTENSIONIN with STRUCTURE = 'BAPI_TE_MEPOITEM' and the values in VALUEPART (plus the X structure). Sometimes BADI ME_BAPI_PO_CUST is needed to map them.

**Q: A BAPI works for the first document but fails or produces wrong data for the next ones in the same loop. Why?**
A: The BAPI keeps buffered data (global data in its function group) across calls. Call BAPI_TRANSACTION_COMMIT (WAIT) after each document plus the relevant refresh FM, or isolate calls in a new session.

**Q: How do you make a long-running load restartable?**
A: Persist the status per record (key, status, message, timestamp). The program selects only open or error records on rerun, commits status updates together with each document, and uses idempotent logic (check existence before create).

**Q: Migration Cockpit staging tables vs files?**
A: Files (XML/Excel templates) are limited in size and better for small or medium volumes and business-maintained data. Staging tables (in the HANA DB) are for large volumes, filled by ETL tools (SAP Data Services, SLT) or SQL. Direct transfer pulls from an SAP source system.

**Q: Why not use LSMW in S/4HANA?**
A: It's not recommended or supported for many objects (it isn't adapted to the simplified data model, like BP and the 40-character material). Use the Migration Cockpit, which uses released APIs and is maintained by SAP.
