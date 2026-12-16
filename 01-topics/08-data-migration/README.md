# 08 · Data Migration (BDC, LSMW, BAPI, Migration Cockpit)

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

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

## Interview Q&A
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
