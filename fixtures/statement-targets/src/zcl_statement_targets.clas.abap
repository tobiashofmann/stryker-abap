"! Targets for the mutations of table 3 (docs/reference/mutator_mapping.md): one method per mutation
CLASS zcl_statement_targets DEFINITION PUBLIC CREATE PUBLIC.
  PUBLIC SECTION.
    TYPES ty_integers TYPE STANDARD TABLE OF i WITH EMPTY KEY.
    "! SORT without BY sorts by the primary key, so not with an empty key
    TYPES ty_keyed_integers TYPE STANDARD TABLE OF i WITH DEFAULT KEY.
    TYPES: BEGIN OF ty_source,
             id    TYPE i,
             value TYPE i,
           END OF ty_source.
    TYPES: BEGIN OF ty_target,
             id    TYPE i,
             value TYPE i,
             note  TYPE string,
           END OF ty_target.
    TYPES ty_carrier_ids TYPE STANDARD TABLE OF scarr-carrid WITH EMPTY KEY.
    TYPES ty_range TYPE RANGE OF scarr-carrid.

    METHODS call_functional RETURNING VALUE(rv_result) TYPE i.
    METHODS call_method RETURNING VALUE(rv_result) TYPE i.
    METHODS call_inline RETURNING VALUE(rv_result) TYPE i.
    METHODS clear_variable IMPORTING iv_value TYPE i RETURNING VALUE(rv_result) TYPE i.
    METHODS refresh_table IMPORTING it_values TYPE ty_integers RETURNING VALUE(rv_result) TYPE i.
    METHODS free_table IMPORTING it_values TYPE ty_integers RETURNING VALUE(rv_result) TYPE i.
    METHODS move_corresponding IMPORTING is_source TYPE ty_source RETURNING VALUE(rs_result) TYPE ty_target.
    METHODS assignment IMPORTING iv_value TYPE i RETURNING VALUE(rv_result) TYPE i.
    METHODS sort_default IMPORTING it_values TYPE ty_keyed_integers RETURNING VALUE(rt_result) TYPE ty_keyed_integers.
    METHODS condense_statement IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string.
    METHODS condense_no_gaps IMPORTING iv_text TYPE string RETURNING VALUE(rv_result) TYPE string.
    METHODS abs_value IMPORTING iv_value TYPE i RETURNING VALUE(rv_result) TYPE i.
    METHODS bit_and IMPORTING iv_a TYPE xstring iv_b TYPE xstring RETURNING VALUE(rv_result) TYPE xstring.
    METHODS bit_or IMPORTING iv_a TYPE xstring iv_b TYPE xstring RETURNING VALUE(rv_result) TYPE xstring.
    METHODS bit_xor IMPORTING iv_a TYPE xstring iv_b TYPE xstring RETURNING VALUE(rv_result) TYPE xstring.
    METHODS instance_of IMPORTING io_object TYPE REF TO object RETURNING VALUE(rv_result) TYPE abap_bool.
    METHODS chain_clear RETURNING VALUE(rv_result) TYPE string.
    METHODS chain_values RETURNING VALUE(rv_result) TYPE i.

    METHODS sql_insert.
    METHODS sql_update.
    METHODS sql_modify.
    METHODS sql_delete.
    METHODS sql_between RETURNING VALUE(rt_result) TYPE ty_carrier_ids.
    METHODS sql_in IMPORTING it_range TYPE ty_range RETURNING VALUE(rt_result) TYPE ty_carrier_ids.
    METHODS sql_like RETURNING VALUE(rt_result) TYPE ty_carrier_ids.
    METHODS sql_having RETURNING VALUE(rt_result) TYPE ty_carrier_ids.
    METHODS sql_join_on RETURNING VALUE(rv_result) TYPE i.
    METHODS sql_order_default RETURNING VALUE(rt_result) TYPE ty_carrier_ids.

  PRIVATE SECTION.
    DATA mv_count TYPE i.
    METHODS increase.
    METHODS read EXPORTING ev_value TYPE i.
ENDCLASS.

