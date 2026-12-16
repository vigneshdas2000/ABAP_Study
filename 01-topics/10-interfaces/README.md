# 10 · Interfaces & Integration (RFC, ALE/IDoc, OData, Web Services)

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

This is the "I" in RICEF: moving data between SAP and other systems.

---

## 1. RFC (Remote Function Call)
- Destination: **SM59** (type 3 = ABAP connection, T = TCP/IP, G/H = HTTP).
- The FM must be **remote-enabled**, with pass-by-value parameters.

| Type | Syntax | Behaviour |
|---|---|---|
| sRFC (synchronous) | `CALL FUNCTION 'X' DESTINATION 'DEST'` | Caller waits, the target must be available |
| aRFC (asynchronous) | `... STARTING NEW TASK 'T1' [CALLING meth ON END OF TASK]` | Parallel, no guarantee of execution |
| tRFC (transactional) | `... IN BACKGROUND TASK` + `COMMIT WORK` | Executed **exactly once**, order not guaranteed. Monitor in **SM58** |
| qRFC (queued) | tRFC + `TRFC_SET_QUEUE_NAME` | Exactly once **in order**. SMQ1 (outbound) / SMQ2 (inbound) |
| bgRFC | Newer replacement for tRFC/qRFC | Better performance & monitoring (SBGRFCMON) |

Special destinations: `NONE` (same system, new session), `BACK` (calling system).

Parallel processing pattern: aRFC with `DESTINATION IN GROUP` (server group, RZ12) and `WAIT UNTIL lv_done = lv_sent`.

## 2. ALE & IDocs
**ALE (Application Link Enabling)** is the framework for distributing data between systems. The **IDoc (Intermediate Document)** is the data container.

### IDoc structure
| Record | Table | Content |
|---|---|---|
| Control record | EDIDC | Sender/receiver, message type, IDoc type, direction, status |
| Data records | EDID4 | Segments with business data (each segment, 1000 chars) |
| Status records | EDIDS | Processing history |

### Objects & transactions
| Object | T-code |
|---|---|
| Segment | WE31 |
| Basic type (IDoc type) | WE30 |
| Extension (custom segments on a standard type) | WE30 |
| Message type | WE81 |
| Link message type ↔ IDoc type | WE82 |
| Logical system | BD54 / SALE |
| Distribution model | BD64 |
| Port | WE21 |
| Partner profile | WE20 |
| Process code (inbound FM link) | WE42 (inbound) / WE41 (outbound) |
| Monitor | WE02 / WE05 / BD87 (reprocess) / WE19 (test tool) |

### Outbound flow
Application → (message control/NACE **or** change pointers BD21/BD52 **or** direct program `MASTER_IDOC_DISTRIBUTE`) → IDoc created (status 01/30) → port → sent (status 03).

### Inbound flow
Received (status 50/64) → process code → inbound FM (e.g. `IDOC_INPUT_ORDERS`) → posted (status **53**) or error (status **51**).

### Key status codes
| Outbound | | Inbound | |
|---|---|---|---|
| 01 | Created | 50 | Added |
| 03 | Data passed to port OK | 51 | **Error, not posted** |
| 12 | Dispatch OK | 53 | **Posted successfully** |
| 30 | Ready for dispatch | 56 | Error in control record |
| 02 / 29 | Error in port / ALE | 64 | Ready to be processed |

### Change pointers (master data)
Activate generally (**BD61**) and per message type (**BD50**), set the fields (**BD52**), and run **BD21** (RBDMIDOC) to create IDocs from the change pointers (e.g. MATMAS, DEBMAS).

### IDoc extension
Create a segment (WE31) → create an extension of the basic type (WE30) → link in WE82 → fill the segment in the user exit / BADI of the outbound FM (e.g. EXIT_SAPLVEDC_003) or read it in the inbound exit.

## 3. OData (SAP Gateway) — SEGW
Used by Fiori/UI5 and external apps over REST/HTTP.
- Project in **SEGW**: data model (entity types, entity sets, associations) → generate runtime artifacts (**MPC / DPC** classes, with `_EXT` classes for your code) → register the service in **/IWFND/MAINT_SERVICE** → test in **/IWFND/GW_CLIENT**.
- CRUD methods to redefine in `*_DPC_EXT`:
  `<entityset>_GET_ENTITYSET` (GET all / query), `_GET_ENTITY` (GET by key), `_CREATE_ENTITY` (POST), `_UPDATE_ENTITY` (PUT/PATCH), `_DELETE_ENTITY` (DELETE).
- Query options: `$filter`, `$top`, `$skip`, `$orderby`, `$expand`, `$select`, `$count`, `$format=json`.
- Deep insert: `CREATE_DEEP_ENTITY`. Batch: `$batch`. Errors: `/IWBEP/CX_MGW_BUSI_EXCEPTION`.
- In S/4HANA, the modern way is **CDS + RAP** (OData V4) or `@OData.publish: true` (older).

## 4. Web services / SOAP / proxies
- **Service provider**: expose an FM/BAPI as a web service (SE80 wizard), configure the endpoint in **SOAMANAGER**.
- **Consumer proxy**: generate from a WSDL, configure the logical port in SOAMANAGER.
- **SAP PI/PO / CPI** (middleware): ABAP proxies generated in **SPROXY**, monitored in SXMB_MONI.

## 5. Files & other techniques
- Application server files (AL11, OPEN DATASET), FTP/SFTP via jobs.
- HTTP client: `CL_HTTP_CLIENT` (create_by_url / by_destination) for calling REST APIs. JSON via `/UI2/CL_JSON`.

---

## Interview Q&A
**Q: Difference between tRFC and qRFC?**
A: Both guarantee execution exactly once. qRFC also guarantees the **order** of execution, using queues.

**Q: An inbound IDoc is in status 51. What do you do?**
A: Check the status record message in WE02, then fix the root cause (master data, config, mapping, or code). Debug through WE19 with the inbound FM if needed, then reprocess in BD87.

**Q: How do you add a custom field to a standard IDoc?**
A: Create a custom segment (WE31), create an extension of the basic type (WE30), link the extension to the message type (WE82), and fill or read the segment in the exit/BADI of the outbound or inbound function module. Also update the partner profile.

**Q: What are change pointers?**
A: Records of master data changes (table BDCP2) that let you send only changed objects via IDoc. Activate in BD61/BD50/BD52, process with BD21.

**Q: Explain the steps to create an OData service.**
A: SEGW project → define entities/entity sets (import from DDIC/RFC) → generate MPC/DPC → implement the methods in DPC_EXT → register in /IWFND/MAINT_SERVICE → test in /IWFND/GW_CLIENT.

**Q: What are MPC and DPC classes?**
A: MPC (Model Provider Class) defines the metadata/model. DPC (Data Provider Class) has the CRUD logic. You code only in the _EXT subclasses so that regeneration doesn't overwrite your code.

**Q: How do you call an external REST API from ABAP?**
A: Create an HTTP destination (SM59 type G), use CL_HTTP_CLIENT=>create_by_destination, set the method, headers and body, call send/receive, then parse the JSON response with /UI2/CL_JSON.
