# 04 · Reports & ALV

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

---

## 1. Selection screen
```abap
TABLES: vbak.                                " needed for SELECT-OPTIONS FOR vbak-...
SELECTION-SCREEN BEGIN OF BLOCK b1 WITH FRAME TITLE TEXT-001.
  PARAMETERS:     p_vkorg TYPE vbak-vkorg OBLIGATORY.
  SELECT-OPTIONS: s_vbeln FOR vbak-vbeln,
                  s_erdat FOR vbak-erdat DEFAULT sy-datum.
  PARAMETERS:     p_alv RADIOBUTTON GROUP g1 DEFAULT 'X',
                  p_list RADIOBUTTON GROUP g1,
                  p_test AS CHECKBOX.
SELECTION-SCREEN END OF BLOCK b1.
```
- SELECT-OPTIONS create a **range table** with SIGN (I/E), OPTION (EQ, BT, CP, GT…), LOW, HIGH. Use it with `IN`.
- Variants save selection values (needed for background jobs).

## 2. Report events (order)
| Event | Purpose |
|---|---|
| `LOAD-OF-PROGRAM` | Program loaded (rare) |
| `INITIALIZATION` | Default selection-screen values (once) |
| `AT SELECTION-SCREEN OUTPUT` | Modify the screen dynamically (LOOP AT SCREEN), runs before display (PBO of the sel. screen) |
| `AT SELECTION-SCREEN ON <field>` | Validate a single field |
| `AT SELECTION-SCREEN ON VALUE-REQUEST FOR <f>` | Custom F4 |
| `AT SELECTION-SCREEN` | General validation (PAI of the sel. screen) |
| `START-OF-SELECTION` | Main logic, data fetch (the default event) |
| `END-OF-SELECTION` | After data processing, display output |
| `TOP-OF-PAGE` / `END-OF-PAGE` | Page header / footer in lists |

Dynamic screen example:
```abap
AT SELECTION-SCREEN OUTPUT.
  LOOP AT SCREEN.
    IF screen-group1 = 'G1' AND p_list = 'X'.
      screen-active = 0.
      MODIFY SCREEN.
    ENDIF.
  ENDLOOP.
```

## 3. Classical & interactive reports
- Classical: `WRITE`, `ULINE`, `SKIP`, `NEW-PAGE`, `FORMAT COLOR`.
- Interactive: up to **20 secondary lists** (SY-LSIND 0–20).
  - `AT LINE-SELECTION` (double-click), `AT USER-COMMAND`, `AT PF<nn>`
  - `HIDE` stores field values with the line, and they're restored on selection.
  - `GET CURSOR FIELD` / `READ LINE` read the clicked content.

## 4. ALV — three ways
### a) FM-based: REUSE_ALV_GRID_DISPLAY
```abap
DATA: lt_fcat TYPE slis_t_fieldcat_alv,
      ls_layo TYPE slis_layout_alv.
ls_layo-zebra = 'X'. ls_layo-colwidth_optimize = 'X'.

CALL FUNCTION 'REUSE_ALV_FIELDCATALOG_MERGE'   " or build fcat manually
  EXPORTING i_structure_name = 'VBAK'
  CHANGING  ct_fieldcat      = lt_fcat.

CALL FUNCTION 'REUSE_ALV_GRID_DISPLAY'
  EXPORTING
    i_callback_program      = sy-repid
    i_callback_user_command = 'USER_COMMAND'
    is_layout               = ls_layo
    it_fieldcat             = lt_fcat
  TABLES
    t_outtab                = lt_vbak.
```
Events via a callback FORM name (`USER_COMMAND`, `TOP_OF_PAGE`, `PF_STATUS_SET`).

### b) OO ALV: CL_GUI_ALV_GRID
- Needs a **screen + custom container** (`CL_GUI_CUSTOM_CONTAINER`) or a docking container.
- `set_table_for_first_display`, `refresh_table_display`.
- Supports **editable** cells, event handlers (`double_click`, `hotspot_click`, `data_changed`, `toolbar`, `user_command`).

