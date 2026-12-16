# 04 · Reports & ALV

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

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

## Interview Q&A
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
