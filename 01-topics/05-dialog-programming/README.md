# 05 · Dialog Programming (Module Pool)

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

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

## Interview Q&A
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
