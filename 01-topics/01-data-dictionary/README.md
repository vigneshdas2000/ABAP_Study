# 01 · Data Dictionary (DDIC) — SE11

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

The Data Dictionary is SAP's central metadata repository. It defines tables, types, views, search helps and lock objects, independent of the underlying database.

---

## 1. Domain vs data element
| | Domain | Data element |
|---|---|---|
| Defines | Technical: data type, length, decimals, value range (fixed values / value table), conversion routine | Semantic: field labels (short/medium/long/heading), F1 documentation |
| Reuse | One domain → many data elements | One data element → many table fields |
| Example | `MATNR` domain: CHAR 40, conversion exit MATN1 | `MATNR` data element: "Material Number" |

**Hierarchy:** Table field → Data element → Domain.

## 2. Table types
| Type | DB mapping | Notes |
|---|---|---|
| Transparent | 1 DDIC table = 1 DB table | Most common. Can be used in JOINs |
| Pooled | Many → 1 table pool | Obsolete. Converted to transparent in S/4HANA |
| Cluster | Many → 1 table cluster (e.g. BSEG in ECC) | Obsolete in S/4 |

**Delivery class:** A (application/master + transaction data), C (customizing), L (temporary), G, E, S, W.
**Technical settings:** data class (APPL0 master, APPL1 transaction, APPL2 org), size category, buffering.

### Buffering
- **Single-record**: SELECT SINGLE with the full key.
- **Generic**: a key prefix (e.g. by client + company code).
- **Full**: the whole table, for small, rarely changed tables.
- The buffer is bypassed by: `BYPASSING BUFFER`, JOINs, aggregates, `ORDER BY` on non-key fields, `SELECT FOR UPDATE`, and native SQL.

## 3. Keys, foreign keys, check tables
- **Primary key**: unique, must include `MANDT` for client-dependent tables.
- **Foreign key**: field-level link to a **check table**. It validates input on screens and generates F4 values.
- **Value table** (on the domain): a proposal for the check table.

## 4. Structures, append & include structures
- **Structure**: no DB table, used for typing (`TYPE zstructure`).
- **Append structure**: adds customer fields to an SAP standard table **without modification** (fields start with ZZ/YY). Survives upgrades.
- **Include structure (.INCLUDE)**: reuses a field group across tables. Only the owner of the table adds it.

## 5. Views
| View | Tables | Join | Use |
|---|---|---|---|
| Database view | Many | Inner join | Read only (or one table updatable) |
| Projection view | 1 | — | Hide fields |
| Maintenance view | Many (via FK) | Outer join | Maintain via SM30 |
| Help view | Many | Outer join | Selection method of a search help |

In S/4HANA, **CDS views** replace most database views (see topic 12).

## 6. Search helps (F4)
- **Elementary**: selection method (table/view), interface parameters (IMPORT/EXPORT), dialog type.
- **Collective**: groups elementary helps into tabs.
- **Append search help**: enhances SAP collective search helps without modification.
- Attachment priority: screen field → data element → check table → domain fixed values.

## 7. Lock objects
- Name starts with **EZ** or **EY**. They generate `ENQUEUE_EZ<name>` and `DEQUEUE_EZ<name>`.
- Lock modes: **E** (exclusive, cumulative), **X** (exclusive, non-cumulative), **S** (shared), **O** (optimistic).
- Monitor locks in **SM12**. These are SAP logical locks, not DB locks.

```abap
CALL FUNCTION 'ENQUEUE_EZ_ZEMPLOYEE'
  EXPORTING
    mode_zemployee = 'E'
    empid          = lv_empid
  EXCEPTIONS
    foreign_lock   = 1
    system_failure = 2
    OTHERS         = 3.
IF sy-subrc <> 0.
  MESSAGE 'Record is locked by another user' TYPE 'E'.
ENDIF.

" ... update ...

CALL FUNCTION 'DEQUEUE_EZ_ZEMPLOYEE'
  EXPORTING
    empid = lv_empid.
```

