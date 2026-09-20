/* ============ CONTENT DATA ============ */
const DATA = [
  {
    id:"reports", letter:"R", name:"Reports", full:"Report programs", blurb:"Classical output, interactive drilldowns, and ALV grids for pulling and presenting business data.",
    levels:[
      { level:"beginner",
        title:"Classical Reports",
        dek:"The foundation of ABAP reporting: SELECTION-SCREEN input, an internal table, and WRITE-based list output driven by report events.",
        theory:`<p>A classical report is a list-based ABAP program executed with SUBMIT or from a transaction code, built around a fixed sequence of reporting events: <code>INITIALIZATION</code>, <code>AT SELECTION-SCREEN</code>, <code>START-OF-SELECTION</code>, and <code>END-OF-SELECTION</code>. The selection screen is declared with <code>PARAMETERS</code> and <code>SELECT-OPTIONS</code>, which the runtime renders automatically as input fields with F4 help.</p>
        <p>Data retrieval happens in <code>START-OF-SELECTION</code>, typically an <code>OPEN CURSOR</code> / <code>SELECT ... INTO TABLE</code> against transparent tables, followed by list formatting in <code>END-OF-SELECTION</code> using <code>WRITE</code>, <code>ULINE</code>, and <code>SKIP</code>. Page control is handled with <code>TOP-OF-PAGE</code> and <code>END-OF-PAGE</code> events, and the system list is a genuinely different rendering path from ALV — no grid control, no toolbar, just a formatted text list.</p>
        <ul>
          <li>Report events fire in a fixed order regardless of how they are coded in the source</li>
          <li>SELECT-OPTIONS auto-generate a range table structure (SIGN, OPTION, LOW, HIGH)</li>
          <li>AUTHORITY-CHECK belongs in START-OF-SELECTION, before any data is read</li>
        </ul>`,
        code:`REPORT zr_material_list.

TABLES: mara.

SELECT-OPTIONS: s_matnr FOR mara-matnr,
                s_mtart FOR mara-mtart.

DATA: gt_mara TYPE TABLE OF mara,
      gs_mara TYPE mara.

INITIALIZATION.
  s_mtart-sign   = 'I'.
  s_mtart-option = 'EQ'.
  s_mtart-low    = 'FERT'.
  APPEND s_mtart TO s_mtart[].

START-OF-SELECTION.
  AUTHORITY-CHECK OBJECT 'M_MATE_STA'
    ID 'ACTVT' FIELD '03'.
  IF sy-subrc <> 0.
    MESSAGE 'No display authorization' TYPE 'E'.
  ENDIF.

  SELECT * FROM mara
    INTO TABLE gt_mara
    WHERE matnr IN s_matnr
      AND mtart IN s_mtart.

END-OF-SELECTION.
  IF gt_mara IS INITIAL.
    WRITE: / 'No materials found for selection'.
  ELSE.
    LOOP AT gt_mara INTO gs_mara.
      WRITE: / gs_mara-matnr, gs_mara-mtart, gs_mara-matkl.
    ENDLOOP.
  ENDIF.

TOP-OF-PAGE.
  WRITE: / 'Material Master List'  COLOR 1.
  ULINE.`,
        scenario:`A manufacturing client asks for a quick "material master audit" program: given a plant and material type range, list every material with its base unit and MRP controller so the planning team can eyeball data quality before a stock take. This is exactly a classical-report job — no drilldown, no export needs, just a filtered flat list run from SE38/SA38 by a power user twice a month. Building it as ALV would be over-engineering; a classical WRITE-based list with SELECT-OPTIONS and a TOP-OF-PAGE header ships in under an hour and matches how the report is actually consumed.`
      },
      { level:"intermediate",
        title:"Interactive Reports",
        dek:"Basic lists that respond to user clicks — hotspots and secondary lists driven by AT LINE-SELECTION and HIDE.",
        theory:`<p>Interactive reporting layers drill-down behavior onto the classical list model. The <code>HIDE</code> statement stores field values against the current output line so they can be retrieved later when the user double-clicks or places the cursor on that line and presses Enter — this fires the <code>AT LINE-SELECTION</code> event, and the value last HIDden for that line becomes available again in the program.</p>
        <p>Each drill-down produces a secondary list, tracked internally by <code>sy-lsind</code> (list index), so a user can drill three or four levels deep — header to line item to schedule line, for example — and navigate back with the standard toolbar "Back" button, which SAP manages automatically. <code>AT USER-COMMAND</code> handles custom GUI status buttons the developer defines via a PF-STATUS.</p>
        <ul>
          <li>HIDE must execute on every line that should be clickable, inside the loop that writes it</li>
          <li>sy-lsind tells you which drill-down level you are currently building</li>
          <li>SET PF-STATUS lets you add custom toolbar buttons handled in AT USER-COMMAND</li>
        </ul>`,
        code:`REPORT zr_sales_drill.

TABLES: vbak.
DATA: gt_vbak TYPE TABLE OF vbak,
      gs_vbak TYPE vbak,
      gt_vbap TYPE TABLE OF vbap,
      gs_vbap TYPE vbap,
      gv_vbeln TYPE vbak-vbeln.

SELECT-OPTIONS: s_vkorg FOR vbak-vkorg.

START-OF-SELECTION.
  SELECT * FROM vbak INTO TABLE gt_vbak
    WHERE vkorg IN s_vkorg.

END-OF-SELECTION.
  LOOP AT gt_vbak INTO gs_vbak.
    WRITE: / gs_vbak-vbeln, gs_vbak-kunnr, gs_vbak-netwr.
    HIDE gs_vbak-vbeln.
  ENDLOOP.

AT LINE-SELECTION.
  CASE sy-lsind.
    WHEN 1.
      gv_vbeln = gs_vbak-vbeln.
      SELECT * FROM vbap INTO TABLE gt_vbap
        WHERE vbeln = gv_vbeln.
      WRITE: / 'Line items for order', gv_vbeln COLOR 3.
      LOOP AT gt_vbap INTO gs_vbap.
        WRITE: / gs_vbap-posnr, gs_vbap-matnr, gs_vbap-kwmeng.
        HIDE gs_vbap-matnr.
      ENDLOOP.
    WHEN 2.
      MESSAGE gs_vbap-matnr TYPE 'I'.
  ENDCASE.`,
        scenario:`A sales support team wants one screen where they can see all sales orders for a sales org, click into an order to see its line items, and click a line item to see the material's plant stock — without three separate transactions. Interactive reporting is a natural fit here because the drill path is shallow (order → item → stock) and the audience is internal power users comfortable with a classic SAP list. In real projects this pattern is often a stopgap before a proper ALV or Fiori app is funded, since it needs almost no UI investment to deliver genuine navigation value.`
      },
      { level:"advanced",
        title:"ALV Reports (OO &amp; CDS-driven)",
        dek:"Object-oriented ALV Grid with CL_GUI_ALV_GRID / CL_SALV_TABLE, custom field catalogs, and modern CDS-based analytical reporting.",
        theory:`<p>Object-oriented ALV replaces manual list formatting with a reusable grid control. <code>CL_SALV_TABLE</code> gives a fast, low-code grid (sorting, filtering, Excel export, print preview all come free), while <code>CL_GUI_ALV_GRID</code> exposes finer control — editable cells, custom field catalog attributes (<code>fieldcat-edit</code>, <code>fieldcat-hotspot</code>, <code>fieldcat-emphasize</code>), toolbar events, and cell-level event handlers registered via <code>SET HANDLER</code>.</p>
        <p>In S/4HANA, the strategic direction shifts reporting logic into the database layer with CDS views: a CDS consumption view annotated with <code>@Analytics.query: true</code> and UI annotations can be exposed directly as a Fiori Analytical List Page or an ALV output through <code>RAP</code>-based reporting, pushing filtering and aggregation down to HANA instead of looping in ABAP.</p>
        <ul>
          <li>CL_SALV_TABLE for fast, standard-toolbar grids; CL_GUI_ALV_GRID for custom interactivity</li>
          <li>Field catalog controls column behavior: edit, hotspot, checkbox, currency/quantity reference fields</li>
          <li>CDS views push aggregation to the database, reducing ABAP-side looping for large datasets</li>
        </ul>`,
        code:`REPORT zr_alv_stock_oo.

DATA: gt_mard TYPE TABLE OF mard,
      go_alv  TYPE REF TO cl_salv_table.

SELECT-OPTIONS: s_werks FOR mard-werks.

START-OF-SELECTION.
  SELECT * FROM mard INTO TABLE gt_mard
    WHERE werks IN s_werks
      AND labst > 0.

  TRY.
      cl_salv_table=>factory(
        IMPORTING r_salv_table = go_alv
        CHANGING  t_table      = gt_mard ).

      go_alv->get_functions( )->set_all( abap_true ).

      DATA(lo_columns) = go_alv->get_columns( ).
      lo_columns->set_optimize( abap_true ).
      lo_columns->get_column( 'LABST' )->set_short_text( 'Stock' ).

      DATA(lo_events) = go_alv->get_event( ).
      SET HANDLER on_double_click FOR lo_events.

      go_alv->display( ).
    CATCH cx_salv_msg INTO DATA(lx_msg).
      MESSAGE lx_msg->get_text( ) TYPE 'E'.
  ENDTRY.

CLASS lcl_handler DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS on_double_click
      FOR EVENT double_click OF cl_salv_events_table
      IMPORTING row column.
ENDCLASS.
CLASS lcl_handler IMPLEMENTATION.
  METHOD on_double_click.
    CALL TRANSACTION 'MMBE'.
  ENDMETHOD.
ENDCLASS.`,
        scenario:`A plant maintenance rollout needs a stock-overview dashboard that planners will live in all day: sortable columns, Excel export, red highlighting for below-safety-stock materials, and a double-click that jumps straight into MMBE. This is squarely OO-ALV territory — CL_SALV_TABLE gets the base grid and toolbar for free, and a registered double_click event handler adds the transaction jump without building any custom UI chrome. On a newer S/4HANA project, the same requirement is increasingly delivered as a CDS-based Fiori Analytical List Page instead, with ABAP's role shrinking to exposing the CDS view and handling any custom actions via a RAP behavior implementation.`
      },
      { level:"expert",
        title:"Background Processing &amp; Performance Tuning",
        dek:"Running reports as background jobs, parallel processing for large datasets, and the profiling tools that catch performance problems before go-live.",
        theory:`<p>Most production reports don't run in the foreground at all — they're scheduled as background jobs via <code>SM36</code> (define job, assign a variant created in the report's selection screen with SAVE, set a start condition) and monitored in <code>SM37</code>. A report intended for scheduling should never assume a dialog user is present: avoid <code>WRITE</code> for anything the job depends on programmatically, route output to spool or a file, and use <code>MESSAGE ... TYPE 'I'</code> sparingly since interactive messages behave differently in background mode.</p>
        <p>For genuinely large datasets, parallel processing splits the workload across multiple background work processes using <code>CALL FUNCTION ... STARTING NEW TASK ... DESTINATION IN GROUP</code> (asynchronous RFC), with a receiving handler collecting results as each task completes — a standard pattern for mass data jobs like period-end valuation runs. Performance profiling itself is done with <code>SAT</code> (formerly SE30, the ABAP runtime analysis trace) to find the actual time-consuming statements, and <code>ST05</code> (SQL trace) to catch expensive or repeated database calls — nested SELECTs inside a loop are the single most common performance defect found this way, fixable by moving to a single SELECT with FOR ALL ENTRIES or a JOIN.</p>
        <ul>
          <li>SM36/SM37 to schedule and monitor background jobs; variants capture selection-screen values for reuse</li>
          <li>Asynchronous RFC (STARTING NEW TASK) parallelizes independent chunks of work across work processes</li>
          <li>SAT (runtime analysis) and ST05 (SQL trace) are the standard tools for diagnosing slow reports</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Parallel processing: splitting a large material list across
*& asynchronous RFC tasks, then collecting results as they finish
*&---------------------------------------------------------------*
DATA: lt_packages TYPE TABLE OF ty_matnr_range,
      lv_free_wp  TYPE i,
      lv_task     TYPE c LENGTH 10,
      lv_taskcnt  TYPE i.

CALL FUNCTION 'SPBT_INITIALIZE'
  EXPORTING
    group_name                    = 'parallel_generators'
  IMPORTING
    free_pbt_wps                  = lv_free_wp
  EXCEPTIONS
    OTHERS                        = 1.

LOOP AT lt_packages INTO DATA(ls_package).
  lv_taskcnt = lv_taskcnt + 1.
  lv_task = |TASK_{ lv_taskcnt }|.

  CALL FUNCTION 'Z_VALUATE_MATERIAL_PACKAGE'
    STARTING NEW TASK lv_task
    DESTINATION IN GROUP 'parallel_generators'
    CALLING valuate_package_done ON END OF TASK
    EXPORTING
      is_range = ls_package
    EXCEPTIONS
      OTHERS   = 1.
ENDLOOP.

FORM valuate_package_done USING p_task.
  DATA: lt_result TYPE TABLE OF zvaluation_result.
  RECEIVE RESULTS FROM FUNCTION 'Z_VALUATE_MATERIAL_PACKAGE'
    TABLES  et_result = lt_result
    EXCEPTIONS OTHERS = 1.
  APPEND LINES OF lt_result TO gt_final_result.
ENDFORM.

*&---------------------------------------------------------------*
*& Avoiding the classic nested-SELECT performance defect
*&---------------------------------------------------------------*
" Bad: SELECT inside a loop — one DB round-trip per material
LOOP AT gt_matnr INTO DATA(ls_matnr).
  SELECT SINGLE * FROM mard INTO @DATA(ls_mard)
    WHERE matnr = @ls_matnr-matnr.
ENDLOOP.

" Good: single set-based SELECT with FOR ALL ENTRIES
IF gt_matnr IS NOT INITIAL.
  SELECT * FROM mard INTO TABLE @DATA(gt_mard)
    FOR ALL ENTRIES IN @gt_matnr
    WHERE matnr = @gt_matnr-matnr.
ENDIF.`,
        scenario:`A fertilizer manufacturer's month-end inventory valuation report works fine in testing against a few hundred materials but times out in production against 80,000, because the original version issued one SELECT per material inside a loop. The fix runs on two tracks: ST05 confirms the database is being hit far more than necessary and the loop is rewritten to a set-based FOR ALL ENTRIES read, and because valuation logic per material is independent, the workload is additionally split into packages processed in parallel via asynchronous RFC — cutting the run from several hours to under twenty minutes, safely within the nightly batch window monitored through SM37.`
      },
    ]
  },
  {
    id:"interfaces", letter:"I", name:"Interfaces", full:"Interface objects", blurb:"IDocs, RFC/BAPI, and OData/Gateway services that move data between SAP and the outside world.",
    levels:[
      { level:"beginner",
        title:"IDocs (Intermediate Documents)",
        dek:"Structure and flow of IDoc-based asynchronous messaging — segments, control records, and the partner profile setup.",
        theory:`<p>An IDoc is SAP's structured container for exchanging business documents (purchase orders, invoices, material master changes) asynchronously between systems, typically over ALE or EDI. Every IDoc has a control record (sender/receiver, message type, IDoc type), one or more data segments defined by a segment type, and a status record trail that shows exactly where processing succeeded or failed (status 51 = error, 53 = successfully processed, etc.).</p>
        <p>Outbound IDocs are triggered by a change pointer or output determination and processed by a function module registered against the message type; inbound IDocs arrive via port/partner profile (WE20) and are dispatched to a posting function module registered in the process code (WE42). <code>WE19</code> is the standard test tool for simulating and reprocessing IDocs without waiting for a real interface trigger.</p>
        <ul>
          <li>WE02/WE05 to monitor IDocs, WE19 to test and reprocess, WE20 for partner profiles</li>
          <li>Status 51 (error) is the first place to look when an inbound IDoc fails to post</li>
          <li>Segments map to a hierarchical structure, not a flat table — parent/child relationships matter</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Inbound IDoc processing function module (custom message type)
*&---------------------------------------------------------------*
FUNCTION z_idoc_input_matmas.
*"------------------------------------------------------
*"  IMPORTING VALUE(INPUT_METHOD) ... IDOC_CONTROL, IDOC_DATA[]
*"  EXPORTING WORKFLOW_RESULT ... IDOC_STATUS[]
*"------------------------------------------------------

  DATA: ls_e1mara TYPE e1mara,
        ls_status TYPE bdidocstat.

  LOOP AT idoc_data INTO DATA(ls_data)
    WHERE segnam = 'E1MARAM'.

    ls_e1mara = ls_data-sdata.

    CALL FUNCTION 'BAPI_MATERIAL_SAVEDATA'
      EXPORTING
        headdata = VALUE bapimathead(
                     material = ls_e1mara-matnr
                     ind_sector = 'M' ).

    IF sy-subrc = 0.
      ls_status-docnum = idoc_control-docnum.
      ls_status-status = '53'.
    ELSE.
      ls_status-docnum = idoc_control-docnum.
      ls_status-status = '51'.
      ls_status-msgty  = 'E'.
    ENDIF.
    APPEND ls_status TO idoc_status.
  ENDLOOP.

ENDFUNCTION.`,
        scenario:`A distribution company connects its SAP ECC system to a legacy warehouse management system that only speaks EDI/ALE. Every goods issue posted in SAP needs to reach the WMS as a shipping notification, and every confirmed pick from the WMS needs to post a goods movement back in SAP. This is a textbook IDoc scenario: outbound message type DESADV fires on delivery creation via output determination, and inbound WMSMOV IDocs post goods movements through a custom function module registered in WE42 — with WE02 as the daily monitoring screen for the interface team when postings fail overnight.`
      },
      { level:"intermediate",
        title:"RFC &amp; BAPI",
        dek:"Remote-enabled function modules and the BAPI standard for synchronous, structured system-to-system calls.",
        theory:`<p>An RFC (Remote Function Call) is any function module marked as remote-enabled, callable synchronously (<code>CALL FUNCTION ... DESTINATION</code>), asynchronously (<code>STARTING NEW TASK</code>), or transactionally (<code>IN BACKGROUND TASK</code>, queued via tRFC/qRFC for guaranteed delivery). A BAPI is a specific, governed category of RFC: a released, stable method on a Business Object that follows SAP's interface conventions — structured import/export parameters, a standard <code>RETURN</code> table for messages, and no implicit COMMIT, meaning the caller must explicitly call <code>BAPI_TRANSACTION_COMMIT</code>.</p>
        <p>Because BAPIs are officially released interfaces, they are the preferred integration point over direct table updates — they enforce business logic, authorization checks, and update consistency that raw SQL would bypass entirely.</p>
        <ul>
          <li>RFC ≠ BAPI: every BAPI is an RFC-enabled function, but not every RFC is a released BAPI</li>
          <li>BAPI_TRANSACTION_COMMIT (or ROLLBACK) is mandatory — BAPIs never auto-commit</li>
          <li>Always check the RETURN table for type 'E'/'A' before assuming success</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Create a sales order via BAPI, called from a custom program
*&---------------------------------------------------------------*
DATA: ls_header  TYPE bapisdhd1,
      lt_items   TYPE TABLE OF bapisditm,
      lt_partner TYPE TABLE OF bapiparnr,
      lt_return  TYPE TABLE OF bapiret2,
      lv_vbeln   TYPE vbeln.

ls_header-doc_type  = 'OR'.
ls_header-sales_org = '1000'.
ls_header-distr_chan = '10'.
ls_header-division  = '00'.

APPEND VALUE bapisditm( itm_number = '000010'
                         material   = 'MAT-1001'
                         target_qty = '10' ) TO lt_items.

APPEND VALUE bapiparnr( partn_role = 'AG'
                         partn_numb = '0000100234' ) TO lt_partner.

CALL FUNCTION 'BAPI_SALESORDER_CREATEFROMDAT2'
  EXPORTING
    order_header_in = ls_header
  IMPORTING
    salesdocument   = lv_vbeln
  TABLES
    order_items_in  = lt_items
    order_partners  = lt_partner
    return          = lt_return.

READ TABLE lt_return TRANSPORTING NO FIELDS
  WITH KEY type = 'E'.
IF sy-subrc <> 0.
  CALL FUNCTION 'BAPI_TRANSACTION_COMMIT'
    EXPORTING wait = abap_true.
  WRITE: / 'Order created:', lv_vbeln.
ELSE.
  CALL FUNCTION 'BAPI_TRANSACTION_ROLLBACK'.
  LOOP AT lt_return INTO DATA(ls_msg) WHERE type = 'E'.
    WRITE: / ls_msg-message.
  ENDLOOP.
ENDIF.`,
        scenario:`A textile company's e-commerce platform needs to create SAP sales orders in real time whenever a customer checks out online. Rather than letting the web platform write directly to SAP tables, the integration team exposes BAPI_SALESORDER_CREATEFROMDAT2 as a remote call, wrapped in a custom RFC-enabled function that translates the platform's JSON payload into BAPI structures. The RETURN table becomes the contract for error handling back to the website — any type 'E' message stops the commit and surfaces a friendly "order could not be placed" message, while a clean run commits and returns the SAP order number to display as a confirmation.`
      },
      { level:"advanced",
        title:"OData Services &amp; SAP Gateway (RAP)",
        dek:"Exposing SAP data as REST-consumable OData services — from classic SEGW to CDS-based RAP business objects.",
        theory:`<p>OData is the REST-based protocol SAP standardized on for Fiori and external consumption. The classic approach uses SEGW (Gateway Service Builder) to generate a Data Provider Class from a data model, with the developer implementing CRUD methods (<code>*_GET_ENTITYSET</code>, <code>*_CREATE_ENTITY</code>) by redefining generated stub methods — essentially hand-wiring each OData operation to backend logic.</p>
        <p>The modern S/4HANA approach is RAP (RESTful ABAP Programming Model): a CDS interface view with <code>@ObjectModel</code> annotations defines the entity, a behavior definition declares supported operations (<code>create</code>, <code>update</code>, <code>delete</code>, validations, determinations), and a behavior implementation class contains the actual logic — with the OData service exposed almost declaratively via a service definition and service binding, dramatically reducing boilerplate compared to SEGW.</p>
        <ul>
          <li>SEGW: manual data provider class, one method per OData operation</li>
          <li>RAP: CDS + behavior definition + behavior implementation, exposed via service binding</li>
          <li>RAP separates transactional logic (behavior) cleanly from the read model (CDS projection)</li>
        </ul>`,
        code:`" --- RAP: Behavior definition (simplified) ---
managed implementation in class zbp_i_salesorder unique;
strict ( 2 );

define behavior for zi_salesorder alias SalesOrder
persistent table zsalesorder
lock master
authorization master ( instance )
{
  create;
  update;
  delete;

  field ( readonly ) OrderId;
  field ( mandatory ) CustomerId, NetAmount;

  determination setDefaults on modify { create; }
  validation checkAmount on save { create; update; }

  mapping for zsalesorder
  {
    OrderId    = order_id;
    CustomerId = customer_id;
    NetAmount  = net_amount;
  }
}

" --- Behavior implementation: validation method ---
METHOD checkAmount.
  READ ENTITIES OF zi_salesorder IN LOCAL MODE
    ENTITY SalesOrder
    FIELDS ( NetAmount )
    WITH CORRESPONDING #( keys )
    RESULT DATA(orders).

  LOOP AT orders INTO DATA(order) WHERE NetAmount <= 0.
    APPEND VALUE #( %tky = order-%tky ) TO failed-salesorder.
    APPEND VALUE #( %tky = order-%tky
                     %msg = NEW /dmo/cm_flight_messages(
                       textid = /dmo/cm_flight_messages=>amount_invalid
                       severity = if_abap_behv_message=>severity-error ) )
           TO reported-salesorder.
  ENDLOOP.
ENDMETHOD.`,
        scenario:`An S/4HANA implementation needs a custom Fiori app for field engineers to create and update service orders from a tablet, with real-time validation (amounts can't be negative, a customer must be active) enforced consistently whether the change comes from the Fiori app, a background job, or another API consumer. This is the case RAP was built for: a single behavior definition and implementation class centralizes create/update/delete logic and validations once, and the same OData service binding backs both the Fiori UI and any other integration — instead of the SEGW-era pattern of re-implementing the same checks in every consuming interface.`
      },
      { level:"expert",
        title:"ABAP Proxies &amp; SAP PI/PO Integration",
        dek:"Synchronous and asynchronous proxy objects generated from a WSDL/message interface, for integrating through SAP Process Orchestration or middleware.",
        theory:`<p>Where IDocs and BAPIs are point-to-point SAP-native mechanisms, ABAP Proxies are the ABAP-side binding to a message interface defined centrally in SAP PI/PO (Process Orchestration) or an external middleware's design layer, generated into ABAP via <code>SPROXY</code> from the interface's XML schema. Outbound proxies are generated classes the developer calls directly like any method; inbound proxies are generated classes the developer implements, invoked automatically when a message arrives — in both directions, the generated class handles serialization to/from the interface's XML structure, so the developer only touches business data, never raw XML.</p>
        <p>Synchronous proxies (request expects an immediate response, used for real-time lookups) differ from asynchronous proxies (fire-and-continue, queued and guaranteed-delivery like IDocs, used for high-volume or non-blocking integration) — the choice is made when the interface is designed in PI/PO's Enterprise Services Repository, not something the ABAP developer decides later. Because the interface contract lives centrally in PI/PO rather than being SAP's own predefined structure (as with IDoc segments), proxies are the standard choice for integrating with third-party or non-SAP systems through a governed middleware layer, especially where message transformation/mapping needs to happen outside of ABAP.</p>
        <ul>
          <li>SPROXY generates the ABAP class from a centrally-defined interface — never hand-write the XML handling</li>
          <li>Synchronous proxies (request/response) vs. asynchronous proxies (queued, guaranteed delivery)</li>
          <li>Message mapping/transformation typically happens in PI/PO itself, not in the ABAP proxy implementation</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Outbound: calling a synchronous proxy generated via SPROXY
*& (class name and structure come from the PI/PO interface design)
*&---------------------------------------------------------------*
DATA: lo_proxy    TYPE REF TO zco_si_credit_check_sync,
      ls_request  TYPE zmt_credit_check_req,
      ls_response TYPE zmt_credit_check_resp.

TRY.
    CREATE OBJECT lo_proxy.

    ls_request-customer_id = ls_order-kunnr.
    ls_request-order_value = ls_order-netwr.

    lo_proxy->si_credit_check_sync(
      EXPORTING output = ls_request
      IMPORTING input  = ls_response ).

    IF ls_response-approved = abap_false.
      MESSAGE 'Credit check declined by external system' TYPE 'E'.
    ENDIF.

  CATCH cx_ai_system_fault INTO DATA(lx_fault).
    MESSAGE lx_fault->get_text( ) TYPE 'E'.
ENDTRY.

*&---------------------------------------------------------------*
*& Inbound: implementing a generated asynchronous proxy class
*& (called automatically by the runtime when a message arrives)
*&---------------------------------------------------------------*
CLASS zco_ci_shipment_notif DEFINITION
  PUBLIC INHERITING FROM cl_proxy_server_base
  FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES zii_shipment_notif.
ENDCLASS.

CLASS zco_ci_shipment_notif IMPLEMENTATION.
  METHOD zii_shipment_notif~si_shipment_notif_async.
    LOOP AT input-shipment_item INTO DATA(ls_item).
      UPDATE zshipment_status
        SET status = 'DISPATCHED'
        WHERE delivery = ls_item-delivery_no
          AND item     = ls_item-item_no.
    ENDLOOP.
  ENDMETHOD.
ENDCLASS.`,
        scenario:`A manufacturing group runs SAP PI/PO as the integration backbone connecting SAP to a third-party carrier-booking platform, a non-SAP quality lab system, and two acquired subsidiaries still on different ERPs — all governed centrally so integration contracts don't sprawl into dozens of bespoke point-to-point connections. A synchronous outbound proxy checks customer credit against an external finance system in real time during order entry, while an asynchronous inbound proxy receives shipment-dispatch confirmations from the carrier platform and updates delivery status — both generated from interface definitions the integration team maintains centrally in PI/PO, so a change to the external system's data format is absorbed in the middleware's mapping layer rather than requiring an ABAP code change.`
      },
    ]
  },
  {
    id:"conversions", letter:"C", name:"Conversions", full:"Conversion programs (BDC)", blurb:"Batch input techniques for loading legacy or third-party data through standard SAP transactions.",
    levels:[
      { level:"beginner",
        title:"Flat File Upload Basics",
        dek:"Reading external data into ABAP with GUI_UPLOAD / OPEN DATASET as the first step before any conversion technique.",
        theory:`<p>Before any batch input technique runs, the source data has to get into an internal table. For a file on the user's local PC, <code>GUI_UPLOAD</code> (or the OO wrapper <code>CL_GUI_FRONTEND_SERVICES=>GUI_UPLOAD</code>) reads a CSV or tab-delimited file into a table matching the file's column structure. For files sitting on the application server — the far more common pattern for scheduled/background loads — <code>OPEN DATASET ... FOR INPUT</code> reads line by line in binary or text mode.</p>
        <p>Good practice separates this raw upload step from the conversion logic itself: read into a staging structure that mirrors the file exactly, validate and map each field (data type conversions, leading zeros, date formats), and only then hand a clean internal table to the batch input or BAPI layer. Mixing file-parsing and posting logic in one loop is the most common source of hard-to-debug conversion programs.</p>
        <ul>
          <li>GUI_UPLOAD/GUI_DOWNLOAD for presentation server (local PC) files</li>
          <li>OPEN DATASET for application server files — the standard for background jobs</li>
          <li>Always stage and validate before posting; never parse and post in the same loop</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Staging: read app-server file, validate, before BDC/BAPI posting
*&---------------------------------------------------------------*
TYPES: BEGIN OF ty_staging,
         matnr TYPE string,
         werks TYPE string,
         menge TYPE string,
       END OF ty_staging.

DATA: lt_raw     TYPE TABLE OF string,
      ls_staging TYPE ty_staging,
      lt_staging TYPE TABLE OF ty_staging,
      lv_line    TYPE string.

OPEN DATASET '/usr/sap/interfaces/in/stock_load.csv'
  FOR INPUT IN TEXT MODE ENCODING DEFAULT.

IF sy-subrc <> 0.
  MESSAGE 'File could not be opened' TYPE 'E'.
ENDIF.

DO.
  READ DATASET '/usr/sap/interfaces/in/stock_load.csv' INTO lv_line.
  IF sy-subrc <> 0.
    EXIT.
  ENDIF.

  SPLIT lv_line AT ';' INTO ls_staging-matnr
                             ls_staging-werks
                             ls_staging-menge.

  " Validation before it ever reaches conversion logic
  IF ls_staging-matnr IS INITIAL OR ls_staging-menge CO '0123456789.'.
    APPEND VALUE ty_staging( matnr = ls_staging-matnr ) TO lt_staging.
  ENDIF.
ENDDO.

CLOSE DATASET '/usr/sap/interfaces/in/stock_load.csv'.`,
        scenario:`During a legacy-system cutover, the client's warehouse team exports opening stock balances as a CSV from their old system every night for two weeks while the new SAP system is validated in parallel. The conversion team builds a staging program that reads the file from the application server, checks each row (valid material number, numeric quantity, known plant), and writes clean rows plus a separate error report to a review folder — before any BDC or BAPI posting is even attempted, so business users can fix source-data issues without touching SAP at all.`
      },
      { level:"intermediate",
        title:"BDC — Call Transaction Method",
        dek:"Simulating user input into a standard transaction screen-by-screen, synchronously, with immediate error feedback.",
        theory:`<p>The Call Transaction method builds a BDC table (<code>BDCDATA</code>) describing exactly what a user would type and click through a transaction — program name, screen number, and field values or function codes (<code>BDC_OKCODE</code>) for each screen — then plays it back with <code>CALL TRANSACTION 'XXXX' USING lt_bdcdata MODE 'N'/'A'/'E'</code>. Mode 'N' (no display) is fastest for mass loads; mode 'A' shows every screen (used for development/debugging); mode 'E' shows screens only on error.</p>
        <p>Because it runs synchronously within the calling program, Call Transaction gives immediate <code>sy-subrc</code> and message feedback per record, which is exactly why it's the default choice for real-time or near-real-time conversions where the caller needs to know success/failure record by record — at the cost of the caller being responsible for collecting and reporting errors itself, since there's no automatic session log.</p>
        <ul>
          <li>BDCDATA rows carry either field-value pairs or the BDC_OKCODE for the screen</li>
          <li>Mode 'N' for silent mass runs, 'A' to watch every screen while building/testing</li>
          <li>Errors are caught with MESSAGES INTO or CT_MESSAGES — no automatic log unlike the session method</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Call Transaction: create a material master extension (MM01)
*&---------------------------------------------------------------*
DATA: lt_bdcdata TYPE TABLE OF bdcdata,
      ls_bdcdata TYPE bdcdata,
      lt_msg     TYPE TABLE OF bdcmsgcoll.

DEFINE bdc_field.
  CLEAR ls_bdcdata.
  ls_bdcdata-fnam = &1.
  ls_bdcdata-fval = &2.
  APPEND ls_bdcdata TO lt_bdcdata.
END-OF-DEFINITION.

DEFINE bdc_screen.
  CLEAR ls_bdcdata.
  ls_bdcdata-program  = &1.
  ls_bdcdata-dynpro   = &2.
  ls_bdcdata-dynbegin = 'X'.
  APPEND ls_bdcdata TO lt_bdcdata.
END-OF-DEFINITION.

bdc_screen 'SAPLMGMM' '0060'.
bdc_field  'BDC_CURSOR' 'RMMG1-MTART'.
bdc_field  'BDC_OKCODE' '=AUSW'.
bdc_field  'RMMG1-MATNR' 'MAT-2001'.
bdc_field  'RMMG1-MTART' 'HALB'.
bdc_field  'RMMG1-WERKS' '1000'.

bdc_screen 'SAPLMGMM' '0070'.
bdc_field  'BDC_OKCODE' '=ENTR'.
bdc_field  'MSICHTAUSW-KZSEL(02)' 'X'.

bdc_screen 'SAPLMGMM' '4004'.
bdc_field  'BDC_OKCODE' '=BU'.
bdc_field  'MARA-MEINS' 'KG'.

CALL TRANSACTION 'MM01' USING lt_bdcdata
  MODE 'N' UPDATE 'S'
  MESSAGES INTO lt_msg.

IF sy-subrc = 0.
  WRITE: / 'Material extended successfully'.
ELSE.
  LOOP AT lt_msg INTO DATA(ls_msg) WHERE msgtyp = 'E'.
    WRITE: / ls_msg-msgv1, ls_msg-msgv2.
  ENDLOOP.
ENDIF.`,
        scenario:`A fertilizer manufacturer's plant extension project needs to extend 3,000 existing materials to a new plant, with the business team wanting to run the load in a maintenance window and get an immediate pass/fail count per material rather than waiting to review a session log the next morning. Call Transaction in mode 'N' fits this: the conversion program loops through the staged records, calls MM01 for each, checks sy-subrc, and builds a live success/error report — with only the failed materials (a small fraction, usually data-quality issues) requiring manual follow-up.`
      },
      { level:"advanced",
        title:"BDC Session Method &amp; BAPI-Based Conversions",
        dek:"Batch session processing for high-volume, asynchronous loads, and when to prefer BAPI-based conversions over screen simulation entirely.",
        theory:`<p>The session method builds the same kind of <code>BDCDATA</code> table but doesn't execute it immediately — instead <code>BDC_OPEN_GROUP</code>, <code>BDC_INSERT</code>, and <code>BDC_CLOSE_GROUP</code> write the transactions into a batch input session queued for background processing (SM35), which is then processed asynchronously, often by a background job or an operator. This decouples the (fast) generation step from the (slower) actual posting, and produces a durable session log that can be reprocessed, corrected, and reprocessed again without regenerating BDC data — the standard choice for very high-volume, non-time-critical conversions like a full legacy data migration.</p>
        <p>For any object where a released BAPI exists, the more resilient modern practice is to skip screen simulation entirely and call the BAPI directly (see Interfaces → RFC/BAPI) — BAPIs are stable against screen layout/transaction variant changes that silently break BDC programs, run faster since there's no screen rendering overhead, and give structured RETURN messages instead of parsed screen-message text. BDC (either method) remains necessary chiefly where no BAPI covers the transaction, or where the transaction's custom screen enhancements must be exercised exactly as a user would.</p>
        <ul>
          <li>Session method: BDC_OPEN_GROUP → BDC_INSERT (per record) → BDC_CLOSE_GROUP, processed via SM35</li>
          <li>Session log is persistent and reprocessable — well suited to overnight/weekend cutover loads</li>
          <li>Prefer a BAPI over BDC whenever one exists — more stable, faster, structured error handling</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Session method: queue thousands of BDC transactions for SM35
*&---------------------------------------------------------------*
DATA: lt_bdcdata TYPE TABLE OF bdcdata.

CALL FUNCTION 'BDC_OPEN_GROUP'
  EXPORTING
    client   = sy-mandt
    group    = 'ZMM_MIGRATION'
    user     = sy-uname
    keep     = 'X'
    holddate = sy-datum.

LOOP AT gt_staging INTO DATA(ls_staging).
  CLEAR lt_bdcdata.
  PERFORM build_bdc_data
    USING ls_staging
    CHANGING lt_bdcdata.   " fills BDCDATA exactly as in call-transaction example

  CALL FUNCTION 'BDC_INSERT'
    EXPORTING
      tcode     = 'MM01'
    TABLES
      dynprotab = lt_bdcdata.
ENDLOOP.

CALL FUNCTION 'BDC_CLOSE_GROUP'.

WRITE: / 'Session ZMM_MIGRATION queued —',
         lines( gt_staging ), 'records — process via SM35'.

*&---------------------------------------------------------------*
*& Preferred alternative where a BAPI exists: direct BAPI call
*&---------------------------------------------------------------*
LOOP AT gt_staging INTO ls_staging.
  CALL FUNCTION 'BAPI_MATERIAL_SAVEDATA'
    EXPORTING
      headdata = VALUE bapimathead(
        material   = ls_staging-matnr
        ind_sector = 'M'
        matl_type  = 'HALB' )
    TABLES
      return = gt_return.
  " No screen simulation, no session — structured RETURN handling
ENDLOOP.`,
        scenario:`An agro-chemicals company migrating from a homegrown ERP to SAP has 40,000 vendor master records to load over a single cutover weekend, most of them going through a heavily customized XK01 with plant-specific screen enhancements that have no BAPI equivalent. The conversion team uses the session method: BDC data is generated for all 40,000 records in a fast batch run Friday night, the session is processed unattended over the weekend via a scheduled SM35 job, and Monday morning the team reprocesses only the ~200 records that failed (mostly duplicate tax IDs) after a one-line data fix — something the call-transaction method's live, unattended-unfriendly execution model would have made far riskier for a weekend window.`
      },
      { level:"expert",
        title:"Direct Input Method &amp; SAP S/4HANA Migration Cockpit",
        dek:"The third BDC-family technique for very high-volume loads, and how SAP's modern Migration Cockpit (LTMC) reframes conversion work entirely.",
        theory:`<p>Direct Input is the third classic conversion technique alongside Call Transaction and the Session method, but works differently from both: instead of simulating screens at all, SAP-delivered Direct Input programs (e.g. <code>RFBIBL00</code> for FI documents, <code>RVAFSN00</code> pattern for material data) write directly into the application's database tables using the same internal function modules the transaction itself calls, skipping screen processing entirely. This makes it substantially faster than screen simulation for the specific objects SAP has built a Direct Input program for, at the cost of much less flexibility — you can only use Direct Input where SAP has delivered a program for that object (invoked via <code>BMV0</code>, the Direct Input monitor), and can't easily extend it to cover custom screen fields the way a hand-built BDC recording can.</p>
        <p>SAP's strategic direction for S/4HANA data migration is the Migration Cockpit (<code>LTMC</code>, with migration object definitions maintained in <code>LTMOM</code>) — a template-driven tool where SAP-delivered or custom migration objects define target structures, and business users fill in Excel-based templates that the cockpit validates and loads via API-based methods (BAPIs or the newer Migration Object Modeler transformations) rather than any screen-simulation technique. A custom migration object in LTMOM is itself sometimes built by an ABAP developer wrapping a BAPI or a RAP business object, meaning Migration Cockpit work often means writing the very BAPI-based conversion logic covered earlier, packaged to run inside SAP's governed migration framework instead of a standalone Z-program.</p>
        <ul>
          <li>Direct Input: fastest BDC-family technique, but only where SAP has delivered a program for that object</li>
          <li>BMV0 is the Direct Input monitor — comparable in spirit to SM35 for the session method</li>
          <li>LTMC/LTMOM is SAP's modern, template-driven migration tool — the strategic direction for S/4HANA cutovers</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Direct Input: preparing structures for RFBIBL00 (FI postings)
*& — no BDCDATA, no screen simulation; structures feed the
*& delivered Direct Input program directly
*&---------------------------------------------------------------*
DATA: ls_bbkpf TYPE bbkpf,
      lt_bbseg TYPE TABLE OF bbseg,
      ls_bbseg TYPE bbseg,
      ls_bbtax TYPE bbtax.

ls_bbkpf-stype  = '1'.
ls_bbkpf-tcode  = 'FB01'.
ls_bbkpf-bldat  = sy-datum.
ls_bbkpf-blart  = 'SA'.
ls_bbkpf-bukrs  = '1000'.
ls_bbkpf-waers  = 'INR'.

ls_bbseg-stype  = '2'.
ls_bbseg-newbs  = '40'.
ls_bbseg-newko  = '400000'.
ls_bbseg-wrbtr  = '15000.00'.
APPEND ls_bbseg TO lt_bbseg.

ls_bbseg-newbs  = '50'.
ls_bbseg-newko  = '100000'.
ls_bbseg-wrbtr  = '15000.00'.
APPEND ls_bbseg TO lt_bbseg.

" Records are written to a file/structure read by RFBIBL00,
" then executed and monitored via transaction BMV0.

*&---------------------------------------------------------------*
*& Migration Cockpit: a custom migration object's mapping logic
*& (implemented in a BAdI/class registered against the object
*& in LTMOM — the cockpit calls this during the "Migrate Data" step)
*&---------------------------------------------------------------*
METHOD if_mig_field_mapping_exit~map_value.
  " Custom transformation for a source field the cockpit template
  " doesn't map directly — e.g. deriving a plant from a legacy code
  CASE iv_source_value.
    WHEN 'LEGACY-PLT-A'.
      rv_target_value = '1000'.
    WHEN 'LEGACY-PLT-B'.
      rv_target_value = '2000'.
    WHEN OTHERS.
      rv_target_value = iv_source_value.
  ENDCASE.
ENDMETHOD.`,
        scenario:`A greenfield S/4HANA implementation needs to load two years of historical FI journal entries for audit continuity — nearly two million line items, far beyond what BDC session processing could realistically push through a weekend window. The conversion team uses RFBIBL00 via Direct Input, since FI documents are exactly the kind of high-volume, standard-structure object SAP built a Direct Input program for, monitored through BMV0 with error batches reprocessed in smaller chunks. Separately, the same project's material master and customer master conversions are built as Migration Cockpit objects in LTMC/LTMOM, since S/4HANA's standard migration content already covers those objects out of the box — with one small LTMOM BAdI implementation handling a legacy plant-code translation the standard template didn't anticipate.`
      },
    ]
  },
  {
    id:"enhancements", letter:"E", name:"Enhancements", full:"Enhancement techniques", blurb:"Extending standard SAP behavior without modifying the original code — user exits, BAdIs, and the enhancement framework.",
    levels:[
      { level:"beginner",
        title:"User Exits (SMOD / CMOD)",
        dek:"The classic exit mechanism — SAP-defined function module 'holes' in standard programs, activated via a project in CMOD.",
        theory:`<p>User exits are the oldest enhancement technique still widely encountered in ECC systems: SAP predefines empty function modules (named like <code>EXIT_SAPMV45A_002</code>) inside standard programs, grouped into an enhancement (<code>SMOD</code> object, e.g. <code>V45A0002</code>). A developer creates a project in <code>CMOD</code>, assigns the relevant SMOD enhancement to it, and writes ABAP code inside the include that the exit function module calls — that code only executes if the CMOD project is activated.</p>
        <p>Because the exit points and their import/export parameters are fixed by SAP, user exits offer a constrained but very stable extension surface — you can't change what data is available at the exit, only what you do with it. Finding the right exit for a given transaction typically means searching for the relevant SMOD enhancement via the transaction's package or using tools like <code>SE93</code> → program → searching for "CALL CUSTOMER-FUNCTION" in the source.</p>
        <ul>
          <li>SMOD defines the enhancement and its exit function modules; CMOD is where you implement it</li>
          <li>Only one CMOD project can be active per SMOD enhancement in a system at a time</li>
          <li>Exit parameters are fixed by SAP — you extend behavior, you don't change the interface</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Include ZXVVAU02 — code inside CMOD project for user exit
*& EXIT_SAPMV45A_002 (enhancement V45A0002), sales order save
*&---------------------------------------------------------------*
"  Import parameters available: XVBAK, XVBAP[], XVBPA[] etc.

DATA: lv_custom_flag TYPE c LENGTH 1.

" Business rule: flag rush orders for a specific customer group
READ TABLE xvbpa INTO DATA(ls_partner)
  WITH KEY parvw = 'AG'.

IF sy-subrc = 0.
  SELECT SINGLE kdgrp FROM kna1
    INTO @DATA(lv_kdgrp)
    WHERE kunnr = @ls_partner-kunnr.

  IF lv_kdgrp = 'RUSH'.
    " Update a custom Z-table used by a downstream priority job
    UPDATE zsd_rush_flag
      SET flag = 'X'
      WHERE vbeln = xvbak-vbeln.

    IF sy-subrc <> 0.
      INSERT INTO zsd_rush_flag
        VALUES @( VALUE #( vbeln = xvbak-vbeln flag = 'X' ) ).
    ENDIF.
  ENDIF.
ENDIF.`,
        scenario:`A manufacturing client on an older ECC release needs incoming sales orders from a specific high-priority customer group automatically flagged in a custom tracking table, so a nightly job can push them to the front of the production queue. Since MODIFY on standard tables and standard program changes are off-limits, the developer locates the SD order-save user exit (EXIT_SAPMV45A_002 under enhancement V45A0002), activates a CMOD project, and adds the flagging logic inside the exit — a low-risk change that survives SAP support-pack upgrades because the standard program itself was never touched.`
      },
      { level:"intermediate",
        title:"BAdIs (Business Add-Ins)",
        dek:"Object-oriented, multi-implementation enhancement points — the standard successor to user exits for most new development.",
        theory:`<p>A BAdI is an enhancement spot defined by SAP as an ABAP interface; the enhancement spot is called from standard code at a specific point, and any number of implementations (classes implementing that interface) can be active simultaneously, each optionally scoped by a filter value — unlike a classic user exit, where only one CMOD project can be active. Classic BAdIs (<code>SE18</code>/<code>SE19</code>) predate "new" BAdIs (<code>Enhancement Spot</code>, managed in <code>SE18</code> under the enhancement spot node), which additionally support multiple-use and filter-dependent implementations more cleanly.</p>
        <p>Implementing a BAdI means creating an implementation in SE19, pointing it at the enhancement spot/BAdI definition, and writing the method body of the relevant interface method — the runtime calls every active implementation automatically, no activation project needed beyond the implementation itself being active.</p>
        <ul>
          <li>Multiple implementations can run for the same BAdI, unlike single-project user exits</li>
          <li>Filter-dependent BAdIs let one enhancement spot behave differently per, e.g., sales org or country</li>
          <li>SE18 (definition/enhancement spot) vs SE19 (implementation) — know which tool does which job</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& BAdI implementation class for MD_CHANGE_MRP_DATA
*& (adjusts MRP data during material requirements planning)
*&---------------------------------------------------------------*
CLASS zcl_im_mrp_adjust DEFINITION
  PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_ex_md_change_mrp_data.
ENDCLASS.

CLASS zcl_im_mrp_adjust IMPLEMENTATION.
  METHOD if_ex_md_change_mrp_data~change_mrp_data.
    " Business rule: extend safety stock for a specific plant/mrp-type
    LOOP AT ct_mdpsx INTO DATA(ls_mdpsx)
      WHERE werks = '1000' AND dismm = 'PD'.

      DATA(lv_index) = sy-tabix.
      ls_mdpsx-eismg = ls_mdpsx-eismg * '1.15'.  " +15% safety buffer

      MODIFY ct_mdpsx FROM ls_mdpsx INDEX lv_index.
    ENDLOOP.
  ENDMETHOD.
ENDCLASS.

*&---------------------------------------------------------------*
*& Filter-dependent BAdI: different logic per country
*&---------------------------------------------------------------*
METHOD if_ex_addr_business_data_check~check_address.
  CASE iv_country.
    WHEN 'IN'.
      IF iv_postal_code NP '######'.
        RAISE EXCEPTION TYPE cx_addr_business_data_check.
      ENDIF.
    WHEN 'US'.
      IF iv_postal_code NP '#####'.
        RAISE EXCEPTION TYPE cx_addr_business_data_check.
      ENDIF.
  ENDCASE.
ENDMETHOD.`,
        scenario:`A textile group operating plants in India and the US needs postal-code validation that differs by country, plus a separate, unrelated team needs to add their own address-check logic for a compliance requirement — both hooking into the same standard address-validation point. A classic user exit couldn't support this cleanly since only one implementation can be active; the BAdI (ADDR_BUSINESS_DATA_CHECK equivalent) allows both teams to create independent, filter-dependent implementations that run side by side without either team's code touching or even needing to know about the other's.`
      },
      { level:"advanced",
        title:"Enhancement Framework — Implicit &amp; Explicit Enhancements",
        dek:"Kernel-based enhancement points and sections inserted directly into standard code, plus S/4HANA's newer in-app extensibility model.",
        theory:`<p>Beyond predefined exits and BAdIs, the enhancement framework (since ECC 6.0) lets a developer insert code almost anywhere in a standard program. Explicit enhancement points/sections are pre-marked by SAP inside standard source (visible as highlighted markers in SE38/SE80); implicit enhancement options exist at nearly every method start/end, form start/end, and structure/include boundary, even where SAP placed no explicit marker — accessed via the "Enhancements" menu in the ABAP editor.</p>
        <p>These are the most powerful and most fragile enhancement technique: because they inject code directly adjacent to standard logic rather than through a defined interface, they carry real upgrade risk if SAP restructures the surrounding code, and are generally treated as a last resort after user exits and BAdIs have been ruled out. In S/4HANA, Key User in-app extensibility (custom fields, custom logic via the "Custom Fields and Logic" app) and the RAP-based extensibility model are pushed as the preferred, upgrade-safe alternative wherever the requirement fits that model.</p>
        <ul>
          <li>Explicit enhancement points: pre-marked by SAP, visible in standard source</li>
          <li>Implicit enhancements: unmarked insertion points at method/form/include boundaries — always available</li>
          <li>Last resort after user exits/BAdIs; in S/4HANA, in-app extensibility is preferred where it fits</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Implicit enhancement at the end of a standard method
*& (inserted via Enhancements > Create in the ABAP editor,
*&  generates a named enhancement implementation ZIM_xxx)
*&---------------------------------------------------------------*
METHOD determine_pricing.
  " ... standard SAP pricing logic executes above ...

*  Implicit enhancement point (in method) ZIM_CUSTOM_PRICING_CHECK
    IF iv_sales_org = '1000' AND rv_net_price < 0.
      RAISE EXCEPTION TYPE zcx_pricing_error
        EXPORTING
          textid = zcx_pricing_error=>negative_price_blocked.
    ENDIF.
*  End enhancement point ZIM_CUSTOM_PRICING_CHECK

ENDMETHOD.

*&---------------------------------------------------------------*
*& S/4HANA alternative: Custom Field via Key User Extensibility
*& (no ABAP enhancement needed — configured in the Fiori app,
*&  generates a CDS extend and RAP behavior extension automatically)
*&---------------------------------------------------------------*
" Extend include, generated by the "Custom Fields and Logic" app:
EXTEND VIEW ENTITY I_SalesOrderItem WITH
{
  @ObjectModel.foreignKey.association: '_RushFlag'
  zz1_rushflag_sdi as ZZ1_RushFlag_SDI
}

" Custom logic hook point (RAP determination), also app-generated:
DETERMINATION setRushFlag ON SAVE
{
  " key-user-authored logic bound through the extensibility app
}`,
        scenario:`A brownfield S/4HANA migration project inherits an ECC system riddled with core modifications to SAPMV45A that make every support pack a multi-week regression-testing nightmare. Part of the remediation is converting each modification to the least invasive technique that still meets the requirement: exits that map cleanly to an existing BAdI get reimplemented as BAdIs, one genuinely novel pricing check that has no BAdI hook gets an implicit enhancement at the exact method boundary needed (with a clearly named enhancement ID for traceability), and two requirements turn out to be a perfect fit for the "Custom Fields and Logic" key-user app — moving them out of ABAP development entirely and into config the business can maintain themselves.`
      },
      { level:"expert",
        title:"Append Structures, Customer Includes &amp; Table Enhancements",
        dek:"Adding custom fields to standard tables and structures safely — without core modification — and making sure they actually flow into screens and BAPIs.",
        theory:`<p>Adding a field to a standard table is not itself a core modification when done through SAP's sanctioned extension points. An Append Structure (created via <code>SE11</code>, right-click on the standard table &gt; Append Structure) adds new fields to a transparent table without altering the original table definition, and is the go-to mechanism for tables SAP hasn't already prepared an extension slot for. Many key tables (like <code>MARA</code>, <code>KNA1</code>) instead ship with a predefined Customer Include (a structure like <code>CI_MARA</code>) purpose-built as the extension point — using the CI include where one exists is preferred over an append, since it's the slot SAP explicitly designed for this.</p>
        <p>Adding the field to the table is only step one: for it to be usable end-to-end, it typically also needs adding to any relevant standard screen (via a screen exit or a CI include on a subscreen container, often paired with a user exit or BAdI to handle the PBO/PAI logic for that field), and to any BAPI structure the field should flow through — BAPIs commonly ship their own customer-include-enabled extension structures (e.g. <code>EXTENSIONIN</code>/<code>EXTENSIONOUT</code> parameters) specifically so custom fields can be passed through the standard interface without modifying the BAPI signature itself.</p>
        <ul>
          <li>Append Structure: general-purpose table extension, works on any transparent table</li>
          <li>Customer Include (CI_*): SAP's purpose-built extension slot where one exists — prefer it over an append</li>
          <li>A new field usually needs three pieces: the table field, a screen exit to maintain it, and a BAPI EXTENSIONIN/OUT mapping to transport it through interfaces</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Append structure adding a custom field to MARA
*& (created via SE11; shown here as the resulting DDIC definition)
*&---------------------------------------------------------------*
" Append structure: ZAMARA_CUSTOM on table MARA
"   ZZ_HAZMAT_CLASS   TYPE C LENGTH 4   "Hazmat classification code

*&---------------------------------------------------------------*
*& Populating a custom field on save via a BAdI implementation
*& (MD_CHANGE or the relevant material-master BAdI, PAI handling)
*&---------------------------------------------------------------*
METHOD if_ex_material_bdi~save_data.
  IF cs_marafields-zz_hazmat_class IS INITIAL
     AND cs_maramarc-mtart = 'CHEM'.
    RAISE EXCEPTION TYPE zcx_hazmat_required.
  ENDIF.
ENDMETHOD.

*&---------------------------------------------------------------*
*& Passing the custom field through a BAPI via EXTENSIONIN
*& (standard BAPI extension pattern — no signature change needed)
*&---------------------------------------------------------------*
DATA: ls_ext    TYPE bapiparex,
      lt_extin  TYPE TABLE OF bapiparex,
      ls_custom TYPE zmaterial_ext_fields.

ls_custom-zz_hazmat_class = 'HZ04'.

ls_ext-structure = 'ZMATERIAL_EXT_FIELDS'.
ls_ext-valuepart1 = ls_custom.
APPEND ls_ext TO lt_extin.

CALL FUNCTION 'BAPI_MATERIAL_SAVEDATA'
  EXPORTING
    headdata     = ls_headdata
  TABLES
    extensionin  = lt_extin
    return       = lt_return.`,
        scenario:`A chemicals manufacturer needs a hazardous-materials classification code stored against every material flagged as a chemical, visible on the material master screen, enforced as mandatory for that material type, and carried through to every interface that creates or changes those materials — including the BAPI-based conversion built earlier and the OData service exposing material data to a compliance app. The field is added via an append structure on MARA (no CI_MARA slot existed for this), a BAdI implementation enforces the mandatory rule on save for chemical material types, and the BAPI layer picks it up through the standard EXTENSIONIN structure rather than requiring a modified BAPI signature — so every existing caller of BAPI_MATERIAL_SAVEDATA keeps working unchanged, with the new field simply available to whichever caller chooses to populate it.`
      },
    ]
  },
  {
    id:"forms", letter:"F", name:"Forms", full:"Form objects (SmartForms &amp; Adobe)", blurb:"Layout-driven output design for print and PDF — SmartForms and Adobe Interactive/print forms.",
    levels:[
      { level:"beginner",
        title:"SmartForms Basics",
        dek:"Form Painter fundamentals: pages, windows, and the graphical layout approach that replaced SAPScript's command-line style.",
        theory:`<p>SmartForms (transaction <code>SMARTFORMS</code>) is SAP's graphical form design tool, built around a tree of nodes: Pages (each with a page format and next-page logic), Windows (Main window for flowing text, and secondary windows for fixed-position content like logos or addresses), and inside windows, Text nodes, Table nodes, and Graphic nodes. Unlike SAPScript's largely text-command-driven layout, SmartForms is designed and previewed graphically, with data binding done by dragging fields from the Global Definitions or a driver-program interface into text elements.</p>
        <p>A SmartForm is generated into a function module at activation time, which the driver ABAP program then calls, passing in the data it has already selected — the form itself contains layout and light conditional logic, while heavier data-retrieval logic belongs in the driver program, not the form.</p>
        <ul>
          <li>Main window: only one per page, holds flowing/paginating content (e.g. line items)</li>
          <li>Secondary windows: fixed position, don't flow across pages (letterhead, addresses)</li>
          <li>The form compiles to a function module — the driver program calls that, not the form directly</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Driver program calling a generated SmartForm function module
*&---------------------------------------------------------------*
REPORT zr_smartform_invoice.

DATA: lv_fm_name TYPE rs38l_fnam,
      ls_invoice TYPE zinvoice_header,
      lt_items   TYPE TABLE OF zinvoice_item,
      ls_ctrl    TYPE ssfctrlop,
      ls_output  TYPE ssfcompop.

PARAMETERS: p_vbeln TYPE vbeln OBLIGATORY.

START-OF-SELECTION.
  SELECT SINGLE * FROM zinvoice_header
    INTO ls_invoice WHERE vbeln = p_vbeln.

  SELECT * FROM zinvoice_item
    INTO TABLE lt_items WHERE vbeln = p_vbeln.

  CALL FUNCTION 'SSF_FUNCTION_MODULE_NAME'
    EXPORTING
      formname = 'ZSF_CUSTOMER_INVOICE'
    IMPORTING
      fm_name  = lv_fm_name
    EXCEPTIONS
      OTHERS   = 1.

  ls_ctrl-no_dialog = 'X'.
  ls_output-tddest  = 'LOCL'.

  CALL FUNCTION lv_fm_name
    EXPORTING
      control_parameters = ls_ctrl
      output_options     = ls_output
      is_invoice_header  = ls_invoice
    TABLES
      it_invoice_items    = lt_items
    EXCEPTIONS
      formatting_error    = 1
      internal_error      = 2
      send_error          = 3
      user_canceled       = 4
      OTHERS              = 5.

  IF sy-subrc <> 0.
    MESSAGE ID sy-msgid TYPE sy-msgty NUMBER sy-msgno
      WITH sy-msgv1 sy-msgv2 sy-msgv3 sy-msgv4.
  ENDIF.`,
        scenario:`A client needs a branded customer invoice — logo in the top-right, a fixed company-address block, and a line-item table that correctly continues onto a second page with a repeated header row when an order has many items. This is the classic SmartForms starting point: the logo and address live in secondary windows that stay fixed, the line items go in the Main window as a table node so SmartForms handles pagination automatically, and a thin driver program does nothing but select the invoice data and call the generated function module — keeping layout concerns entirely inside the form.`
      },
      { level:"intermediate",
        title:"SmartForms Driver Logic",
        dek:"Loops, conditions, and global data inside the form itself — where light logic belongs versus what stays in the driver program.",
        theory:`<p>Within the Form Painter, Loop nodes iterate over an internal table passed in via the form's Interface (similar to a function module signature — IMPORTING/TABLES parameters plus Global Definitions for form-local variables). Condition nodes (<code>IF</code>) and Alternative nodes let the layout branch — e.g., only print a "customer copy" watermark if a flag is set — directly in the form tree, without touching ABAP code outside a Code node.</p>
        <p>Code nodes allow small snippets of real ABAP inside the form for logic too fiddly for a pure condition node (running totals, formatting exceptions), but the discipline that keeps SmartForms maintainable is: data selection and business-rule decisions belong in the driver program's ABAP; the form's own logic should stay limited to presentation-level branching (what to show/hide, how to lay it out), since debugging logic buried in a form's Code nodes is considerably harder than debugging a normal ABAP program.</p>
        <ul>
          <li>Loop nodes iterate a TABLES/internal-table parameter passed from the driver program</li>
          <li>Condition/Alternative nodes handle presentation branching directly in the form tree</li>
          <li>Code nodes exist for small logic gaps only — keep real business logic in the driver program</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Driver program: pre-computing what the form only needs to render
*& (business logic stays here, not inside SmartForms Code nodes)
*&---------------------------------------------------------------*
LOOP AT lt_items INTO DATA(ls_item).
  " Running total computed in ABAP, not in a form Code node
  gv_running_total = gv_running_total + ls_item-net_value.
  ls_item-cumulative = gv_running_total.

  " Decide the presentation flag here — form just reads it
  IF ls_item-net_value > gv_high_value_threshold.
    ls_item-highlight = abap_true.
  ENDIF.
  MODIFY lt_items FROM ls_item.
ENDLOOP.

" Passed into the form interface as a TABLES parameter:
CALL FUNCTION lv_fm_name
  EXPORTING
    is_header = ls_header
  TABLES
    it_items  = lt_items    " form Loop node iterates this
  EXCEPTIONS
    OTHERS    = 1.

*&---------------------------------------------------------------*
*& Inside the form's Loop node (pseudo, as configured in Form Painter):
*&   Loop over IT_ITEMS
*&     Condition node: IT_ITEMS-HIGHLIGHT = 'X'
*&       Text node with background color / bold style
*&     Alternative
*&       Text node, standard style
*&   End loop
*&---------------------------------------------------------------*`,
        scenario:`A retail client's delivery note needs to bold and shade any line item over a configurable high-value threshold so warehouse staff visually double-check those picks, and needs a running cumulative weight printed per line for a freight calculation. The team keeps the threshold comparison and the running total calculation in the driver program — computed once, per item, into extra fields on the table — so the form's Loop and Condition nodes only ever check a simple boolean flag and print a pre-computed number, keeping the form itself easy for a functional consultant to maintain later without touching ABAP.`
      },
      { level:"advanced",
        title:"Adobe Forms (Interactive &amp; Print)",
        dek:"XML Forms Architecture (XFA)-based layout via Adobe LiveCycle Designer, with ABAP-side data binding through an interface and form context.",
        theory:`<p>Adobe Forms (transaction <code>SFP</code>) separate the form into an ABAP-side Interface (defining the data structure available to the form, similar to a SmartForm interface) and a Layout designed in Adobe LiveCycle Designer, which is embedded in SAP GUI. Two flavors exist: print forms (non-interactive, rendered to PDF for output, replacing what SmartForms/SAPScript would do) and interactive forms (fillable PDF fields, with the ability to route submitted data back into SAP via a web service or an offline-then-upload process) — the latter being the genuine differentiator over SmartForms, which has no interactive/fillable capability at all.</p>
        <p>Data binding uses an XML schema generated from the ABAP interface; the layout designer binds form fields to nodes in that schema, and at runtime the driver program calls a generated function module (via <code>FP_FUNCTION_MODULE_NAME</code>, mirroring the SmartForms pattern) that renders the ADS (Adobe Document Services) request into a PDF, or for interactive forms, prepares the fillable PDF and processes returned submissions.</p>
        <ul>
          <li>SFP: Interface (data structure) + Layout (LiveCycle Designer), analogous to SmartForms' split</li>
          <li>Interactive forms can be filled offline and submitted back into SAP — SmartForms cannot do this</li>
          <li>Requires Adobe Document Services (ADS) configured on the system — a real infrastructure dependency</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Driver program calling a generated Adobe Form function module
*&---------------------------------------------------------------*
REPORT zr_adobe_purchase_req.

DATA: lv_fm_name    TYPE funcname,
      ls_fp_docparams TYPE sfpdocparams,
      ls_fp_outputparams TYPE sfpoutputparams,
      ls_req        TYPE zpurchase_req_hdr,
      lt_items      TYPE TABLE OF zpurchase_req_item.

PARAMETERS: p_banfn TYPE banfn OBLIGATORY.

START-OF-SELECTION.
  SELECT SINGLE * FROM zpurchase_req_hdr
    INTO ls_req WHERE banfn = p_banfn.
  SELECT * FROM zpurchase_req_item
    INTO TABLE lt_items WHERE banfn = p_banfn.

  ls_fp_outputparams-nodialog = 'X'.
  ls_fp_outputparams-preview  = space.
  ls_fp_outputparams-dest     = 'LOCL'.

  CALL FUNCTION 'FP_JOB_OPEN'
    CHANGING
      ie_outputparams = ls_fp_outputparams.

  CALL FUNCTION 'FP_FUNCTION_MODULE_NAME'
    EXPORTING
      i_name     = 'ZAF_PURCHASE_REQ_APPROVAL'
    IMPORTING
      e_funcname = lv_fm_name.

  ls_fp_docparams-langu = sy-langu.
  ls_fp_docparams-country = 'IN'.

  CALL FUNCTION lv_fm_name
    EXPORTING
      /1bcdwb/docparams  = ls_fp_docparams
      is_header          = ls_req
    TABLES
      it_items           = lt_items
    EXCEPTIONS
      usage_error        = 1
      system_error       = 2
      internal_error     = 3
      OTHERS              = 4.

  CALL FUNCTION 'FP_JOB_CLOSE'.

  " Interactive variant: submitted-data XML is processed via a
  " dedicated web service or PROCESS_XML_FROM_INTERFACE method,
  " mapping fillable fields (e.g. APPROVER_SIGNOFF, COMMENTS)
  " back into the ZPURCHASE_REQ_HDR / _ITEM structures.`,
        scenario:`A plant maintenance approval process needs purchase requisitions above a certain value routed to a department head as a fillable PDF — they need to be able to approve, reject, or add a comment and email the PDF back, even when working offline on a laptop without SAP GUI access. This is squarely an interactive Adobe Forms use case, not SmartForms: the form is designed with genuine input fields (approve/reject radio buttons, a comment text box) bound to the ABAP interface, and a small integration piece (often a background job polling an inbox, or a simple upload step) picks up submitted PDFs and posts the approval decision back into the requisition's Z-table — something no print-only form technology can support.`
      },
      { level:"expert",
        title:"Output Determination (NAST) &amp; Print/Spool Administration",
        dek:"How a form actually gets triggered from a business document — condition-based output determination, message types, and where spool/email delivery is configured.",
        theory:`<p>A SmartForm or Adobe Form is rarely called directly by a driver program the user runs manually in production — for standard business documents (invoices, purchase orders, delivery notes), output is triggered through Output Determination, a condition-technique framework (the same condition-record mechanism used in SD pricing) built around the <code>NAST</code> table. A message type (e.g. <code>RD00</code> for invoices) is configured with condition records (<code>VV31</code>/<code>VV32</code> style transactions, or the newer BRF+-based output determination in S/4HANA) that decide which output type fires for which combination of sales org, customer, document type, and so on.</p>
        <p>Each NAST record carries a processing routine (an ABAP form/function module reference configured in the output type, transaction <code>NACE</code>) that the framework calls, which in turn calls the SmartForm or Adobe Form's function module — meaning the "driver program" pattern shown earlier is, in production, usually this NAST-triggered processing routine rather than a manually-run report. Output can be sent to a printer (spool, monitored via <code>SP01</code>), emailed as a PDF attachment (transmission medium set to external send, using <code>SO_NEW_DOCUMENT_ATT_SEND_API1</code> or the newer BCS class-based API), or both — configured per condition record rather than hardcoded in the form logic.</p>
        <ul>
          <li>NACE is the central transaction for configuring output types, condition records, and processing routines per application</li>
          <li>NAST is the runtime table recording each output determination result — reprocessed via NACE or the document's own output-preview screen</li>
          <li>Transmission medium (print / fax / email / EDI) is a configuration choice per condition record, not something built into the form itself</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Processing routine registered against output type in NACE,
*& called automatically by the NAST/output-determination framework
*&---------------------------------------------------------------*
FORM entry_smartform_invoice USING return_code
                                    us_screen.

  DATA: lv_fm_name TYPE rs38l_fnam,
        ls_ctrl    TYPE ssfctrlop,
        ls_out     TYPE ssfcompop.

  " NAST-* fields are populated by the framework before this routine
  " runs — NAST-OBJKY is the invoice number, NAST-KSCHL the output type
  DATA(lv_vbeln) = nast-objky.

  SELECT SINGLE * FROM zinvoice_header
    INTO @DATA(ls_invoice) WHERE vbeln = @lv_vbeln.

  ls_ctrl-no_dialog = 'X'.
  ls_ctrl-preview   = us_screen.

  " Transmission medium drives output routing:
  CASE nast-nacha.
    WHEN '1'.   " Print
      ls_out-tddest = nast-ldest.
    WHEN '5'.   " External send (email)
      ls_out-tdtitle = 'Customer Invoice'.
  ENDCASE.

  CALL FUNCTION 'SSF_FUNCTION_MODULE_NAME'
    EXPORTING formname = 'ZSF_CUSTOMER_INVOICE'
    IMPORTING fm_name  = lv_fm_name.

  CALL FUNCTION lv_fm_name
    EXPORTING
      control_parameters = ls_ctrl
      output_options      = ls_out
      is_invoice_header   = ls_invoice
    EXCEPTIONS
      OTHERS              = 1.

  return_code = sy-subrc.
ENDFORM.`,
        scenario:`A retail chain's customer invoice needs to print automatically at the shipping-plant printer for domestic orders but go out as an emailed PDF for export orders — with finance also wanting an automatic reprint capability for any invoice a customer later claims they never received. All of this is configured through output determination rather than form or driver-program changes: two condition records on message type RD00 distinguish domestic vs. export (transmission medium print vs. external send), both pointing at the same SmartForm and the same processing routine, and NACE's output-preview screen lets a support user reprocess any historical NAST record on demand — the SmartForm itself never needed to know anything about how or where its output would end up.`
      },
    ]
  },
  {
    id:"workflow", letter:"W", name:"Workflow", full:"SAP Business Workflow", blurb:"Event-driven process automation — routing approvals and tasks through the organization based on business events.",
    levels:[
      { level:"beginner",
        title:"Workflow Fundamentals",
        dek:"Business Objects, events, and the basic idea of a workflow as an event-triggered, task-routing process definition.",
        theory:`<p>SAP Business Workflow automates multi-step business processes by reacting to Business Object events — a Business Object (defined via <code>SWO1</code>, built on BOR — Business Object Repository, or increasingly a class-based object type) raises an event (e.g., "Created", "Released") when something happens, and a workflow definition linked to that event via an event linkage (<code>SWETYPV</code>/transaction <code>SWE2</code>) starts automatically.</p>
        <p>The workflow itself, built in the Workflow Builder (<code>SWDD</code>), is a graphical flow of steps — most commonly Tasks (standard tasks wrapping a method call, or user decisions requiring a person to act) connected by conditions. Each work item generated by a task lands in the assigned agent's SAP Business Workplace inbox, and the workflow log (<code>SWI1</code>/<code>SWIA</code>) gives a full audit trail of who did what, when.</p>
        <ul>
          <li>Business Object + Event is the trigger; event linkage connects that event to a workflow template</li>
          <li>Workflow Builder (SWDD) is where the process graph itself is designed</li>
          <li>Work items land in the SAP Business Workplace inbox of the resolved agent(s)</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Raising a Business Object event from application code
*& (triggers any workflow linked to this event via SWE2)
*&---------------------------------------------------------------*
DATA: ls_objkey TYPE swotobjid.

ls_objkey-objtype = 'ZPUR_REQ'.
ls_objkey-objkey  = p_banfn.

CALL FUNCTION 'SWE_EVENT_CREATE'
  EXPORTING
    objtype        = ls_objkey-objtype
    objkey         = ls_objkey-objkey
    event          = 'REQUESTCREATED'
  EXCEPTIONS
    OTHERS         = 1.

IF sy-subrc <> 0.
  MESSAGE 'Event could not be raised' TYPE 'W'.
ENDIF.

*&---------------------------------------------------------------*
*& Method implementation behind a standard task
*& (called by the workflow runtime when the step executes)
*&---------------------------------------------------------------*
METHOD zpur_req.approve.
  UPDATE zpurchase_req_hdr
    SET status = 'APPROVED'
        approved_by = sy-uname
        approved_on = sy-datum
    WHERE banfn = objkey.
ENDMETHOD.`,
        scenario:`A fertilizer plant wants any purchase requisition over a threshold to automatically notify the relevant department head the moment it's created, rather than relying on someone remembering to check a report. The fix starts at the source: an SWE_EVENT_CREATE call is added right after requisition save, raising a custom REQUESTCREATED event on a Z Business Object, with an event linkage in SWE2 pointing to a (for now, very simple) workflow template that just sends the department head a work item — the first building block before any approval routing logic gets layered on top.`
      },
      { level:"intermediate",
        title:"Workflow Builder — Tasks &amp; Agent Determination",
        dek:"Designing the actual process graph: standard tasks, user decisions, conditions, and rules that determine who gets each work item.",
        theory:`<p>Inside Workflow Builder, a Task can be a Standard Task (calls a Business Object method automatically, no human involved), a User Decision (presents a person with named options like Approve/Reject and branches the workflow based on the choice), or a nested sub-workflow. Conditions and Fork steps let the graph branch on business data — e.g., route differently based on requisition value — while Loop steps repeat a set of steps until a condition is met.</p>
        <p>Agent determination decides who actually receives a work item: it can be a fixed user/position, an organizational rule evaluated at runtime (e.g., "requester's manager", resolved via the organizational structure in PPOME), or a responsibility rule based on data values (e.g., cost-center-owner lookup). Getting agent determination right — especially handling the case where no agent resolves, which routes to a fallback "general task" inbox — is usually where real-world workflow projects spend the most debugging time.</p>
        <ul>
          <li>User Decision tasks branch the workflow based on a human's choice among named options</li>
          <li>Agent determination can be a fixed user, an org-structure rule, or a data-driven responsibility rule</li>
          <li>An unresolved agent falls back to a general task inbox — always design and test for that case</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Agent determination rule (custom responsibility rule),
*& implemented as a function module registered in PFAC
*&---------------------------------------------------------------*
FUNCTION z_wf_rule_req_approver.
*"----------------------------------------------------------------
*"  IMPORTING VALUE(REQ_KEY) TYPE BANFN
*"  TABLES ACTOR_TAB STRUCTURE SWHACTOR
*"----------------------------------------------------------------

  DATA: lv_kostl TYPE kostl,
        lv_owner TYPE pernr_d.

  SELECT SINGLE kostl FROM zpurchase_req_hdr
    INTO lv_kostl WHERE banfn = req_key.

  SELECT SINGLE verak FROM csks
    INTO lv_owner WHERE kostl = lv_kostl
                    AND kokrs = '1000'.

  IF lv_owner IS NOT INITIAL.
    APPEND VALUE swhactor( otype = 'US' objid = lv_owner )
      TO actor_tab.
  ENDIF.

  " If actor_tab stays empty here, the work item falls back
  " to the general task inbox — always handle this case upstream
  " with a monitoring report against SWI2_FREQ / SWI2_DIAG.

ENDFUNCTION.`,
        scenario:`A procurement approval workflow needs requisitions routed to the actual cost-center owner — a different person depending on which department raised the request — rather than one fixed approver for the whole company. The team builds a responsibility rule as a function module that looks up the cost center on the requisition, then the cost-center owner from CSKS, returning that person as the agent; the workflow's User Decision step for approval is configured to use this rule instead of a fixed agent, and a monthly SWI2_DIAG check catches any requisitions whose cost center has no owner assigned, before they silently pile up in the general task inbox.`
      },
      { level:"advanced",
        title:"Custom Workflow with BRF+ &amp; Workflow APIs",
        dek:"Externalizing decision logic to BRF+ for business-maintainable rules, and controlling workflows programmatically via APIs.",
        theory:`<p>For approval thresholds, routing rules, or escalation logic that changes often and shouldn't require an ABAP transport every time, BRF+ (Business Rules Framework plus, transaction <code>BRF+</code>) externalizes decision tables and rule sets that a workflow condition or agent-determination step can call instead of hardcoding thresholds in ABAP — letting business analysts maintain approval limits themselves inside a governed rules UI.</p>
        <p>Beyond the graphical Workflow Builder, workflows can be created, queried, and manipulated programmatically: class <code>CL_SWF_FORMABSENC</code>-style workflow APIs, or more commonly today, calling <code>SAP_WAPI_*</code> function modules (<code>SAP_WAPI_START_WORKFLOW</code>, <code>SAP_WAPI_WORKITEM_COMPLETE</code>) to start workflows from custom code, complete work items programmatically (e.g., from an inbound interface), or query workflow status for a monitoring dashboard — essential when workflow needs to integrate with non-UI processes rather than only human Business Workplace interaction.</p>
        <ul>
          <li>BRF+ externalizes rule/threshold logic so business users can maintain it without a transport</li>
          <li>SAP_WAPI_START_WORKFLOW starts a workflow instance from any ABAP code, not just an event</li>
          <li>SAP_WAPI_WORKITEM_COMPLETE lets an interface complete a work item without human GUI interaction</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Starting a workflow programmatically via SAP_WAPI, with a
*& BRF+ function call determining the approval routing upfront
*&---------------------------------------------------------------*
DATA: lv_wi_id    TYPE sww_wiid,
      lt_container TYPE TABLE OF swcont,
      lv_approval_level TYPE string.

" Call a released BRF+ function to get the routing decision
CALL FUNCTION 'ZFB_BRF_APPROVAL_LEVEL'    " generated BRF+ wrapper
  EXPORTING
    iv_req_amount = ls_req-net_amount
    iv_cost_ctr   = ls_req-kostl
  IMPORTING
    ev_level      = lv_approval_level.

APPEND VALUE swcont( element = 'REQ_KEY' value = p_banfn )
  TO lt_container.
APPEND VALUE swcont( element = 'APPR_LEVEL' value = lv_approval_level )
  TO lt_container.

CALL FUNCTION 'SAP_WAPI_START_WORKFLOW'
  EXPORTING
    workflow_id      = 'WS90000123'
    language         = sy-langu
  IMPORTING
    return_code      = DATA(lv_rc)
    workitem_id      = lv_wi_id
  TABLES
    input_container  = lt_container.

*&---------------------------------------------------------------*
*& Completing a work item from an inbound interface
*& (e.g. an approval arriving via a mobile app's REST call)
*&---------------------------------------------------------------*
CALL FUNCTION 'SAP_WAPI_WORKITEM_COMPLETE'
  EXPORTING
    workitem_id = iv_workitem_id
  TABLES
    simulation_result = lt_sim
  EXCEPTIONS
    OTHERS      = 1.`,
        scenario:`A brownfield S/4HANA migration inherits a hardcoded approval-threshold ABAP program that finance keeps asking to change every time budget limits shift — each change meaning a transport. The remediation moves the thresholds into a BRF+ decision table that finance can maintain directly, called from a wrapper function at requisition-workflow start to decide the approval level; separately, a new mobile approval app needs to complete work items via its own backend rather than the SAP inbox, so SAP_WAPI_WORKITEM_COMPLETE is wired into a small REST-facing function group that the mobile backend calls once a manager taps Approve — letting the same underlying workflow serve both the classic SAP inbox and the new mobile channel without duplicating process logic.`
      },
      { level:"expert",
        title:"Workflow Testing, Debugging &amp; Monitoring",
        dek:"The toolset for verifying a workflow before go-live and diagnosing it in production — event trace, work item logs, and the workflow test transaction.",
        theory:`<p>Before a workflow ever fires from a real business event, it should be tested directly in the Workflow Builder or via <code>SWUS</code> (workflow test tool), which lets a developer start a workflow instance with manually-entered container values — bypassing the event trigger entirely so the process logic itself can be validated in isolation from event linkage configuration. <code>SWEL</code> (event trace) is the tool for the layer underneath that: it shows whether a Business Object event actually fired, and whether it found a linked workflow at all — the first stop when a workflow "just doesn't start," since that's very often an event linkage problem (SWE2) rather than a workflow definition problem.</p>
        <p>Once a workflow is running, <code>SWI1</code> (work item selection) and <code>SWIA</code> (work item analysis, more admin-oriented) show the state of individual work items across the system — useful for finding stuck items — while a single instance's full step-by-step execution log, including any errors raised inside a task's method call, is visible from the workflow log accessible off the originating business object or via <code>SWI6</code>/<code>SWI2_DIAG</code> for diagnosing agent-determination and deadline problems specifically. For a method called by a task that's erroring, standard ABAP debugging still applies — a breakpoint in the method itself, triggered the next time the workflow engine calls it, is often faster than trying to diagnose purely from the workflow log.</p>
        <ul>
          <li>SWUS: start and test a workflow directly, independent of its real event trigger</li>
          <li>SWEL: event trace — confirms whether an event fired and whether a workflow was linked and started</li>
          <li>SWI1/SWI2_DIAG/SWI6: work item monitoring and diagnosis for stuck or misrouted items in production</li>
        </ul>`,
        code:`*&---------------------------------------------------------------*
*& Diagnostic report: find work items stuck longer than a threshold
*& (a common custom monitoring wrapper around SAP_WAPI queries)
*&---------------------------------------------------------------*
REPORT zr_wf_stuck_items.

DATA: lt_workitems TYPE TABLE OF swr_wihdr,
      lv_threshold TYPE sy-datum.

lv_threshold = sy-datum - 3.   " items older than 3 days

CALL FUNCTION 'SAP_WAPI_WORKITEMS_TO_OBJECT'
  EXPORTING
    top_level_items_only = 'X'
  TABLES
    workitems             = lt_workitems.

LOOP AT lt_workitems INTO DATA(ls_wi)
  WHERE wi_stat = 'READY' AND wi_cd < lv_threshold.

  WRITE: / ls_wi-wi_id, ls_wi-wi_text, ls_wi-wi_cd.

  " Cross-check agent resolution — a common root cause for
  " items stuck in READY with no one actually able to see them
  CALL FUNCTION 'SAP_WAPI_GET_WORKITEM_AGENTS'
    EXPORTING
      workitem_id = ls_wi-wi_id
    TABLES
      possible_agents = DATA(lt_agents).

  IF lt_agents IS INITIAL.
    WRITE: / '  >> No agents resolved — check responsibility rule'.
  ENDIF.
ENDLOOP.`,
        scenario:`Two weeks after go-live, a procurement manager reports that some requisition approvals never seem to arrive in anyone's inbox, while others work fine. Rather than guessing, the support developer starts with SWEL to confirm the triggering event is firing correctly (it is), then checks SWI2_DIAG and finds a cluster of requisitions whose cost center rolled up to a cost-center owner who left the company and was never replaced in the org structure — the responsibility rule from the intermediate topic resolves to zero agents for those specific records, and the work item silently lands in the general task inbox nobody is monitoring. The fix is a small monitoring report (as above) scheduled daily to catch zero-agent items going forward, plus a data correction to the cost-center master to close the immediate gap.`
      },
    ]
  },
];

