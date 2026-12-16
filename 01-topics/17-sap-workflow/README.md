# 17 · SAP Business Workflow

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready

Workflow automates a business process that involves people: approvals, notifications, escalations.
Examples are purchase requisition release, invoice approval and leave requests.

---

## 1. Building blocks
| Component | T-code | Notes |
|---|---|---|
| Workflow template (WS) | **SWDD** (Workflow Builder) | The process definition: steps, conditions, loops |
| Standard task (TS) | PFTC | A single step that calls a method of a business object/class |
| Business object (BOR) | **SWO1** | The old object model (e.g. BUS2012 PO, BUS2105 PR) with methods, attributes, events |
| ABAP class | SE24 | The modern alternative: implements **IF_WORKFLOW** (BI_OBJECT, BI_PERSISTENT) |
| Container | — | Workflow variables (data passed between steps via **binding**) |
| Agents | — | Possible, responsible and excluded agents (users, roles, org units, rules) |
| Rules | PFAC | Determine agents dynamically (e.g. the manager of the requester, by amount) |

## 2. Step types (SWDD)
Activity (task), user decision, condition, multiple condition, loop (until/while), fork (parallel branches), wait for event, send mail, container operation, process control, sub-workflow.

## 3. Events: how a workflow starts
- **Triggering event**: starts the workflow (e.g. `BUS2012.RELEASESTEPCREATED`).
- **Terminating event**: ends a step when something happens (e.g. the PO is changed elsewhere).
- Event linkage: **SWE2** (event type linkage), **SWETYPV**.
- Raise from ABAP:
```abap
" Class-based event
cl_swf_evt_event=>raise( im_objcateg = 'CL' im_objtype = 'ZCL_LEAVE_REQ'
                         im_event = 'CREATED' im_objkey = lv_key ).
" BOR event
CALL FUNCTION 'SAP_WAPI_CREATE_EVENT'
  EXPORTING object_type = 'BUS2012' object_key = lv_ebeln event = 'CREATED'.
COMMIT WORK.
```
- Or via **change documents** (SWEC), status management (BSVW), or message control (NACE).

## 4. Agent determination order
1. **Possible agents** (defined on the task: general task or a role-based list).
2. **Responsible agents** (on the step: user, org unit, position, rule).
3. Minus **excluded agents**.
The work item goes to the intersection.

## 5. Runtime & monitoring
| T-code | Use |
|---|---|
| **SBWP** | Business Workplace (user inbox), or Fiori My Inbox |
| **SWI1** | Work item selection (overview of all) |
| **SWIA** | Work item admin (forward, restart, complete) |
| **SWI2_FREQ / SWI2_DURA** | Frequency / duration reports |
| **SWPR** | Restart workflows in error |
| **SWEL / SWELS** | Event trace (switch on/off) |
| **SWU3** | Workflow customizing check (auto-customizing) |
| **SWI5** | Workload by org unit |
| **SWWL** | Delete work items (test only) |

## 6. Useful SAP_WAPI FMs
`SAP_WAPI_START_WORKFLOW`, `SAP_WAPI_CREATE_EVENT`, `SAP_WAPI_READ_CONTAINER`, `SAP_WAPI_WORKITEM_COMPLETE`, `SAP_WAPI_DECISION_COMPLETE`, `SAP_WAPI_FORWARD_WORKITEM`, `SAP_WAPI_GET_WORKITEM_DETAIL`.

## 7. S/4HANA flexible workflow
Configure approval steps through Fiori apps ("Manage Workflows") for scenarios like PR/PO/supplier invoice approvals, with conditions and agents set by key users without SWDD coding. Classic workflow still runs underneath.

---

## Interview Q&A
**Q: How is a workflow triggered?**
A: Usually by an event linked to the workflow template as a triggering event (SWE2). Events are raised by the application (change documents, status changes, message control, or explicitly with SAP_WAPI_CREATE_EVENT / CL_SWF_EVT_EVENT). It can also be started directly with SAP_WAPI_START_WORKFLOW.

**Q: What is binding in workflow?**
A: Mapping data between containers: event → workflow, workflow → task, task → method, and back.

**Q: How do you find out why a workflow didn't start?**
A: Switch on the event trace (SWELS), perform the action, and check SWEL to see whether the event was raised and whether a receiver was found. Check the linkage is active in SWE2, and look in SWI1 for error work items.

**Q: What is a rule in workflow?**
A: A dynamic agent determination (PFAC), e.g. a function module that finds the requester's manager or an approver by amount.

**Q: Difference between possible, responsible and excluded agents?**
A: Possible agents are defined on the task (who may ever execute it). Responsible agents are on the step (who should execute this instance). Excluded agents are removed (e.g. the requester can't approve their own request). The work item goes to responsible ∩ possible − excluded.

**Q: How do you use an ABAP class in workflow instead of BOR?**
A: Implement the IF_WORKFLOW interface (BI_PERSISTENT~FIND_BY_LPOR / LPOR, BI_OBJECT methods), define events and methods in the class, and use the class in tasks with object category CL.

**Q: A work item is stuck in error. What do you do?**
A: Check the work item log in SWI1/SWIA (error message, container), fix the cause (agent, data, method error), then restart it via SWPR/SWIA.
