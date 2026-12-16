# 13 · Debugging & Troubleshooting

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

---

## 1. Ways to start the debugger
| Method | How |
|---|---|
| `/h` in the command field | Then press Enter / execute |
| Session breakpoint | Set in the editor (stop icon). Valid for your logon session, all modes |
| External (user) breakpoint | Needed for RFC, HTTP, OData, Fiori calls (SAPGUI not involved). Set for a user in SE80 → Utilities → Settings → Debugging |
| Static breakpoint | `BREAK-POINT.` (everyone) or `BREAK <username>.` Never transport these |
| Checkpoint group | `BREAK-POINT ID zgroup.` / `ASSERT ID zgroup ...`, activated in **SAAB**, so they're safe to transport |
| Debug a popup | Drag a text file containing `[FUNCTION] Command=/H Title=Debugger Type=SystemCommand` onto the popup |
| Background job | **SM37** → select the job → type `JDBG` in the command field. For a running process: **SM50** → Program/Session → Debugging |
| Update task | Debugger settings → enable **Update debugging** |
| System programs | Settings → **System debugging** (/hs) |

## 2. Debugger controls
| Key | Action |
|---|---|
| F5 | Single step (goes into calls) |
| F6 | Execute (steps over the call) |
| F7 | Return (finish the current routine) |
| F8 | Continue to the next breakpoint / end |
| Shift+F12 | Jump to statement (goto line, to skip or re-run code) |

## 3. Breakpoints & watchpoints
- **Breakpoint at statement**: stop at every `SELECT`, `CALL FUNCTION`, `MESSAGE`, `RAISE`, `COMMIT WORK`...
- **Breakpoint at message**: stop where message `E 001(ZMSG)` is raised. This is the fastest way to find where an error comes from.
- **Breakpoint at method/FM/form**: by name.
- **Watchpoint**: stop when a variable **changes**, or when a condition becomes true (e.g. `LV_AMOUNT > 1000`). Max 10.
- **Conditional breakpoint**: a breakpoint with a condition, e.g. `sy-tabix = 500`.

## 4. Useful debugger tools
- **Variables**: change values at runtime (the pencil icon). Edit internal table rows, insert or delete lines.
- **Call stack**: see who called the current code.
- **Tables / Structures / Objects** tabs: inspect deeply.
- **Memory analysis**, **diff tool** (compare two tables or structures).
- **Layer-aware debugging**: skip SAP standard layers.
- **Script tab**: automate debugging with ABAP scripts.

## 5. Dumps (ST22)
Analyse: error type → "What happened?" → "Error analysis" → **source code extract** (where it failed) → active calls (call stack) → variable values.

| Common dump | Cause / fix |
|---|---|
| `TIME_OUT` | Program exceeded max dialog runtime (rdisp/max_wprun_time). Optimise, or run in background |
| `ITAB_LINE_NOT_FOUND` / `CX_SY_ITAB_LINE_NOT_FOUND` | Table expression `itab[ ... ]` with no match → use OPTIONAL, line_exists, or TRY |
| `CONVT_NO_NUMBER` | Non-numeric string into a numeric field → validate input |
| `COMPUTE_INT_ZERODIVIDE` | Division by zero |
| `GETWA_NOT_ASSIGNED` | Field symbol used before ASSIGN → check IS ASSIGNED |
| `OBJECTS_OBJREF_NOT_ASSIGNED` | Calling a method on an initial reference → check IS BOUND |
| `TSV_TNEW_PAGE_ALLOC_FAILED` | Out of memory → package processing, FREE tables |
| `DBSQL_DUPLICATE_KEY_ERROR` / `SAPSQL_ARRAY_INSERT_DUPREC` | Insert with an existing key → use MODIFY or check first |
| `MESSAGE_TYPE_X` | Program raised a message type X deliberately → read the message |
| `RAISE_EXCEPTION` | Unhandled exception from an FM/method → add EXCEPTIONS / CATCH |

## 6. Other troubleshooting tools
| T-code | Use |
|---|---|
| ST22 | Dumps |
| SM21 | System log |
| SM13 | Failed updates (update terminations) |
| SLG1 | Application log (BAL), where your code logs with BAL_LOG_* FMs |
| SM12 | Locks |
| SM50 / SM66 | Work processes |
| ST01 | Authorisation / system trace |
| SU53 | Last failed authorisation check of a user |
| /IWFND/ERROR_LOG, /IWBEP/ERROR_LOG | OData errors |

---

## Interview Q&A
**Q: How do you debug a background job?**
A: For a finished or scheduled job, select it in SM37 and enter JDBG, which replays it in dialog in the debugger. For a running job, go to SM50, select the work process and choose Program → Debugging.

**Q: How do you debug an OData service or RFC call from outside?**
A: Set an **external breakpoint** for the user that triggers the call (e.g. the Gateway or RFC user, or your own user for Fiori). Session breakpoints don't work because there's no SAPGUI session.

**Q: An error message pops up in a standard transaction. How do you find the code that raises it?**
A: Note the message class and number (double-click the message or use F1 → technical info), then set a "breakpoint at message" in the debugger, or use where-used on the message in SE91.

**Q: What's the difference between a breakpoint and a watchpoint?**
A: A breakpoint stops at a code location. A watchpoint stops when a variable's value changes or meets a condition, wherever that happens.

**Q: How do you debug a popup window?**
A: Drag and drop a small text file with the /H system command onto the popup, or set a breakpoint beforehand.

**Q: Why should you not use BREAK-POINT in transported code?**
A: It stops for every user in QAS/PRD (or dumps in background). Use BREAK username or a checkpoint group (activated in SAAB) instead, and remove them before transport.

**Q: What is update debugging?**
A: A debugger setting that lets you debug update function modules (CALL FUNCTION ... IN UPDATE TASK), which otherwise run after COMMIT WORK in a separate update work process.