### c) SALV: CL_SALV_TABLE (simplest)
```abap
TRY.
    cl_salv_table=>factory( IMPORTING r_salv_table = DATA(lo_alv)
                            CHANGING  t_table      = lt_vbak ).
    lo_alv->get_functions( )->set_all( abap_true ).
    lo_alv->get_columns( )->set_optimize( abap_true ).
    lo_alv->get_display_settings( )->set_striped_pattern( abap_true ).
    lo_alv->display( ).
  CATCH cx_salv_msg INTO DATA(lx).
    MESSAGE lx TYPE 'E'.
ENDTRY.
```
SALV needs no field catalog or screen, but it's **not editable** in the standard way.

| | REUSE FM | CL_GUI_ALV_GRID | CL_SALV_TABLE |
|---|---|---|---|
| Screen needed | No | Yes | No |
| Field catalog | Yes | Yes | No (auto) |
| Editable | Limited | Yes | No |
| Events | Callback FORMs | Event handler methods | Event handler methods |

### Field catalog key fields
`fieldname, seltext_m/scrtext_m, outputlen, hotspot, edit, do_sum, no_out, key, ref_table/ref_field, checkbox, emphasize`

---

## Common pitfalls
- Doing the DB select in `AT SELECTION-SCREEN` instead of START-OF-SELECTION.
- Not passing `i_callback_program` → callback FORMs aren't found.
- Validating with `MESSAGE TYPE 'E'` in START-OF-SELECTION. It ends the program. Validate in AT SELECTION-SCREEN instead.

## Interview Q&A (basics)
**Q: Explain the sequence of events in a report.**
A: LOAD-OF-PROGRAM → INITIALIZATION → AT SELECTION-SCREEN OUTPUT → (user input) → AT SELECTION-SCREEN (ON field / general) → START-OF-SELECTION → END-OF-SELECTION, with TOP-OF-PAGE triggered on the first WRITE of each page.

**Q: Difference between PARAMETERS and SELECT-OPTIONS?**
A: PARAMETERS is a single value. SELECT-OPTIONS creates a range table (SIGN, OPTION, LOW, HIGH) for multiple values and ranges, used with IN.

**Q: How many secondary lists can an interactive report have?**
A: 20 (SY-LSIND goes from 1 to 20, with 0 being the basic list).

**Q: How do you make an ALV column editable and save the changes?**
A: Use CL_GUI_ALV_GRID with fieldcat-edit = 'X'. Register the edit event (`register_edit_event` with mc_evt_modified or mc_evt_enter), call `check_changed_data` on save, then update the DB from the internal table.

**Q: How do you add a custom button to an ALV toolbar?**
A: FM ALV: copy the GUI status STANDARD from SAPLKKBL to your program and set it in the PF_STATUS_SET callback. OO ALV: handle the `toolbar` event and append a button, then handle `user_command`. SALV: `set_screen_status` with a copied status.

**Q: How do you hide a selection-screen field dynamically?**
A: In AT SELECTION-SCREEN OUTPUT, LOOP AT SCREEN, check screen-name or group1, set screen-active = 0 (or input/invisible), then MODIFY SCREEN.

---

## Deep dive (5+ years)

### Report architecture you'd defend in a review
- **MVC-ish separation**: a selection class or structure (input), a data provider class (DB reads, testable with test doubles), a processor (business rules), and an output class (SALV/OO ALV). Thin event blocks that only delegate.
- Keep **selection screen validation** in `AT SELECTION-SCREEN` and authority checks before reading data. In background mode (`sy-batch`), switch output to SALV list/spool and skip GUI controls.
- **Large reports**: `UP TO n ROWS` / a max-hits parameter, package processing, aggregate in the DB, and avoid building full-width output tables you don't display.