/* ============ T-CODE REFERENCE DATA ============ */
const TCODES = [
  {
    id:"dev", letter:"SE", name:"Development &amp; Repository", blurb:"The core workbench transactions for writing, organizing, and packaging ABAP code.",
    items:[
      { code:"SE38", title:"ABAP Editor", desc:"Create, edit, test, and execute ABAP reports and executable programs directly." },
      { code:"SE80", title:"Object Navigator", desc:"Unified workbench view across packages, programs, function groups, classes, and screens." },
      { code:"SE24", title:"Class Builder", desc:"Create and maintain global ABAP OO classes and interfaces, including methods and attributes." },
      { code:"SE37", title:"Function Builder", desc:"Create, test, and maintain function modules and the function groups that contain them." },
      { code:"SE91", title:"Message Class Maintenance", desc:"Define and maintain message classes and message text used by the MESSAGE statement." },
      { code:"SE93", title:"Maintain Transaction Codes", desc:"Create a custom transaction code pointing to a program, module pool, or object method." },
      { code:"SE21", title:"Package Builder", desc:"Create and maintain development packages that group related repository objects." },
    ]
  },
  {
    id:"ddic", letter:"DD", name:"Data Dictionary &amp; Data Access", blurb:"Defining and browsing the database objects everything else in ABAP is built on.",
    items:[
      { code:"SE11", title:"ABAP Dictionary", desc:"Define and maintain tables, structures, views, data elements, and domains." },
      { code:"SE14", title:"Database Utility", desc:"Activate and adjust database objects on the physical database after a DDIC change." },
      { code:"SE16 / SE16N", title:"Data Browser", desc:"Display table contents by key or selection; SE16N additionally allows direct editing." },
      { code:"SM30", title:"Table Maintenance", desc:"Maintain customizing or application table entries through a generated maintenance UI." },
      { code:"SE54", title:"Generated Maintenance Dialog", desc:"Configure and generate the maintenance dialog (SM30 UI) for a table or view." },
      { code:"SE13", title:"Database Table Technical Settings", desc:"Maintain buffering, storage, and other technical settings for a transparent table." },
    ]
  },
  {
    id:"debug", letter:"DB", name:"Debugging &amp; Performance", blurb:"Tools for stepping through code, catching dumps, and finding what's actually slow.",
    items:[
      { code:"/H", title:"Debugger Toggle", desc:"Command-field entry that activates the classic debugger on the next screen action." },
      { code:"SAAB", title:"Breakpoint / Checkpoint Admin", desc:"Centrally manage breakpoints and checkpoint groups used across ABAP code." },
      { code:"ST22", title:"ABAP Dump Analysis", desc:"Review short-dump (runtime error) details, including the exact statement and call stack." },
      { code:"SAT", title:"Runtime Analysis", desc:"Profile ABAP code execution to find performance bottlenecks (successor to SE30)." },
      { code:"ST05", title:"SQL Trace", desc:"Trace database calls made by a session to catch expensive or repeated queries." },
      { code:"ST12", title:"Single Transaction Analysis", desc:"Combined ABAP + SQL trace in one run, commonly used for end-to-end performance checks." },
      { code:"SLG1", title:"Application Log Display", desc:"Review structured application log entries written via the BAL application log API." },
    ]
  },
  {
    id:"bg", letter:"BG", name:"Background Jobs &amp; Monitoring", blurb:"Scheduling programs to run unattended, and watching the system while they do.",
    items:[
      { code:"SM36", title:"Define Background Job", desc:"Schedule a report or program to run in background, with a start condition and variant." },
      { code:"SM37", title:"Job Monitoring", desc:"Monitor the status, spool, and logs of scheduled and running background jobs." },
      { code:"SM50 / SM66", title:"Work Process Overview", desc:"Monitor active work processes on the local (SM50) or all (SM66) application servers." },
      { code:"SM12", title:"Lock Entries", desc:"Display and, where appropriate, release table lock entries held by transactions." },
      { code:"SM13", title:"Update Records", desc:"Monitor V1/V2 update task records, including failed updates needing analysis." },
      { code:"SM21", title:"System Log", desc:"Review system-level log messages across application servers for errors and warnings." },
      { code:"AL11", title:"SAP Directories", desc:"Browse application server file directories — the usual target for OPEN DATASET file paths." },
    ]
  },
  {
    id:"transport", letter:"TR", name:"Transport &amp; Change Management", blurb:"Moving development objects between systems in a controlled, auditable way.",
    items:[
      { code:"SE01", title:"Transport Organizer", desc:"Classic view for managing transport requests and their tasks end to end." },
      { code:"SE09 / SE10", title:"Workbench / Customizing Organizer", desc:"Release and track transports, split by Workbench (SE09) and Customizing (SE10) requests." },
      { code:"SE03", title:"Transport Tool Utilities", desc:"Object lists, transport analysis, and other cross-system transport utilities." },
      { code:"SCC1", title:"Client Copy by Transport", desc:"Copy the contents of a specific transport request into another client." },
      { code:"SPAM / SAINT", title:"Support Package / Add-On Installer", desc:"Apply SAP support packages (SPAM) and install add-ons (SAINT) to the system." },
      { code:"SCC4", title:"Client Administration", desc:"Maintain client settings, including the client's role and change-recording behavior." },
    ]
  },
  {
    id:"output", letter:"OP", name:"Output, Forms &amp; Spool", blurb:"Designing layouts and controlling how and where they actually get printed or sent.",
    items:[
      { code:"SMARTFORMS", title:"SmartForms Designer", desc:"Build graphical print/PDF layouts with pages, windows, and data-bound text elements." },
      { code:"SFP", title:"Adobe Form / Interface Builder", desc:"Design interactive or print Adobe forms and their ABAP-side data interface." },
      { code:"NACE", title:"Output Determination", desc:"Configure condition-based output types, condition records, and processing routines per application." },
      { code:"SP01", title:"Spool Request Monitoring", desc:"View, reprint, or delete spool output requests generated by reports and forms." },
      { code:"SP02", title:"Own Spool Requests", desc:"Quick view of the current user's own spool output, a shortcut subset of SP01." },
    ]
  },
  {
    id:"interfaces", letter:"IF", name:"Interfaces &amp; Connectivity", blurb:"Transactions for building and monitoring IDoc, RFC, and web-service based integrations.",
    items:[
      { code:"WE19", title:"IDoc Test Tool", desc:"Simulate, edit, and reprocess IDocs without waiting for a real interface trigger." },
      { code:"WE20", title:"Partner Profiles", desc:"Configure inbound and outbound IDoc partner profiles and their processing options." },
      { code:"WE02 / WE05", title:"IDoc Display / List", desc:"Monitor and inspect IDoc status, segments, and content across a date or status range." },
      { code:"WE30 / WE31", title:"IDoc Type / Segment Maintenance", desc:"Define custom IDoc types (WE30) and the segments that make them up (WE31)." },
      { code:"SM59", title:"RFC Destinations", desc:"Maintain connections to remote SAP and non-SAP systems used by RFC/BAPI calls." },
      { code:"SICF", title:"HTTP Service Maintenance", desc:"Activate ICF service nodes required for web services, OData, and Fiori access." },
      { code:"SOAMANAGER", title:"Web Service Configuration", desc:"Configure, activate, and monitor SOAP-based web services and their endpoints." },
      { code:"SEGW", title:"Gateway Service Builder", desc:"Build classic OData services by generating a data provider class from a data model." },
      { code:"SPROXY", title:"Enterprise Services Proxy", desc:"Generate ABAP proxy classes from a PI/PO or middleware-defined message interface." },
    ]
  },
  {
    id:"enh", letter:"EX", name:"Enhancements &amp; Extensibility", blurb:"Where user exits, BAdIs, and system-wide configuration get defined and activated.",
    items:[
      { code:"SMOD / CMOD", title:"SAP / Customer Enhancements", desc:"Browse SAP-delivered enhancements (SMOD) and activate a project implementing one (CMOD)." },
      { code:"SE18 / SE19", title:"BAdI Definition / Implementation", desc:"Define a Business Add-In enhancement spot (SE18) and create implementations of it (SE19)." },
      { code:"SPRO", title:"Implementation Guide (IMG)", desc:"Central entry point for all SAP customizing, including config-only extensibility settings." },
    ]
  },
  {
    id:"workflow", letter:"WF", name:"Workflow", blurb:"Building, linking, and monitoring SAP Business Workflow processes.",
    items:[
      { code:"SWDD", title:"Workflow Builder", desc:"Design workflow templates graphically as a flow of tasks, conditions, and decisions." },
      { code:"SWO1", title:"Business Object Builder", desc:"Define and maintain BOR business objects, their attributes, methods, and events." },
      { code:"SWE2", title:"Event Type Linkage", desc:"Link a business object event to a workflow template so it starts automatically." },
      { code:"SWI1", title:"Work Item Selection", desc:"Monitor work items across the system — useful for finding stuck or unresolved items." },
      { code:"SWUS", title:"Workflow Test Tool", desc:"Start and test a workflow directly with manually entered data, bypassing the real trigger." },
      { code:"SBWP", title:"SAP Business Workplace", desc:"The inbox where end users see and action work items and internal mail." },
      { code:"SWEL", title:"Event Trace", desc:"Trace whether a business object event actually fired and whether it started a workflow." },
    ]
  },
  {
    id:"sec", letter:"AU", name:"Authorization &amp; User Admin", blurb:"Diagnosing and maintaining who can do what — essential context for any development work.",
    items:[
      { code:"SU53", title:"Authorization Check Analysis", desc:"Diagnose the most recent failed authorization check for the current or another user." },
      { code:"PFCG", title:"Role Maintenance", desc:"Create and maintain authorization roles, including their transaction and object assignments." },
      { code:"SU01", title:"User Maintenance", desc:"Create and maintain user master records, including role assignments and login data." },
      { code:"ST01", title:"System Trace", desc:"Trace authorization checks and other system-level events for a session, useful beyond SU53." },
    ]
  },
];

