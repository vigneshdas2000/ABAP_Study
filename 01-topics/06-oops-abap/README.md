# 06 · OOP in ABAP

> Status: ☐ Notes read · ☐ Revised · ☐ Interview-ready
> Level: basics first, then **Deep dive (5+ years)** and **Senior interview Q&A** at the end.

**Four pillars:** encapsulation, inheritance, polymorphism, abstraction.
Classes are **local** (in a program) or **global** (SE24, `ZCL_...`).

---

## 1. Class definition & implementation
```abap
CLASS lcl_account DEFINITION.
  PUBLIC SECTION.
    CLASS-DATA gv_count TYPE i READ-ONLY.          " static attribute
    METHODS constructor IMPORTING iv_owner TYPE string.
    METHODS deposit     IMPORTING iv_amt TYPE p.
    METHODS get_balance RETURNING VALUE(rv_bal) TYPE p.
  PROTECTED SECTION.
    DATA mv_balance TYPE p DECIMALS 2.
  PRIVATE SECTION.
    DATA mv_owner TYPE string.
ENDCLASS.

CLASS lcl_account IMPLEMENTATION.
  METHOD constructor.
    mv_owner = iv_owner.
    gv_count += 1.
  ENDMETHOD.
  METHOD deposit.
    mv_balance += iv_amt.
  ENDMETHOD.
  METHOD get_balance.
    rv_bal = mv_balance.
  ENDMETHOD.
ENDCLASS.

START-OF-SELECTION.
  DATA(lo_acc) = NEW lcl_account( iv_owner = 'Suman' ).   " or CREATE OBJECT
  lo_acc->deposit( 500 ).
  WRITE: / lo_acc->get_balance( ), lcl_account=>gv_count.
```
| Visibility | Accessible from |
|---|---|
| PUBLIC | Everywhere |
| PROTECTED | The class + subclasses |
| PRIVATE | The class only (+ friends) |

Instance components use `->`, static components use `=>`.

## 2. Constructors
- **Instance constructor** (`constructor`): runs on each object creation. It has only IMPORTING parameters and exceptions.
- **Static constructor** (`class_constructor`): runs once per internal session, before the first access to the class. It has no parameters.
- Inheritance order: static constructors run parent → child, and a subclass constructor must call `super->constructor( )`.

## 3. Inheritance & polymorphism
```abap
CLASS lcl_savings DEFINITION INHERITING FROM lcl_account.
  PUBLIC SECTION.
    METHODS deposit REDEFINITION.
ENDCLASS.
CLASS lcl_savings IMPLEMENTATION.
  METHOD deposit.
    super->deposit( iv_amt * '1.01' ).   " adds a 1% bonus
  ENDMETHOD.
ENDCLASS.

DATA lo_base TYPE REF TO lcl_account.
lo_base = NEW lcl_savings( iv_owner = 'X' ).   " upcast (narrowing cast) — always allowed
lo_base->deposit( 100 ).                      " calls lcl_savings->deposit → polymorphism

DATA lo_sav TYPE REF TO lcl_savings.
lo_sav ?= lo_base.                             " downcast (widening cast) — may raise CX_SY_MOVE_CAST_ERROR
```
- ABAP has **single inheritance** only. `FINAL` prevents inheritance or redefinition.
- You can't redefine a constructor or a static method.

## 4. Abstract classes vs interfaces
```abap
CLASS lcl_shape DEFINITION ABSTRACT.
  PUBLIC SECTION.
    METHODS area ABSTRACT RETURNING VALUE(rv) TYPE f.
ENDCLASS.

INTERFACE lif_printable.
  METHODS print.
ENDINTERFACE.

CLASS lcl_circle DEFINITION INHERITING FROM lcl_shape.
  PUBLIC SECTION.
    INTERFACES lif_printable.
    ALIASES print FOR lif_printable~print.
    METHODS area REDEFINITION.
ENDCLASS.
```
| | Abstract class | Interface |
|---|---|---|
| Implementation | Can have concrete methods | Declarations only (default methods are not in classic ABAP) |
| Instantiation | No | No |
| Multiple | One parent only | A class can implement many |
| Attributes | Any | Constants / attributes allowed |