## 8. Table Maintenance Generator (TMG)
SE11 → Utilities → Table Maintenance Generator. You give it an authorization group, function group, screens (one-step/two-step), and maintain the data via **SM30**. **Events** (e.g. 01 before save, 05 new entry) let you add custom logic.

## 9. Indexes
- The primary index is created automatically. **Secondary indexes** are for frequent non-key WHERE fields.
- Too many indexes slow down INSERT/UPDATE. Check that an index is used with ST05 → Explain.

---

## Common pitfalls
- Forgetting `MANDT` as the first key field. The table becomes cross-client.
- Changing a field length on a table with data. Use **SE14** (Database Utility) to adjust or convert.
- Full buffering on a big table that changes frequently.

## Interview Q&A (basics)
**Q: Can you add a field to a standard SAP table? How?**
A: Yes, via an **append structure** (fields prefixed ZZ). There's no modification key needed and it survives upgrades. Customizing includes (CI_*) are another route where SAP provides them.

**Q: Difference between a check table and a value table?**
A: The check table is defined via a foreign key at field level and actually validates input. The value table sits on the domain and is only a *proposal* when creating a foreign key. It doesn't validate on its own.

**Q: What is SE14 used for?**
A: The Database Utility. It activates and adjusts DB tables after structural changes, e.g. converting a table while keeping its data.

**Q: What happens to pooled/cluster tables in S/4HANA?**
A: They're converted to transparent tables (e.g. BSEG is transparent; KONV is replaced by PRCD_ELEMENTS).

**Q: When does a SELECT bypass the table buffer?**
A: With JOINs, aggregates, BYPASSING BUFFER, FOR UPDATE, IS NULL, ORDER BY on non-primary-key fields, subqueries, and native SQL.

**Q: How do you maintain a custom config table without writing a program?**
A: Generate a TMG and maintain it via SM30 (or create a parameter transaction).

## Key transactions
SE11 · SE14 · SM30 · SM12 · SE16N · SE54 (TMG events)

---

## Deep dive (5+ years)

### DDIC runtime objects & activation
- On activation, DDIC writes **nametab** (runtime object) entries (`DDNTT`/`DDNTF`) that the ABAP runtime reads. A changed structure invalidates dependent programs, which then regenerate on next call (in production that causes load peaks right after an import).
- **Mass activation** and the import log: an inconsistent nametab after a failed import shows as `DDIC_TYPE_INCONSISTENCY`-style dumps. Fix with SE11 re-activation or `RUTMSJOB`/SE14 (with Basis).
- **Activation of a table with data** where a key or type change needs conversion: SE14 runs a *conversion* (rename original → QCM table → recreate → copy back). On large tables this means hours of downtime, so plan with Basis. In S/4 use an *online* conversion where possible.

### Delivery class, logging & table maintenance in real landscapes
- **Delivery class C vs A** decides whether entries go to a customizing or workbench request, and whether client copy profiles copy them. Choosing wrong leads to config that "disappears" after a client copy.
- **Table logging** (technical settings flag "Log data changes" + profile parameter `rec/client`) writes to DBTABLOG, read with **SCU3**. It's audit-relevant (SOX), but it's expensive on high-volume tables.
- **Change documents** (SCDO): generate the update FM `<object>_WRITE_DOCUMENT` for your Z table, so business changes are tracked in CDHDR/CDPOS. They're better than table logging for business audit.

