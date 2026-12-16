# 13 · Debugging & Troubleshooting

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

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

## Interview Q&A (basics)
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

---

## Deep dive (5+ years)

### Production incident handling (what a senior is expected to drive)
1. **Triage**: business impact (P1–P4), scope (one user vs all, one plant vs all), since when (a correlation with a transport import or a data change).
2. **Collect evidence**: ST22 dump (with the variable dump), SM21 system log, SM13 update errors, SLG1 logs, SM37 job logs, ST03N/STAD timing, SU53 authorisation, and the transport history (STMS import history for objects in the call stack).
3. **Reproduce** in QAS with production-like data, or analyse read-only in production (debugging in production needs approval and is usually display-only: no "debug with replace").
4. **Fix vs workaround**: a quick workaround (job rerun, data correction via a sanctioned program, not SE16N edit) plus a permanent fix through the transport path, with a root cause analysis (RCA) document.
5. **Prevent**: a regression test/unit test, an ATC rule, monitoring (alerts in Solution Manager / Cloud ALM).

### Debugger power features
- **Breakpoint at exception** (`CX_*` class) to find where an exception is raised before it gets caught and transformed.
- **Breakpoint at statement** `COMMIT WORK`, `CALL FUNCTION ... IN UPDATE TASK`, `MESSAGE`, `AUTHORITY-CHECK` to understand standard flows.
- **Watchpoints on object attributes** (`{O:12*\CLASS=...}-attr`), and on field-symbol-assigned memory.
- **Debugger scripting** (the Script tab, `CL_TPDA_SCRIPT_*`): automate a trace of all SELECT statements and their sources, or stop at the nth execution of a statement.
- **Layer-aware debugging**: define a layer (packages or programs) so stepping skips SAP standard and stops only in Z code.
- **Debugging the update task / tRFC / background**: update debugging, `SM58` → debug the tRFC LUW (with the user set to a dialog user), JDBG for jobs, and an **infinite loop trick** (`WHILE lv_x = 0. ENDWHILE.`, then attach via SM50) for asynchronous processes (remove it before transport!).
- **Remote debugging of HTTP/OData**: external breakpoints (for the user under which the request runs), or `/IWFND/ERROR_LOG` → replay in the gateway client. In ADT, use the **ABAP feed reader** for dumps.
- **Memory analysis**: create memory snapshots (debugger or `/hmusa`), compare them in the memory inspector (S_MEMORY_INSPECTOR) to find growing tables or leaks.
- **Debugging in ADT (Eclipse)**: conditional breakpoints with expressions, the **AMDP debugger**, and the RAP BO debugger for behaviour implementations.

### Advanced dump analysis
| Dump | Senior root-cause thinking |
|---|---|
| `DBSQL_SQL_ERROR` / `DBIF_RSQL_SQL_ERROR` | Native DB error (deadlock, tablespace full, too many FAE values / SQL too long). Check the DB error code in the dump and SM21 |
| `SYSTEM_NO_ROLL` / `TSV_TNEW_PAGE_ALLOC_FAILED` | Memory exhaustion: design issue (full load) vs a parameter limit |
| `RFC_NO_AUTHORITY` / `CALL_FUNCTION_REMOTE_ERROR` | The partner system's authorisations or UCON block. Check SM59 and the logon user |
| `CONVT_CODEPAGE` | Unicode / code page conversion of file data: specify `ENCODING` and `IGNORING CONVERSION ERRORS` with care |
| `UNCAUGHT_EXCEPTION` | A class exception not handled. The dump shows the exception class and text; trace the `previous` chain |
| `LOAD_PROGRAM_NOT_FOUND` / `SYNTAX_ERROR` after import | Transport sequencing or a missing object. Check the import logs for return code 8 |
| `TIME_OUT` in dialog | Move to background, or optimise. Don't just raise rdisp/max_wprun_time |

### Logging for supportability (design for operations)
- Use **BAL (application log)** with object/sub-object per process, external numbers (document key), and expiry dates (`aldate_del`). Clean up with SLG2.
- Log context: the input key, the decision taken, and BAPIRET2 messages. Not huge payloads.
- A **checkpoint group** (SAAB) for log points and assertions you can switch on in production without a transport.

## Senior interview Q&A
**Q: A job that ran fine for months failed after last night's transport. How do you proceed?**
A: Check the job log and ST22 for the exact error and call stack, then STMS import history and version management of the objects in the stack (what changed). Compare versions (remote comparison), check for missing dependent objects (import return code 8). Restore service by a corrected transport or, if agreed, by reverting (re-import the previous version) and rerunning the job, then do the RCA.

**Q: How do you debug a tRFC or qRFC call that's failing asynchronously?**
A: Find the LUW in SM58 (tRFC) or SMQ1/SMQ2 (qRFC). Set an external breakpoint for the RFC user (it must be a dialog user, or temporarily change it in SM59 for the test), then execute the LUW manually from SM58/SMQ to hit the breakpoint. Alternatively use the infinite-loop/SM50 attach approach in non-production.

**Q: How do you find where a standard SAP transaction updates a specific table?**
A: An ST05 trace filtered on the table (shows the INSERT/UPDATE with the calling program and line), or a watchpoint/breakpoint at statement "UPDATE <table>" in the debugger, and update debugging if it's done in the update task.

**Q: How do you investigate a memory leak in a long-running batch?**
A: Create memory snapshots at intervals (debugger or `/hmusa`) and compare them in the memory inspector to see which internal tables or objects grow. Typical causes are tables never freed, static caches, or event handlers holding references.

**Q: What is layer-aware debugging and why use it?**
A: It defines object sets (packages/programs/classes) as layers, so the debugger steps only through the layers you're interested in (e.g. only Z code), skipping deep SAP standard calls. It saves a lot of time in complex transactions.

**Q: How do you support a problem that occurs only in production and only for some users?**
A: Compare user parameters, roles (SU53/SUIM), defaults (SU3 parameter IDs), locale, data constellation, and the app server (buffering/sticky sessions). Use STAD for those users, and a user-specific trace (ST12/ST05 filtered by user) with approval.
