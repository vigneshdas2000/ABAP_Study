# 05 · Dialog Programming (Module Pool)

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

A module pool (program type **M**, name `SAPMZ...`) is a screen-based transaction. It can't be run with F8: it needs a **transaction code** (SE93).

---

## 1. Building blocks
| Component | Tool |
|---|---|
| Program (type M) | SE80 / SE38 |
| Screens (4-digit number) | SE51 (Screen Painter) |
| GUI status & title | SE41 (Menu Painter) |
| Transaction | SE93 |

## 2. Flow logic
```abap
PROCESS BEFORE OUTPUT.          " PBO — before the screen is shown
  MODULE status_0100.
  MODULE init_0100.

PROCESS AFTER INPUT.            " PAI — after user action
  MODULE exit_0100 AT EXIT-COMMAND.   " BACK/EXIT/CANCEL with function type 'E'
  CHAIN.
    FIELD: gv_matnr, gv_werks.
    MODULE validate_0100.
  ENDCHAIN.
  MODULE user_command_0100.

PROCESS ON HELP-REQUEST.        " POH — F1
  FIELD gv_matnr MODULE f1_matnr.
PROCESS ON VALUE-REQUEST.       " POV — F4
  FIELD gv_matnr MODULE f4_matnr.
```

```abap
MODULE status_0100 OUTPUT.
  SET PF-STATUS 'STATUS_0100'.
  SET TITLEBAR 'TITLE_0100'.
ENDMODULE.

MODULE user_command_0100 INPUT.
  CASE gv_okcode.             " OK_CODE field defined in the screen's element list
    WHEN 'SAVE'.  PERFORM save_data.
    WHEN 'DISP'.  CALL SCREEN 200.
  ENDCASE.
  CLEAR gv_okcode.
ENDMODULE.
```

## 3. Screen navigation
| Statement | Effect |
|---|---|
| `CALL SCREEN 200` | Calls screen 200 and puts it on the stack. Returning comes back here |
| `CALL SCREEN 300 STARTING AT 10 5 ENDING AT 60 15` | Modal dialog box |
| `SET SCREEN 200. LEAVE SCREEN.` | Replaces the current screen |
| `LEAVE TO SCREEN 200` | Same as above in one statement |
| `LEAVE TO SCREEN 0` / `SET SCREEN 0` | Returns to the caller |
| `LEAVE PROGRAM` | Ends the program |

## 4. Validations: FIELD and CHAIN
- `FIELD f MODULE m.`: if module m raises an E message, only field f stays input-ready.
- `CHAIN ... ENDCHAIN`: on error, **all** fields in the chain stay open.
- `FIELD f MODULE m ON INPUT` / `ON REQUEST`: run only if the value is non-initial or has changed.

## 5. Table control
```abap
CONTROLS tc_items TYPE TABLEVIEW USING SCREEN 0100.

" PBO
LOOP AT gt_items INTO gs_items WITH CONTROL tc_items CURSOR tc_items-current_line.
  MODULE fill_tc.
ENDLOOP.
" PAI
LOOP AT gt_items.
  MODULE modify_tc.          " MODIFY gt_items FROM gs_items INDEX tc_items-current_line
ENDLOOP.
```
A LOOP is needed in **both** PBO and PAI. Set `tc_items-lines = lines( gt_items )` for scrolling.