### Extensibility without modification
- **Append structure** vs **customizing include (CI_)**: CI includes are SAP-planned extension points that flow automatically into dependent structures, BAPIs and IDoc segments (e.g. `CI_EKKODB`, `CI_COBL` for coding block). An append only extends that one table.
- **Enhancement category** (Extras → Enhancement category): `Cannot be enhanced`, `Can be enhanced (character-like)`, `Can be enhanced (deep)`. A wrong category gives warnings in dependent programs (e.g. structures used in offsets or `MOVE` to char fields).
- In S/4: extend tables through **Custom Fields and Logic** (key user) or **extension includes** in released CDS. Never append to tables that are obsolete or replaced by compatibility views (e.g. appending to MSEG doesn't reach MATDOC).

### Buffering — when it bites
- The buffer is **per application server** and synchronised asynchronously via DDLOG (`rdisp/bufreftime`, default typically 1–2 minutes, set by rdisp/bufreftime). A program on server B can read stale buffered data for up to a minute after a change on server A. Never buffer tables whose freshness matters across servers (e.g. number-range-like Z tables, locks, status flags).
- **Buffer invalidation storms**: frequently changed fully-buffered tables cause constant reloads, which is worse than no buffering. Analyse in **ST10** (table call statistics) and **ST02** (buffer swaps).
- Generic buffering key count: choose so that the generic area is reasonably sized (e.g. MANDT + BUKRS).

### Lock objects — advanced
- Locks are held in the **enqueue table** of the central (A)SCS instance. Performance matters for mass processing, so collect locks with `_COLLECT = 'X'` and flush with `FLUSH_ENQUEUE`.
- **Scope** parameter: `_SCOPE = 1` (dialog only), `2` (passed to update task, the default), `3` (both). It decides whether the lock is released at COMMIT/update end. A wrong scope gives either orphaned locks or a lost lock before the update runs.
- **Optimistic locks (mode O)** are used in RAP/Fiori: promoted to exclusive (R) before save.
- There's no DB-level lock until the actual UPDATE. Enqueue is a *cooperative* convention, so programs that skip it can still overwrite data.

### Number ranges
SNRO object → intervals → `NUMBER_GET_NEXT`. Buffering in memory (main memory buffering) means gaps after a server restart. When gapless numbering is required by law (e.g. invoices in some countries), switch off buffering (performance cost) or use parallel buffering (`NRIV_LOKAL`).

## Senior interview Q&A
**Q: A business user changed a Z config table entry in PRD, but one batch job still behaved the old way for a minute. Why?**
A: The table is buffered. Buffer synchronisation across app servers is asynchronous (DDLOG, typically 1–2 minutes, set by rdisp/bufreftime), and the job ran on another server. For data where freshness matters, switch off buffering or read with `BYPASSING BUFFER`.

**Q: You must change a key field length on a Z table with 200 million rows in production. How do you plan it?**
A: Assess with SE14 (adjust vs convert). A key change forces a table conversion, which means long downtime, so estimate on a copy of the data. Options: schedule in the downtime window with Basis; build a new table, migrate data in parallel and switch programs over; on HANA, check whether an online conversion or a ZDO approach applies. Transport ordering matters too: dependent programs must move in the same request.

**Q: How do you audit who changed a custom master data table?**
A: For business-relevant audit, use change documents (SCDO, CDHDR/CDPOS, readable with standard reports). For technical audit, use table logging (SCU3) with rec/client switched on. Mention the cost on high-volume tables.

**Q: How do you add a customer field that must flow from the PO header to the IDoc and the BAPI?**
A: Use the CI include provided by SAP (CI_EKKODB) plus the BAPI extension structures (`EXTENSIONIN` with BAPI_TE_MEPOHEADER / X), and IDoc segment extensions or their CI equivalents. That avoids separate appends in each table and structure.

**Q: What does the lock scope do and when would you change it?**
A: The scope controls lock ownership between dialog and update task. Default 2 passes the lock to the update task so it's held until the update finishes. Scope 1 keeps it in dialog only (it's released at the end of the transaction even if the update hasn't run), which risks lost updates.

**Q: When does a Z table buffer hurt performance?**
A: When the table changes frequently (constant invalidation and reloads), is large (it displaces other buffers), or is read with patterns that bypass the buffer anyway (joins, aggregates). Check ST10/ST02.
