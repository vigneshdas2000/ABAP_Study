# 10 · Interfaces & Integration (RFC, ALE/IDoc, OData, Web Services)

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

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

## Interview Q&A (basics)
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

---

## Deep dive (5+ years)

### Integration architecture decisions
| Need | Typical choice |
|---|---|
| SAP ↔ SAP, master data distribution | ALE/IDoc (or SOAP / DRF in S/4 for BP and material) |
| SAP ↔ external, asynchronous, guaranteed delivery | IDoc or proxy via middleware (SAP Integration Suite / CPI, PI/PO) |
| Real-time read/write from UI or apps | OData (RAP / Gateway) |
| Real-time system call, synchronous | RFC/BAPI (SAP-to-SAP) or REST/SOAP API |
| Event-driven | SAP Event Mesh / Advanced Event Mesh with RAP business events (`RAISE ENTITY EVENT`) |
| Bulk files | File interface via middleware (SFTP) or the application server + job |
Senior criteria: synchronous vs asynchronous coupling, guaranteed delivery and ordering (EO vs EOIO), error handling and reprocessing ownership, monitoring (who watches it?), volume and latency, security (auth, certificates), and clean core (released APIs in S/4: the **SAP Business Accelerator Hub** catalog).

### IDoc deep dive
- **Outbound generation methods**: message control (NAST/output management), change pointers (BD21), ALE direct (`MASTER_IDOC_DISTRIBUTE` from custom code), and standard send programs (BD10/BD12/BD14).
- **Filtering & conversion** in the distribution model (BD64 filters), segment filtering (BD56) and field conversion (BD62/BD79), configured instead of coded.
- **Serialisation**: message type serialisation (BD44/BD47) or qRFC-based (inbound queue) to keep order (e.g. a material change before an order).
- **Performance**: packet size in the partner profile (IDocs per RFC call), "collect IDocs" vs immediately, parallel inbound processing (BD20 / RBDAPP01 with packet size and parallelism), and change pointer table reorganisation (BD22).
- **Custom IDoc** (when there's no standard): segment + basic type + message type + an inbound FM with the standard interface (`IDOC_INPUT_<MSG>`: INPUT_METHOD, MASS_PROCESSING, tables IDOC_CONTRL/IDOC_DATA/IDOC_STATUS/RETURN_VARIABLES), a process code (WE42) and the FM attributes (BD51, WE57).
- Error handling setup: **workflow error notification** in the partner profile (post-processing agent), so a 51 status creates a work item for the business team.
- **Archiving** IDocs (object IDOC) and status tables. Huge EDIDS/EDID4 tables hurt performance.

### OData / Gateway deep dive
- **Architecture**: Gateway hub (embedded vs central hub deployment), system aliases, **/IWFND/** (frontend: service catalog, metadata cache, error log) vs **/IWBEP/** (backend: model and data provider).
- **Caches**: metadata caches on both sides. A changed model needs a cache cleanup (`/IWFND/CACHE_CLEANUP`, `/IWBEP/CACHE_CLEANUP`), otherwise the UI sees the old metadata.
- **Performance**: implement `$top/$skip` (paging) and `$filter` pushdown (`io_tech_request_context->get_osql_where_clause( )`) instead of fetching everything and filtering in ABAP. `$expand`: implement GET_EXPANDED_ENTITYSET for N+1 avoidance. `$batch` for UI round trips. Soft-state for session reuse.
- **ETag / concurrency**: optimistic locking with an ETag field (a last-changed timestamp). The client sends `If-Match`, and you get a `412 Precondition Failed` on conflict.
- **Security**: authorisations (S_SERVICE for the service, plus business authority checks in DPC), CSRF token (`x-csrf-token: fetch`) for modifying requests, and principal propagation from BTP.
- **OData V4 & RAP**: the service binding replaces SEGW. Draft handling, side effects and actions/functions are modelled declaratively. V4 is required for many new Fiori Elements floorplans.

### REST / HTTP from ABAP — production-grade
- Outbound: an SM59 type G destination (host, path prefix, SSL client identity, credentials stored securely, not in code), `cl_http_client=>create_by_destination`, or `cl_web_http_client_manager` (cloud-ready). Handle timeouts, retries with backoff, and HTTP status codes.
- JSON: `/ui2/cl_json=>serialize/deserialize` (pretty name modes for camelCase), or `xco_cp_json` / `cl_sxml_string_writer` with `CALL TRANSFORMATION id`.
- Inbound REST: an ICF node (SICF) with a handler class implementing `IF_HTTP_EXTENSION`, or better `CL_REST_HTTP_HANDLER` / RAP web API.
- Certificates in **STRUST** (SSL client PSE). An expired cert is a classic production outage.

### Monitoring & operations
- SRT_MONI / SRT_UTIL (web services), SXMB_MONI (PI proxies), WE05/BD87 (IDocs), SM58 (tRFC), SMQ1/SMQ2 (qRFC), /IWFND/ERROR_LOG (OData), **AIF (Application Interface Framework)**: business-user-friendly monitoring, error handling, value mappings and restart for IDocs/proxies/services. It's a big plus to mention for senior roles.

## Senior interview Q&A
**Q: Orders from an external system must be processed in the same sequence as sent, exactly once. How do you design it?**
A: Use asynchronous messaging with EOIO semantics: an inbound IDoc with qRFC serialisation (or a proxy with EOIO in the middleware) using a queue name per business key (e.g. customer), so ordering is kept per key without fully serialising everything. Monitor with AIF/SMQ2 and define reprocessing ownership.

**Q: An OData list in a Fiori app is slow with large data. What do you check?**
A: Whether GET_ENTITYSET reads everything and applies $filter/$top in ABAP. Push filter and paging to SQL (osql where clause, UP TO / OFFSET), avoid N+1 reads for expands, check the metadata cache and the $batch requests, and in S/4 move to a CDS-based RAP/SADL service where paging and filtering are automatic.

**Q: How do you handle concurrent updates in an OData service?**
A: ETags: expose a version or last-changed timestamp as the ETag. The client sends If-Match, the server compares it and returns 412 on mismatch. In RAP use the `etag master` field with total ETag for draft.

**Q: Status 51 IDocs need to go to the business team, not IT. How?**
A: Configure the post-processing agent in the partner profile (workflow error handling), or use AIF with business-user error views and restart. Provide documentation per error message.

**Q: What would you consider before exposing a Z RFC FM to an external system?**
A: Whether a released API (Business Accelerator Hub) exists; the security (dedicated technical user, minimal authorisations, UCON allowlisting); idempotency; error contract (BAPIRET2); versioning of the interface; volume and timeouts; and whether synchronous coupling is acceptable or a message-based integration via middleware is better.

**Q: The OData service changes aren't visible in the Fiori app. Why?**
A: Metadata cache. Clean up the caches in /IWFND/CACHE_CLEANUP and /IWBEP/CACHE_CLEANUP (and the browser/app cache), and check that the model and runtime artifacts were regenerated and transported.