/* ============ RENDER ENGINE ============ */
const navMount = document.getElementById('navMount');
const contentWrap = document.getElementById('contentWrap');
const sidebar = document.getElementById('sidebar');
const scrim = document.getElementById('scrim');
const burgerBtn = document.getElementById('burgerBtn');
const levelPill = document.getElementById('levelPill');

const levelMeta = {
  beginner:{ label:'Beginner', cls:'beg' },
  intermediate:{ label:'Intermediate', cls:'int' },
  advanced:{ label:'Advanced', cls:'adv' },
  expert:{ label:'Expert', cls:'exp' },
};

let currentMode = 'ricefw';

function escapeAttr(s){ return String(s).replace(/"/g,'&quot;'); }

function buildRicefwNav(){
  let html = '';
  DATA.forEach(cat=>{
    html += `<div class="nav-group" data-cat="${cat.id}">
      <button class="nav-group-btn" data-action="toggle-group" data-cat="${cat.id}">
        <span class="letter">${cat.letter}</span>
        <span class="name">${cat.name}<span class="full">${cat.full}</span></span>
        <span class="chev">&#9656;</span>
      </button>
      <div class="sub-list">`;
    cat.levels.forEach(lv=>{
      const meta = levelMeta[lv.level];
      html += `<button class="sub-item" data-action="go" data-cat="${cat.id}" data-level="${lv.level}">
        <span class="tag ${meta.cls}">${meta.label.slice(0,3).toUpperCase()}</span>
        <span>${lv.title}</span>
      </button>`;
    });
    html += `</div></div>`;
  });
  navMount.innerHTML = html;
}

function buildTcodeNav(){
  let html = '';
  TCODES.forEach(cat=>{
    html += `<button class="tcode-nav-btn" data-action="go-tcode" data-tcat="${cat.id}">
      <span class="letter">${cat.letter}</span>
      <span class="name">${cat.name}</span>
      <span class="count">${cat.items.length}</span>
    </button>`;
  });
  navMount.innerHTML = html;
}

function renderNav(){
  document.querySelectorAll('.mode-tab').forEach(t=>{
    t.classList.toggle('active', t.dataset.mode === currentMode);
  });
  if(currentMode === 'tcodes'){
    document.getElementById('sideLabel').textContent =
      `T-CODES — ${TCODES.length} CATEGORIES · ${TCODES.reduce((n,c)=>n+c.items.length,0)} CODES`;
    document.getElementById('sideExclude').innerHTML =
      'Grouped by what you actually reach for during development — repository tools, data dictionary, debugging, background jobs, transports, output, interfaces, enhancements, workflow, and authorization.';
    buildTcodeNav();
  } else {
    document.getElementById('sideLabel').textContent = 'CONTENTS — 6 OBJECT TYPES · 24 TOPICS';
    document.getElementById('sideExclude').innerHTML =
      'Scope note: <b>LSMW</b> and <b>SAPScript</b> are intentionally left out of this reference — Conversions here means BDC, and Forms here means SmartForms &amp; Adobe Forms only.';
    buildRicefwNav();
  }
}

function renderHome(){
  let cards = '';
  DATA.forEach(cat=>{
    cards += `<div class="home-card" data-action="open-cat" data-cat="${cat.id}">
      <div class="top">
        <span class="letter">${cat.letter}</span>
        <h3>${cat.name}</h3>
      </div>
      <p>${cat.blurb}</p>
    </div>`;
  });

  contentWrap.innerHTML = `
    <div class="home-hero">
      <div class="kicker">SAP ABAP · RICEFW REFERENCE</div>
      <h2>A working drafting table for RICEFW objects.</h2>
      <p>Six object types, each broken into beginner, intermediate, advanced, and expert topics — theory, working ABAP code, and a real project scenario for every one. Open the menu to pick a topic, or start with a category below.</p>
      <div class="home-exclude"><b>Out of scope by design:</b> LSMW is not covered under Conversions — only BDC. SAPScript is not covered under Forms — only SmartForms and Adobe Forms.</div>
    </div>
    <div class="home-grid">${cards}</div>
  `;
  levelPill.textContent = 'overview';
  document.querySelectorAll('.nav-group').forEach(g=>g.classList.remove('open'));
  document.querySelectorAll('.sub-item').forEach(s=>s.classList.remove('active'));
}

function renderTcodesHome(){
  let cards = '';
  TCODES.forEach(cat=>{
    cards += `<div class="tcode-home-card" data-action="go-tcode" data-tcat="${cat.id}">
      <div class="top">
        <span class="letter">${cat.letter}</span>
        <h3>${cat.name}</h3>
      </div>
      <p>${cat.blurb}</p>
      <div class="cnt">${cat.items.length} T-CODES</div>
    </div>`;
  });

  const totalCodes = TCODES.reduce((n,c)=>n+c.items.length,0);

  contentWrap.innerHTML = `
    <div class="home-hero">
      <div class="kicker">SAP ABAP · T-CODE REFERENCE</div>
      <h2>Every transaction code worth knowing, sorted by job.</h2>
      <p>${totalCodes}+ transaction codes across ${TCODES.length} categories — the ones an ABAP developer actually reaches for, from writing and debugging code to transports, interfaces, and workflow. Pick a category below or from the menu.</p>
    </div>
    <div class="tcode-home-grid">${cards}</div>
  `;
  levelPill.textContent = 'T-Codes · overview';
  document.querySelectorAll('.tcode-nav-btn').forEach(b=>b.classList.remove('active'));
}

function findTcodeCat(catId){
  return TCODES.find(c=>c.id===catId) || null;
}

function renderTcodeCategory(catId){
  const cat = findTcodeCat(catId);
  if(!cat){ renderTcodesHome(); return; }

  let rows = '';
  cat.items.forEach(item=>{
    rows += `<div class="tcode-row">
      <span class="tc-code">${item.code}</span>
      <div class="tc-body">
        <div class="tc-title">${item.title}</div>
        <div class="tc-desc">${item.desc}</div>
      </div>
    </div>`;
  });

  contentWrap.innerHTML = `
    <div class="crumb">
      <a href="#" data-action="home-tcodes">T-Codes</a>
      <span class="sep">/</span>
      <span class="cur">${cat.name.replace(/&amp;/g,'&')}</span>
    </div>
    <div class="tcode-page-head">
      <span class="cat-tag">${cat.items.length} T-CODES</span>
      <h2>${cat.name}</h2>
      <p class="dek">${cat.blurb}</p>
    </div>
    <div class="section-block">
      <div class="tcode-table">${rows}</div>
    </div>
  `;
  levelPill.textContent = 'T-Codes · ' + cat.name.replace(/&amp;/g,'&');
  document.querySelectorAll('.tcode-nav-btn').forEach(b=>{
    b.classList.toggle('active', b.dataset.tcat === catId);
  });

  contentWrap.scrollTop = 0;
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

function findLevel(catId, levelId){
  const cat = DATA.find(c=>c.id===catId);
  if(!cat) return null;
  const idx = cat.levels.findIndex(l=>l.level===levelId);
  if(idx===-1) return null;
  return { cat, lv:cat.levels[idx], idx };
}

function neighbour(catId, levelId, dir){
  const catIndex = DATA.findIndex(c=>c.id===catId);
  const cat = DATA[catIndex];
  const lvIdx = cat.levels.findIndex(l=>l.level===levelId);
  const newIdx = lvIdx + dir;
  if(newIdx >= 0 && newIdx < cat.levels.length){
    return { cat: cat, lv: cat.levels[newIdx] };
  }
  const newCatIdx = catIndex + dir;
  if(newCatIdx >= 0 && newCatIdx < DATA.length){
    const newCat = DATA[newCatIdx];
    const lv = dir > 0 ? newCat.levels[0] : newCat.levels[newCat.levels.length-1];
    return { cat:newCat, lv };
  }
  return null;
}

function renderTopic(catId, levelId){
  const found = findLevel(catId, levelId);
  if(!found){ renderHome(); return; }
  const { cat, lv } = found;
  const meta = levelMeta[lv.level];

  const prev = neighbour(catId, levelId, -1);
  const next = neighbour(catId, levelId, 1);

  contentWrap.innerHTML = `
    <div class="crumb">
      <a href="#" data-action="home">Contents</a>
      <span class="sep">/</span>
      <a href="#" data-action="open-cat" data-cat="${cat.id}">${cat.name}</a>
      <span class="sep">/</span>
      <span class="cur">${lv.title}</span>
    </div>
    <div class="page-head">
      <span class="level-tag ${meta.cls}">${meta.label}</span>
      <h2>${lv.title}</h2>
      <p class="dek">${lv.dek}</p>
    </div>

    <div class="section-block">
      <div class="stitle">THEORY</div>
      <div class="prose">${lv.theory}</div>
    </div>

    <div class="section-block">
      <div class="stitle">CODE EXAMPLE</div>
      <div class="code-wrap">
        <div class="code-bar">
          <span class="dots"><i></i><i></i><i></i></span>
          <span>${cat.name.toUpperCase()} · ${lv.title.replace(/&amp;/g,'&')}</span>
        </div>
        <pre class="code">${escapeHtml(lv.code)}</pre>
      </div>
    </div>

    <div class="section-block">
      <div class="scenario-box">
        <div class="stitle">REAL PROJECT SCENARIO</div>
        <div class="prose">${lv.scenario}</div>
      </div>
    </div>

    <div class="pager">
      ${prev ? `<button class="prev" data-action="go" data-cat="${prev.cat.id}" data-level="${prev.lv.level}">
        <span class="lbl">&larr; PREVIOUS</span><span class="ti">${prev.cat.name} · ${prev.lv.title}</span>
      </button>` : `<span class="ph"></span>`}
      ${next ? `<button class="next" data-action="go" data-cat="${next.cat.id}" data-level="${next.lv.level}">
        <span class="lbl">NEXT &rarr;</span><span class="ti">${next.cat.name} · ${next.lv.title}</span>
      </button>` : `<span class="ph"></span>`}
    </div>
  `;
  levelPill.textContent = cat.name + ' · ' + meta.label;

  document.querySelectorAll('.nav-group').forEach(g=>{
    g.classList.toggle('open', g.dataset.cat === catId);
  });
  document.querySelectorAll('.sub-item').forEach(s=>{
    s.classList.toggle('active', s.dataset.cat===catId && s.dataset.level===levelId);
  });

  contentWrap.scrollTop = 0;
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

function escapeHtml(s){
  return String(s)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;');
}

function openCategory(catId){
  document.querySelectorAll('.nav-group').forEach(g=>{
    g.classList.toggle('open', g.dataset.cat === catId);
  });
  const cat = DATA.find(c=>c.id===catId);
  if(cat) navigate(catId, cat.levels[0].level);
}

function navigate(catId, levelId){
  if(currentMode !== 'ricefw'){ currentMode = 'ricefw'; renderNav(); }
  location.hash = `#/${catId}/${levelId}`;
  renderTopic(catId, levelId);
  closeSidebarOnMobile();
  persistState(catId, levelId);
}

function goHome(){
  if(currentMode !== 'ricefw'){ currentMode = 'ricefw'; renderNav(); }
  location.hash = '#/';
  renderHome();
  closeSidebarOnMobile();
  persistState(null, null);
}

function navigateTcode(catId){
  if(currentMode !== 'tcodes'){ currentMode = 'tcodes'; renderNav(); }
  location.hash = `#/tcodes/${catId}`;
  renderTcodeCategory(catId);
  closeSidebarOnMobile();
}

function goTcodesHome(){
  if(currentMode !== 'tcodes'){ currentMode = 'tcodes'; renderNav(); }
  location.hash = '#/tcodes';
  renderTcodesHome();
  closeSidebarOnMobile();
}

function switchMode(mode){
  if(mode === currentMode) return;
  currentMode = mode;
  renderNav();
  if(mode === 'tcodes'){ goTcodesHome(); } else { goHome(); }
}

function closeSidebarOnMobile(){
  if(window.innerWidth < 980){
    sidebar.classList.remove('open');
    scrim.classList.remove('show');
    burgerBtn.setAttribute('aria-expanded','false');
  }
}

function persistState(catId, levelId){
  try{
    if(catId && levelId){
      localStorage.setItem('ricefw_last', JSON.stringify({ cat:catId, level:levelId }));
    } else {
      localStorage.removeItem('ricefw_last');
    }
  }catch(e){ /* storage unavailable — ignore */ }
}

/* ---- event delegation ---- */
document.addEventListener('click', (e)=>{
  const el = e.target.closest('[data-action]');
  if(!el) return;
  const action = el.dataset.action;

  if(action === 'toggle-group'){
    const group = el.closest('.nav-group');
    const wasOpen = group.classList.contains('open');
    document.querySelectorAll('.nav-group').forEach(g=>g.classList.remove('open'));
    if(!wasOpen) group.classList.add('open');
  } else if(action === 'go'){
    e.preventDefault();
    navigate(el.dataset.cat, el.dataset.level);
  } else if(action === 'open-cat'){
    e.preventDefault();
    openCategory(el.dataset.cat);
  } else if(action === 'home'){
    e.preventDefault();
    goHome();
  } else if(action === 'mode'){
    switchMode(el.dataset.mode);
  } else if(action === 'go-tcode'){
    e.preventDefault();
    navigateTcode(el.dataset.tcat);
  } else if(action === 'home-tcodes'){
    e.preventDefault();
    goTcodesHome();
  }
});

burgerBtn.addEventListener('click', ()=>{
  const isOpen = sidebar.classList.toggle('open');
  scrim.classList.toggle('show', isOpen);
  burgerBtn.setAttribute('aria-expanded', String(isOpen));
});
scrim.addEventListener('click', ()=>{
  sidebar.classList.remove('open');
  scrim.classList.remove('show');
  burgerBtn.setAttribute('aria-expanded','false');
});
document.addEventListener('keydown', (e)=>{
  if(e.key === 'Escape'){
    sidebar.classList.remove('open');
    scrim.classList.remove('show');
    burgerBtn.setAttribute('aria-expanded','false');
  }
});

/* ---- routing on load ---- */
function routeFromHash(){
  const h = location.hash.replace(/^#\/?/, '');
  if(!h){ currentMode = 'ricefw'; renderNav(); renderHome(); return; }

  if(h === 'tcodes'){
    currentMode = 'tcodes'; renderNav(); renderTcodesHome(); return;
  }
  if(h.startsWith('tcodes/')){
    const tcatId = h.slice('tcodes/'.length);
    currentMode = 'tcodes'; renderNav(); renderTcodeCategory(tcatId); return;
  }

  const [catId, levelId] = h.split('/');
  currentMode = 'ricefw'; renderNav();
  if(catId && levelId){ renderTopic(catId, levelId); }
  else { renderHome(); }
}

window.addEventListener('hashchange', routeFromHash);

routeFromHash();