## 5. Events
```abap
CLASS lcl_order DEFINITION.
  PUBLIC SECTION.
    EVENTS order_created EXPORTING VALUE(ev_vbeln) TYPE vbeln.
    METHODS create.
ENDCLASS.
CLASS lcl_handler DEFINITION.
  PUBLIC SECTION.
    METHODS on_created FOR EVENT order_created OF lcl_order IMPORTING ev_vbeln.
ENDCLASS.
" ...
SET HANDLER lo_handler->on_created FOR lo_order.
" inside create: RAISE EVENT order_created EXPORTING ev_vbeln = lv_vbeln.
```

## 6. Class-based exceptions
| Superclass | Checked? |
|---|---|
| `CX_STATIC_CHECK` | Must be declared in RAISING or handled (checked at syntax check) |
| `CX_DYNAMIC_CHECK` | Checked at runtime only (e.g. CX_SY_ZERODIVIDE) |
| `CX_NO_CHECK` | Never declared (system/resource errors) |

```abap
TRY.
    lv_res = lv_a / lv_b.
  CATCH cx_sy_zerodivide INTO DATA(lx_div).
    MESSAGE lx_div->get_text( ) TYPE 'I'.
  CLEANUP.
    " runs if the exception is propagated out
ENDTRY.

" Raising a custom one
RAISE EXCEPTION TYPE zcx_order_error EXPORTING textid = zcx_order_error=>not_found.
```

## 7. Design patterns asked in interviews
**Singleton**: only one instance.
```abap
CLASS lcl_config DEFINITION CREATE PRIVATE.
  PUBLIC SECTION.
    CLASS-METHODS get_instance RETURNING VALUE(ro) TYPE REF TO lcl_config.
  PRIVATE SECTION.
    CLASS-DATA go_inst TYPE REF TO lcl_config.
ENDCLASS.
CLASS lcl_config IMPLEMENTATION.
  METHOD get_instance.
    IF go_inst IS NOT BOUND.
      go_inst = NEW #( ).
    ENDIF.
    ro = go_inst.
  ENDMETHOD.
ENDCLASS.
```
**Factory**: a static method decides which subclass to instantiate based on input (e.g. a document type).
Others worth naming: MVC (in Web Dynpro/BSP), Observer (ABAP events), Persistent objects.

## 8. Other keywords
- `FRIENDS`: grants another class access to private/protected components.
- `ME`: self reference. `SUPER`: parent implementation.
- `CREATE PUBLIC | PROTECTED | PRIVATE`: who can instantiate.
- `IS BOUND`, `IS INSTANCE OF`, `CAST #( )`.

---

## Interview Q&A (basics)
**Q: Why use OO ABAP over procedural?**
A: Encapsulation (controlled access), reuse through inheritance and interfaces, polymorphism, better exception handling, and it's required for modern frameworks (ALV OO, BADIs, RAP, unit testing).

**Q: Narrowing vs widening cast?**
A: Narrowing (upcast) assigns a subclass reference to a superclass reference, and it's always safe (`=`). Widening (downcast) goes from a superclass ref to a subclass ref and needs `?=` or CAST. It can fail with CX_SY_MOVE_CAST_ERROR.

**Q: Can you instantiate an abstract class?**
A: No, only its concrete subclasses. You can declare references of the abstract type, though.

**Q: Static vs instance constructor?**
A: Static runs once per class per session, with no parameters. Instance runs on each NEW/CREATE OBJECT and can have importing parameters.

**Q: How are BADIs related to OO?**
A: A BADI is defined by an interface. Your implementation is a class implementing that interface, and SAP calls its methods at the enhancement point.

**Q: What is the use of the FRIENDS addition?**
A: It lets a specified class access the private and protected components of the granting class, e.g. for unit-test classes.

**Q: Explain CX_STATIC_CHECK vs CX_DYNAMIC_CHECK.**
A: Static must be handled or declared in the RAISING clause, and the syntax check enforces it. Dynamic is checked only at runtime, used for errors the caller can usually prevent (division by zero).

---

## Deep dive (5+ years)