CLASS zcl_statement_targets IMPLEMENTATION.
  METHOD increase.
    mv_count = mv_count + 1.
  ENDMETHOD.

  METHOD read.
    ev_value = 7.
  ENDMETHOD.

  METHOD call_functional.
    increase( ).
    rv_result = mv_count.
  ENDMETHOD.

  METHOD call_method.
    CALL METHOD increase.
    rv_result = mv_count.
  ENDMETHOD.

  METHOD call_inline.
    read( IMPORTING ev_value = DATA(lv_value) ).
    rv_result = lv_value.
  ENDMETHOD.

  METHOD clear_variable.
    rv_result = iv_value.
    CLEAR rv_result.
  ENDMETHOD.

  METHOD refresh_table.
    DATA lt_values TYPE ty_integers.
    lt_values = it_values.
    REFRESH lt_values.
    rv_result = lines( lt_values ).
  ENDMETHOD.

  METHOD free_table.
    DATA lt_values TYPE ty_integers.
    lt_values = it_values.
    FREE lt_values.
    rv_result = lines( lt_values ).
  ENDMETHOD.

  METHOD move_corresponding.
    rs_result-note = `kept`.
    MOVE-CORRESPONDING is_source TO rs_result.
  ENDMETHOD.

  METHOD assignment.
    rv_result = 1.
    rv_result = iv_value.
  ENDMETHOD.

  METHOD sort_default.
    rt_result = it_values.
    SORT rt_result.
  ENDMETHOD.

  METHOD condense_statement.
    rv_result = iv_text.
    CONDENSE rv_result.
  ENDMETHOD.

  METHOD condense_no_gaps.
    rv_result = iv_text.
    CONDENSE rv_result NO-GAPS.
  ENDMETHOD.

  METHOD abs_value.
    rv_result = abs( iv_value ).
  ENDMETHOD.

  METHOD bit_and.
    rv_result = iv_a BIT-AND iv_b.
  ENDMETHOD.

  METHOD bit_or.
    rv_result = iv_a BIT-OR iv_b.
  ENDMETHOD.

  METHOD bit_xor.
    rv_result = iv_a BIT-XOR iv_b.
  ENDMETHOD.

  METHOD instance_of.
    IF io_object IS INSTANCE OF zcl_statement_targets.
      rv_result = abap_true.
    ENDIF.
  ENDMETHOD.

  METHOD chain_clear.
    DATA(lv_a) = `a`.
    DATA(lv_b) = `b`.
    DATA(lv_c) = `c`.
    CLEAR: lv_a, " a comment inside the chain
           lv_c.
    rv_result = |{ lv_a }{ lv_b }{ lv_c }|.
  ENDMETHOD.

  METHOD chain_values.
    DATA: lv_a TYPE i, lv_b TYPE i.
    MOVE: 3 TO lv_a, 4 TO lv_b.
    rv_result = lv_a * 10 + lv_b.
  ENDMETHOD.

  METHOD sql_insert.
    DATA ls_carrier TYPE scarr.
    ls_carrier-carrid = 'XX'.
    INSERT scarr FROM ls_carrier.
  ENDMETHOD.

  METHOD sql_update.
    UPDATE scarr SET currcode = 'CHF' WHERE carrid = 'LH'.
  ENDMETHOD.

  METHOD sql_modify.
    DATA lt_carriers TYPE STANDARD TABLE OF scarr WITH EMPTY KEY.
    lt_carriers = VALUE #( ( carrid = 'LH' carrname = 'Changed' ) ).
    MODIFY scarr FROM TABLE lt_carriers.
  ENDMETHOD.

  METHOD sql_delete.
    DELETE FROM scarr WHERE carrid = 'LH'.
  ENDMETHOD.

  METHOD sql_between.
    SELECT carrid FROM scarr WHERE carrid BETWEEN 'BB' AND 'MM' ORDER BY carrid INTO TABLE @rt_result.
  ENDMETHOD.

  METHOD sql_in.
    SELECT carrid FROM scarr WHERE carrid IN @it_range ORDER BY carrid INTO TABLE @rt_result.
  ENDMETHOD.

  METHOD sql_like.
    SELECT carrid FROM scarr WHERE carrid LIKE 'L%' ORDER BY carrid INTO TABLE @rt_result.
  ENDMETHOD.

  METHOD sql_having.
    SELECT carrid FROM spfli GROUP BY carrid HAVING COUNT( * ) > 1 INTO TABLE @rt_result.
  ENDMETHOD.

  METHOD sql_join_on.
    SELECT COUNT( * ) FROM scarr AS c INNER JOIN spfli AS p ON p~carrid = c~carrid INTO @rv_result.
  ENDMETHOD.

  METHOD sql_order_default.
    SELECT carrid FROM scarr ORDER BY carrid INTO TABLE @rt_result.
  ENDMETHOD.
ENDCLASS.
