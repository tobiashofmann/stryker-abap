CLASS zcl_dp DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    TYPES ty_ints TYPE STANDARD TABLE OF i WITH DEFAULT KEY.
    METHODS sum IMPORTING it TYPE ty_ints RETURNING VALUE(rv) TYPE i.
    METHODS build RETURNING VALUE(rt) TYPE ty_ints.
ENDCLASS.

CLASS zcl_dp IMPLEMENTATION.
  METHOD sum.
    DATA(lv_offset) = 1 + 2.
    LOOP AT it INTO DATA(lv_line) WHERE table_line > 1.
      rv = rv + lv_line + lv_offset.
    ENDLOOP.
  ENDMETHOD.

  METHOD build.
    rt = VALUE #( ( 1 ) ( 2 ) ).
  ENDMETHOD.
ENDCLASS.