### Design principles you're expected to apply
- **SOLID** in ABAP terms:
  - *Single responsibility*: separate data access (DAO/repository), business logic and output.
  - *Open/closed*: new variants via new classes implementing an interface (strategy), not via new `CASE` branches.
  - *Liskov*: a subclass must honour the superclass contract (no stricter preconditions, no exceptions the base didn't declare).
  - *Interface segregation*: small interfaces (`zif_reader`, `zif_writer`) instead of a fat one.
  - *Dependency inversion*: depend on interfaces, inject them via the constructor, and create them through a factory.
- **Composition over inheritance**: deep inheritance trees in ABAP become rigid (a FINAL superclass, the constructor chain). Prefer interfaces plus delegation.

### Patterns with real SAP use
| Pattern | Typical ABAP use |
|---|---|
| Factory / abstract factory | Create a document processor by document type, read from config |
| Strategy | Pricing or validation rules per company code (each a class implementing `zif_rule`) |
| Singleton | Configuration buffer, application log handler (careful: it hurts testability) |
| Observer | ABAP events, e.g. a progress or log observer |
| Decorator | Add logging/caching around a DAO |
| Adapter | Wrap a BAPI/FM into a clean class with exceptions |
| Template method | Abstract base `process( )` calling abstract `validate( )`, `save( )` |
| MVC | Web Dynpro, BSP. RAP separates the model (BO) from the UI annotations |
| Persistence service / DAO | Isolate SELECTs for testability |

### Advanced language features
- **Interfaces with default implementation** don't exist in classic ABAP. Use `DEFAULT IGNORE | FAIL` on interface methods (7.40+) so implementers may leave methods empty.
- **Friendship** is used for test classes (`LOCAL FRIENDS`) to access privates. It isn't inherited.
- **Instance creation control**: `CREATE PRIVATE` + factory method, `ABSTRACT` + `FINAL` combination for a static utility class.
- `CAST` / `?=` downcasts with `IS INSTANCE OF` checks (7.50) avoid CX_SY_MOVE_CAST_ERROR.
- **Garbage collection**: objects are freed when no references remain. Event handler registrations (`SET HANDLER`) keep objects alive. Deregister with `ACTIVATION space` to avoid leaks in long-running programs.
- **Exception design**: one exception class per component with T100 message texts (`IF_T100_MESSAGE` / `IF_T100_DYN_MSG`, `MESSAGE ... RAISING`, `RAISE EXCEPTION TYPE ... MESSAGE`). Catch at the boundary (UI or report), convert to a BAPIRET2 or a message there, and keep `previous` chaining for root cause.
- **Static vs instance**: overuse of static methods hinders polymorphism and mocking. Static is fine for pure utilities.

### Global class design (SE24 / ADT)
- Sections: public API minimal, protected for extension points, private for internals.
- **Class-relevant local types**, **local test classes** (in the test include), **local helper classes** (the CCIMP include).
- Use **ADT (Eclipse)** for refactoring (rename, extract method), quick fixes and ABAP Unit with coverage. SE24 form-based editing is legacy.

### Persistent objects & BOPF (context)
- Persistent classes (object services) are rarely used.
- **BOPF** (Business Object Processing Framework) was the S/4 1511–1709 model for transactional apps (determinations, validations, actions). It's now superseded by **RAP**, but you'll still meet BOPF-based CDS (`@ObjectModel.transactionalProcessingEnabled`) in older S/4 systems.

## Senior interview Q&A
**Q: How would you design a validation framework where each company code has different rules?**
A: Define an interface `zif_validation_rule` with `validate( is_doc ) RAISING zcx_validation`. Each rule is a class. A config table maps company code → rule classes. A factory instantiates them (by name, or registered in a BADI for extensibility). The processor loops over the rules. Adding a rule is a new class plus config: open/closed, and each rule is unit-testable.

**Q: Why are singletons considered problematic, and how do you mitigate that?**
A: They're global state, hide dependencies, and are hard to mock. Mitigate with an injectable instance (a `set_instance( )` for tests, or injection via test seams/friends), or use dependency injection instead.

**Q: How do you make a class that calls a BAPI unit-testable?**
A: Put the BAPI call behind an interface (adapter class implementing `zif_po_api`). Inject the interface into the business class, and in the test inject a test double (manual or CL_ABAP_TESTDOUBLE) returning predefined BAPIRET2.

**Q: What causes memory leaks in OO ABAP?**
A: References kept in static attributes or global tables, and event handlers still registered (the event source keeps a reference to the handler). Deregister handlers and clear static caches in long batch runs.

**Q: How do you design exception classes for a custom component?**
A: One root exception (inheriting CX_STATIC_CHECK for business errors the caller must handle), with sub-classes per error family and T100-based texts carrying attributes. Raise with context, chain the original as previous, and convert to messages/BAPIRET2 only at the boundary.

**Q: Composition vs inheritance: give an ABAP example.**
A: Instead of `zcl_po_processor_with_logging` inheriting from `zcl_po_processor`, give the processor a `zif_logger` reference (composition). Then logging can be swapped (SLG1, file, none) without a class explosion.