### OO ALV (CL_GUI_ALV_GRID) — editable grids done properly
```abap
" Field catalog: editable column with F4 and domain check
ls_fcat-fieldname = 'MENGE'. ls_fcat-edit = abap_true. APPEND ls_fcat TO lt_fcat.

go_grid->register_edit_event( cl_gui_alv_grid=>mc_evt_modified ).  " or mc_evt_enter
SET HANDLER go_handler->on_data_changed FOR go_grid.

METHOD on_data_changed.            " FOR EVENT data_changed OF cl_gui_alv_grid IMPORTING er_data_changed
  LOOP AT er_data_changed->mt_good_cells INTO DATA(ls_cell) WHERE fieldname = 'MENGE'.
    IF ls_cell-value <= 0.
      er_data_changed->add_protocol_entry( i_msgid = 'ZMSG' i_msgty = 'E' i_msgno = '010'
                                           i_fieldname = ls_cell-fieldname i_row_id = ls_cell-row_id ).
    ENDIF.
  ENDLOOP.
ENDMETHOD.

" On SAVE: make sure the last edited cell is transferred
go_grid->check_changed_data( IMPORTING e_valid = DATA(lv_valid) ).
```
- **Cell-level styles** (`lvc_t_styl` + `layout-stylefname`) make specific cells read-only. **Row colours** use `info_fname`, **cell colours** `ctab_fname`.
- `refresh_table_display( is_stable = VALUE #( row = 'X' col = 'X' ) )` keeps the scroll position.
- **Docking container** for full-screen grids without a screen painter control. `cl_gui_container=>default_screen` is a trick for SALV-like full screen.
- Events: `toolbar` (add buttons), `user_command`, `hotspot_click`, `double_click`, `data_changed_finished`, `onf4` (custom F4 via `register_f4_for_fields`), `top_of_page` (needs a split container plus DD document).

### SALV — limits and workarounds
- Not editable officially. Workarounds (getting the underlying grid via `CL_SALV_GUI_TABLE_IDA` or hacks) are fragile, so for editing use CL_GUI_ALV_GRID.
- **SALV with IDA (`CL_SALV_GUI_TABLE_IDA`)**: ALV on HANA with **paging, filtering and aggregation in the DB**. It shows millions of rows without loading them into ABAP memory, and works directly on a CDS view or table. It's the modern answer to "a report on huge data in S/4".
- **Fiori alternatives**: an analytical query (CDS `@Analytics.query`) in a Fiori app / Analysis for Office, or a Fiori Elements List Report on a CDS view. A senior developer should know when an ALV report should become a Fiori app.

### Variants, layouts and user settings
- Variants: system variants (`CUS&`/`SAP&` prefix are transportable), protected fields, **dynamic date variables** (TVARVC selection variables via STVARV, e.g. "yesterday" for batch jobs).
- ALV layouts: `is_variant-report = sy-repid` + `i_save = 'A'` allows user-specific and global layouts. The default layout can be set per user.

### Performance in reports (typical review findings)
- A SELECT for descriptions (texts) in the output loop → read texts once into a hashed table, or join text tables with language.
- Nested READs on standard tables → hashed/sorted.
- Building the field catalog with `REUSE_ALV_FIELDCATALOG_MERGE` (it reads source code, slow and fragile) → use `LVC_FIELDCATALOG_MERGE` with a DDIC structure, or SALV.

## Senior interview Q&A
**Q: The user edits a cell in an editable ALV and clicks Save immediately, but the change is lost. Why?**
A: The last edited cell hadn't been transferred to the internal table, because the edit event wasn't triggered. Call `check_changed_data( )` at the start of SAVE handling (or register `mc_evt_modified`).

**Q: How do you display 20 million rows of a HANA table in a report without memory issues?**
A: Use ALV with IDA (CL_SALV_GUI_TABLE_IDA) on the table or a CDS view, so paging, sorting, filtering and aggregation are pushed to HANA. Alternatively an analytical CDS query consumed by Fiori / Analysis for Office.

**Q: How do you make specific cells non-editable based on data?**
A: Add a style table field (LVC_T_STYL) to the output structure, set `layout-stylefname`, and per row add entries with `style = cl_gui_alv_grid=>mc_style_disabled` for the fields to protect.

**Q: How would you structure a complex report so it's testable?**
A: Separate the data access (an interface + implementation, a test double in unit tests), business logic in a class with unit tests, and the presentation layer (ALV) thin. Event blocks only call methods.

**Q: A batch report variant needs "yesterday" as the date every day. How?**
A: Use a selection variable in the variant (type D, dynamic date calculation) or a TVARVC variable maintained in STVARV.

**Q: When would you recommend replacing a classical ALV report with Fiori?**
A: When users need mobile or browser access, drill-down analytics, KPIs, or S/4 standard-like UX; when the data model fits CDS; or when the report is analytical (aggregation, filters) rather than transactional mass maintenance. Keep ALV for power-user mass changes in SAP GUI.