## 6. Tabstrip
```abap
CONTROLS ts_main TYPE TABSTRIP.
" PBO
CALL SUBSCREEN sub_area INCLUDING sy-repid gv_dynnr.
" PAI
CALL SUBSCREEN sub_area.
```
Paging is either in the SAPGUI (all tabs' subscreens loaded) or at the application server (set `ts_main-activetab` and switch the subscreen number in PAI).

## 7. Dynamic screen modification
```abap
MODULE modify_screen OUTPUT.
  LOOP AT SCREEN.
    IF screen-name = 'GV_PRICE' AND gv_mode = 'DISPLAY'.
      screen-input = 0.
      MODIFY SCREEN.
    ENDIF.
  ENDLOOP.
ENDMODULE.
```

---

## Common pitfalls
- Forgetting to CLEAR the OK code. The same action fires again on Enter.
- Not giving EXIT buttons function type **E**. AT EXIT-COMMAND won't trigger, and validations block the user.
- A missing LOOP in PAI for a table control → syntax error / data not transferred.
- Screen field names must match global variable names to transport values automatically.

## Interview Q&A (basics)
**Q: What are PBO and PAI?**
A: PBO runs before the screen is sent to the user (set the status, fill fields). PAI runs after the user triggers an action (read input, validate, process the function code). POH and POV handle F1 and F4.

**Q: CALL SCREEN vs LEAVE TO SCREEN?**
A: CALL SCREEN nests a new screen sequence and returns to the calling point. LEAVE TO SCREEN ends the current screen and goes to the next one, with no return.

**Q: What is AT EXIT-COMMAND?**
A: A PAI module addition that runs before any field checks, so Back/Exit/Cancel (function type E) work even if mandatory fields are empty.

**Q: How do you validate several fields together?**
A: Use CHAIN … FIELD f1, f2 … MODULE … ENDCHAIN. If an error message is raised, all the chained fields become input-ready again.

**Q: How is data transferred between screen and program?**
A: Automatically, when screen field names match global ABAP data objects. PBO transfers program → screen at the end of PBO, and PAI transfers screen → program at the start of PAI (or at the FIELD statement).

**Q: Why does a table control need LOOP in both PBO and PAI?**
A: PBO loops to move internal table rows to the screen lines. PAI loops to move the edited screen lines back into the internal table.

---

## Deep dive (5+ years)

### Dialog runtime — what really happens
- Each screen round trip is one **dialog step**: PAI of the screen, PBO of the next. It runs in a dialog work process and ends with an **implicit DB commit** and a **roll-out** of the user context. That's why you can't keep DB cursors or DB locks across screens: use enqueue locks and SAP LUW bundling.
- Data transport: screen fields ↔ ABAP globals with the same name. With `FIELD` statements in PAI, transport is delayed until that FIELD statement, which is why validations reference fields after FIELD.
- `SY-DYNNR`, `SY-UCOMM` vs the OK_CODE field: always work on your own OK_CODE copy and clear it. `SY-UCOMM` isn't reliable after nested calls.
- **Screen sequence** design: `CALL SCREEN` nests (stack depth limit around 50, and each call adds a level), `LEAVE TO SCREEN` replaces. Deep CALL chains without returning lead to `DYNP_TOO_MANY_CALL_SCREENS`.

### Subscreens, tabstrips & screen enhancements
- Subscreen areas let you build modular screens. Each subscreen can belong to a **different program** (`CALL SUBSCREEN area INCLUDING prog dynnr`), and the flow logic of the subscreen's own program runs. Data is exchanged through the owner program's globals, so use set/get methods or FMs in the subscreen's function group to pass data. That's how **screen exits** (customer subscreens in VA01, ME21N tabs) work.
- For ME21N/MIGO-style enjoy transactions, custom tabs come through BADIs (`ME_GUI_PO_CUST`, `MB_MIGO_BADI`) that provide a subscreen plus a data transfer method.

### Controls framework (GUI controls)
- `CL_GUI_CUSTOM_CONTAINER`, `CL_GUI_DOCKING_CONTAINER`, `CL_GUI_SPLITTER_CONTAINER`, and controls such as ALV grid, `CL_GUI_TEXTEDIT`, `CL_GUI_PICTURE`, `CL_GUI_HTML_VIEWER`, `CL_GUI_SIMPLE_TREE` / `CL_GUI_ALV_TREE`.
- Controls live on the **front end**. Method calls are buffered in an automation queue and flushed at the end of PBO or with `cl_gui_cfw=>flush( )`. Reading values (e.g. textedit content) needs a flush, otherwise you get stale or empty values.
- Create controls **once** (`IF go_container IS NOT BOUND`) in PBO. Recreating them every PBO causes memory leaks and flicker. Free them (`free( )`) on exit.
- Controls don't work in background or in RFC/HTTP contexts. They need SAPGUI (and are limited in SAP GUI for HTML / Fiori launchpad tiles of GUI transactions).

### Locking & data integrity in custom transactions
1. Enqueue on entry to change mode (exclusive lock on the business object), not at save.
2. Re-read the data after obtaining the lock (it might have changed between display and lock).
3. Bundle DB changes in an update FM or `PERFORM ON COMMIT`, then `COMMIT WORK`. Dequeue happens automatically at the end of the update (scope 2).
4. Handle "data changed, exit without saving?" with a popup (`POPUP_TO_CONFIRM`) in the AT EXIT-COMMAND module.

### Modern perspective
Module pools are legacy UI tech. For new requirements in S/4, the expectation is **Fiori (RAP + Fiori Elements, or Freestyle UI5)**. A senior should be able to maintain module pools and also argue for migrating: mobile access, role-based launchpad, consistent UX, and the clean core. Many companies keep module pools for warehouse RF screens (ITS mobile) or power-user maintenance.

## Senior interview Q&A
**Q: Why can't you keep a SELECT cursor open or a DB lock across two screens?**
A: Each dialog step ends with an implicit DB commit and the context is rolled out of the work process. Cursors close and DB locks are released. Use SAP enqueue locks and keep data in ABAP memory/globals.

**Q: How do you add a custom tab to the PO header in ME21N?**
A: Implement BADI ME_GUI_PO_CUST: subscribe the subscreen in SUBSCRIBE, define the field map, transport data with TRANSPORT_FROM_MODEL / TRANSPORT_TO_DYNP / TRANSPORT_FROM_DYNP / TRANSPORT_TO_MODEL, and store the fields in a CI_EKKODB append, with persistence through BADI ME_PROCESS_PO_CUST.

**Q: The content of a text-edit control reads as empty in PAI. Why?**
A: Control methods are queued. You need to call get_text_as_stream / get_text_as_r3table followed by `cl_gui_cfw=>flush( )` before using the result.

**Q: How do you avoid the DYNP_TOO_MANY_CALL_SCREENS dump?**
A: Use LEAVE TO SCREEN / SET SCREEN for navigation between peer screens, and CALL SCREEN only for real nested dialogs (popups) that return with LEAVE TO SCREEN 0.

**Q: How do you design locking for a custom maintenance transaction?**
A: Enqueue when switching to change mode, re-read after locking, keep the lock until save, bundle updates in the update task, and let the update release the lock. Handle the foreign-lock message (show the user holding the lock: the `sy-msgv1` from ENQUEUE).

**Q: A business asks for a new data-entry screen in S/4HANA. Module pool or Fiori?**
A: Default to Fiori (RAP managed BO + Fiori Elements: draft, validations, authorisations, mobile). A module pool only if it's a GUI-only power-user scenario, an extension of an existing GUI transaction, or RF/ITS constraints apply.
