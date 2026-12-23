*"* Local test classes for ZCL_MUTATION_TARGETS
*"* Each test method calls the method of the class with the same name and checks
*"* the unmutated behaviour. With these tests as the baseline the mutants can
*"* be run later (a surviving mutant = a gap in the tests).

TYPES tt_integers     TYPE zcl_mutation_targets=>tt_integers.
TYPES tt_items        TYPE zcl_mutation_targets=>tt_items.
TYPES tt_items_keyed  TYPE zcl_mutation_targets=>tt_items_keyed.
TYPES tt_items_sorted TYPE zcl_mutation_targets=>tt_items_sorted.
TYPES ty_item_ext     TYPE zcl_mutation_targets=>ty_item_ext.
TYPES ty_price        TYPE zcl_mutation_targets=>ty_price.
TYPES tt_prices       TYPE zcl_mutation_targets=>tt_prices.


"! Test double: counts commit/rollback instead of executing them
CLASS ltd_mutation_targets DEFINITION FOR TESTING
  INHERITING FROM zcl_mutation_targets.
  PUBLIC SECTION.
    DATA mv_commit_count   TYPE i READ-ONLY.
    DATA mv_rollback_count TYPE i READ-ONLY.
  PROTECTED SECTION.
    METHODS do_commit   REDEFINITION.
    METHODS do_rollback REDEFINITION.
ENDCLASS.

CLASS ltd_mutation_targets IMPLEMENTATION.
  METHOD do_commit.
    mv_commit_count += 1.
  ENDMETHOD.
  METHOD do_rollback.
    mv_rollback_count += 1.
  ENDMETHOD.
ENDCLASS.


" ======================================================================
" Operators: arithmetic, assignment, unary, literals, rounding, boolean,
"            comparison, logic
" ======================================================================
CLASS ltc_operators DEFINITION FINAL FOR TESTING
  DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    DATA mo_cut TYPE REF TO zcl_mutation_targets.
    METHODS setup.
    METHODS:
      arith_addition FOR TESTING, arith_subtraction FOR TESTING,
      arith_multiplication FOR TESTING, arith_division FOR TESTING,
      arith_modulo FOR TESTING, arith_div FOR TESTING, arith_power FOR TESTING,
      assign_add_operator FOR TESTING, assign_subtract_operator FOR TESTING,
      assign_multiply_operator FOR TESTING, assign_divide_operator FOR TESTING,
      assign_add_statement FOR TESTING, assign_subtract_statement FOR TESTING,
      assign_multiply_statement FOR TESTING, assign_divide_statement FOR TESTING,
      unary_minus FOR TESTING, literal_zero FOR TESTING, literal_number FOR TESTING,
      round_ceil FOR TESTING, round_floor FOR TESTING, round_round FOR TESTING,
      bool_true_literal FOR TESTING, bool_false_literal FOR TESTING,
      bool_char_x FOR TESTING, bool_char_space FOR TESTING,
      bool_not_removal FOR TESTING, bool_xsdbool FOR TESTING, bool_boolc FOR TESTING,
      eq_less_than FOR TESTING, eq_less_equal FOR TESTING,
      eq_greater_than FOR TESTING, eq_greater_equal FOR TESTING,
      eq_equal FOR TESTING, eq_not_equal FOR TESTING,
      eq_lt_keyword FOR TESTING, eq_le_keyword FOR TESTING,
      eq_gt_keyword FOR TESTING, eq_ge_keyword FOR TESTING,
      eq_eq_keyword FOR TESTING, eq_ne_keyword FOR TESTING,
      logic_and FOR TESTING, logic_or FOR TESTING, logic_equiv FOR TESTING,
      meth_nmin FOR TESTING, meth_nmax FOR TESTING.
ENDCLASS.

CLASS ltc_operators IMPLEMENTATION.

  METHOD setup.
    mo_cut = NEW #( ).
  ENDMETHOD.

  " --- Arithmetic ---------------------------------------------------
  METHOD arith_addition.
    cl_abap_unit_assert=>assert_equals( exp = 10 act = mo_cut->arith_addition( iv_a = 7 iv_b = 3 ) ).
  ENDMETHOD.

  METHOD arith_subtraction.
    cl_abap_unit_assert=>assert_equals( exp = 4 act = mo_cut->arith_subtraction( iv_a = 7 iv_b = 3 ) ).
  ENDMETHOD.

  METHOD arith_multiplication.
    cl_abap_unit_assert=>assert_equals( exp = 18 act = mo_cut->arith_multiplication( iv_a = 6 iv_b = 3 ) ).
  ENDMETHOD.

  METHOD arith_division.
    cl_abap_unit_assert=>assert_equals( exp = 3 act = mo_cut->arith_division( iv_a = 12 iv_b = 4 ) ).
  ENDMETHOD.

  METHOD arith_modulo.
    cl_abap_unit_assert=>assert_equals( exp = 1 act = mo_cut->arith_modulo( iv_a = 7 iv_b = 3 ) ).
  ENDMETHOD.

  METHOD arith_div.
    cl_abap_unit_assert=>assert_equals( exp = 3 act = mo_cut->arith_div( iv_a = 7 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD arith_power.
    cl_abap_unit_assert=>assert_equals( exp = 8 act = mo_cut->arith_power( iv_a = 2 iv_b = 3 ) ).
  ENDMETHOD.

  " --- Assignments --------------------------------------------------
  METHOD assign_add_operator.
    cl_abap_unit_assert=>assert_equals( exp = 12 act = mo_cut->assign_add_operator( iv_start = 10 iv_value = 2 ) ).
  ENDMETHOD.

  METHOD assign_subtract_operator.
    cl_abap_unit_assert=>assert_equals( exp = 8 act = mo_cut->assign_subtract_operator( iv_start = 10 iv_value = 2 ) ).
  ENDMETHOD.

  METHOD assign_multiply_operator.
    cl_abap_unit_assert=>assert_equals( exp = 20 act = mo_cut->assign_multiply_operator( iv_start = 10 iv_value = 2 ) ).
  ENDMETHOD.

  METHOD assign_divide_operator.
    cl_abap_unit_assert=>assert_equals( exp = 5 act = mo_cut->assign_divide_operator( iv_start = 10 iv_value = 2 ) ).
  ENDMETHOD.

  METHOD assign_add_statement.
    cl_abap_unit_assert=>assert_equals( exp = 12 act = mo_cut->assign_add_statement( iv_start = 10 iv_value = 2 ) ).
  ENDMETHOD.

  METHOD assign_subtract_statement.
    cl_abap_unit_assert=>assert_equals( exp = 8 act = mo_cut->assign_subtract_statement( iv_start = 10 iv_value = 2 ) ).
  ENDMETHOD.

  METHOD assign_multiply_statement.
    cl_abap_unit_assert=>assert_equals( exp = 20 act = mo_cut->assign_multiply_statement( iv_start = 10 iv_value = 2 ) ).
  ENDMETHOD.

  METHOD assign_divide_statement.
    cl_abap_unit_assert=>assert_equals( exp = 5 act = mo_cut->assign_divide_statement( iv_start = 10 iv_value = 2 ) ).
  ENDMETHOD.

  " --- Unary, literals, rounding ----------------------------------
  METHOD unary_minus.
    cl_abap_unit_assert=>assert_equals( exp = -5 act = mo_cut->unary_minus( 5 ) ).
  ENDMETHOD.

  METHOD literal_zero.
    cl_abap_unit_assert=>assert_true( mo_cut->literal_zero( 1 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->literal_zero( 0 ) ).
  ENDMETHOD.

  METHOD literal_number.
    cl_abap_unit_assert=>assert_equals( exp = CONV decfloat34( 19 )
                                        act = mo_cut->literal_number( CONV #( 100 ) ) ).
  ENDMETHOD.

  METHOD round_ceil.
    cl_abap_unit_assert=>assert_equals( exp = CONV decfloat34( 2 )
                                        act = mo_cut->round_ceil( CONV #( '1.2' ) ) ).
  ENDMETHOD.

  METHOD round_floor.
    cl_abap_unit_assert=>assert_equals( exp = CONV decfloat34( 1 )
                                        act = mo_cut->round_floor( CONV #( '1.8' ) ) ).
  ENDMETHOD.

  METHOD round_round.
    cl_abap_unit_assert=>assert_equals( exp = CONV decfloat34( 3 )
                                        act = mo_cut->round_round( CONV #( '2.5' ) ) ).
  ENDMETHOD.

  " --- Boolean ------------------------------------------------------
  METHOD bool_true_literal.
    cl_abap_unit_assert=>assert_true( mo_cut->bool_true_literal( ) ).
  ENDMETHOD.

  METHOD bool_false_literal.
    cl_abap_unit_assert=>assert_false( mo_cut->bool_false_literal( ) ).
  ENDMETHOD.

  METHOD bool_char_x.
    cl_abap_unit_assert=>assert_true( mo_cut->bool_char_x( ) ).
  ENDMETHOD.

  METHOD bool_char_space.
    cl_abap_unit_assert=>assert_false( mo_cut->bool_char_space( ) ).
  ENDMETHOD.

  METHOD bool_not_removal.
    cl_abap_unit_assert=>assert_true( mo_cut->bool_not_removal( iv_a = 1 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->bool_not_removal( iv_a = 2 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD bool_xsdbool.
    cl_abap_unit_assert=>assert_true( mo_cut->bool_xsdbool( iv_a = 5 iv_b = 3 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->bool_xsdbool( iv_a = 3 iv_b = 5 ) ).
  ENDMETHOD.

  METHOD bool_boolc.
    cl_abap_unit_assert=>assert_true( mo_cut->bool_boolc( iv_a = 5 iv_b = 3 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->bool_boolc( iv_a = 3 iv_b = 5 ) ).
  ENDMETHOD.

  " --- Comparison ---------------------------------------------------
  METHOD eq_less_than.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_less_than( iv_a = 1 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_less_than( iv_a = 2 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD eq_less_equal.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_less_equal( iv_a = 2 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_less_equal( iv_a = 3 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD eq_greater_than.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_greater_than( iv_a = 3 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_greater_than( iv_a = 2 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD eq_greater_equal.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_greater_equal( iv_a = 2 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_greater_equal( iv_a = 1 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD eq_equal.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_equal( iv_a = 2 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_equal( iv_a = 1 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD eq_not_equal.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_not_equal( iv_a = 1 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_not_equal( iv_a = 2 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD eq_lt_keyword.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_lt_keyword( iv_a = 1 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_lt_keyword( iv_a = 2 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD eq_le_keyword.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_le_keyword( iv_a = 2 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_le_keyword( iv_a = 3 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD eq_gt_keyword.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_gt_keyword( iv_a = 3 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_gt_keyword( iv_a = 2 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD eq_ge_keyword.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_ge_keyword( iv_a = 2 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_ge_keyword( iv_a = 1 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD eq_eq_keyword.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_eq_keyword( iv_a = 2 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_eq_keyword( iv_a = 1 iv_b = 2 ) ).
  ENDMETHOD.

  METHOD eq_ne_keyword.
    cl_abap_unit_assert=>assert_true( mo_cut->eq_ne_keyword( iv_a = 1 iv_b = 2 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->eq_ne_keyword( iv_a = 2 iv_b = 2 ) ).
  ENDMETHOD.

  " --- Logic --------------------------------------------------------
  METHOD logic_and.
    cl_abap_unit_assert=>assert_true( mo_cut->logic_and( iv_a = abap_true iv_b = abap_true ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->logic_and( iv_a = abap_true iv_b = abap_false ) ).
  ENDMETHOD.

  METHOD logic_or.
    cl_abap_unit_assert=>assert_true( mo_cut->logic_or( iv_a = abap_true iv_b = abap_false ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->logic_or( iv_a = abap_false iv_b = abap_false ) ).
  ENDMETHOD.

  METHOD logic_equiv.
    cl_abap_unit_assert=>assert_true( mo_cut->logic_equiv( iv_a = abap_false iv_b = abap_false ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->logic_equiv( iv_a = abap_true iv_b = abap_false ) ).
  ENDMETHOD.

  " --- Numeric functions -----------------------------------------
  METHOD meth_nmin.
    cl_abap_unit_assert=>assert_equals( exp = 3 act = mo_cut->meth_nmin( iv_a = 3 iv_b = 7 ) ).
  ENDMETHOD.

  METHOD meth_nmax.
    cl_abap_unit_assert=>assert_equals( exp = 7 act = mo_cut->meth_nmax( iv_a = 3 iv_b = 7 ) ).
  ENDMETHOD.

ENDCLASS.


" ======================================================================
" Control flow: blocks, conditions, flow, loops, CASE/SWITCH,
"               exceptions, initial/ref/param/sy-subrc, intervals
" ======================================================================
CLASS ltc_control_flow DEFINITION FINAL FOR TESTING
  DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    DATA mo_cut TYPE REF TO zcl_mutation_targets.
    METHODS setup.
    METHODS:
      block_method_body FOR TESTING, block_if FOR TESTING, block_loop FOR TESTING,
      block_do FOR TESTING, block_while FOR TESTING,
      cond_if FOR TESTING, cond_elseif FOR TESTING, cond_while FOR TESTING,
      cond_operator FOR TESTING, cond_loop_where FOR TESTING,
      flow_exit FOR TESTING, flow_continue FOR TESTING, flow_check FOR TESTING,
      flow_return FOR TESTING, loop_do_times FOR TESTING, loop_from_to FOR TESTING,
      case_when FOR TESTING, switch_operator FOR TESTING,
      exc_raise FOR TESTING, exc_catch_specific FOR TESTING,
      init_is_initial FOR TESTING, init_is_not_initial FOR TESTING,
      ref_is_bound FOR TESTING, ref_is_not_bound FOR TESTING,
      fs_is_assigned FOR TESTING, fs_is_not_assigned FOR TESTING,
      param_is_supplied FOR TESTING, param_is_not_supplied FOR TESTING,
      subrc_equal_zero FOR TESTING, subrc_not_equal_zero FOR TESTING,
      interval_between FOR TESTING, interval_not_between FOR TESTING,
      range_in FOR TESTING, range_not_in FOR TESTING.
ENDCLASS.

CLASS ltc_control_flow IMPLEMENTATION.

  METHOD setup.
    mo_cut = NEW #( ).
  ENDMETHOD.

  " --- Blocks -------------------------------------------------------
  METHOD block_method_body.
    cl_abap_unit_assert=>assert_equals( exp = 8 act = mo_cut->block_method_body( 4 ) ).
  ENDMETHOD.

  METHOD block_if.
    cl_abap_unit_assert=>assert_equals( exp = 1 act = mo_cut->block_if( abap_true ) ).
    cl_abap_unit_assert=>assert_equals( exp = 0 act = mo_cut->block_if( abap_false ) ).
  ENDMETHOD.

  METHOD block_loop.
    cl_abap_unit_assert=>assert_equals( exp = 6 act = mo_cut->block_loop( VALUE #( ( 1 ) ( 2 ) ( 3 ) ) ) ).
  ENDMETHOD.

  METHOD block_do.
    cl_abap_unit_assert=>assert_equals( exp = 6 act = mo_cut->block_do( 2 ) ).
  ENDMETHOD.

  METHOD block_while.
    cl_abap_unit_assert=>assert_equals( exp = 6 act = mo_cut->block_while( VALUE #( ( 1 ) ( 2 ) ( 3 ) ) ) ).
  ENDMETHOD.

  " --- Conditions ---------------------------------------------------
  METHOD cond_if.
    cl_abap_unit_assert=>assert_equals( exp = 1 act = mo_cut->cond_if( iv_a = 5 iv_b = 3 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 2 act = mo_cut->cond_if( iv_a = 3 iv_b = 5 ) ).
  ENDMETHOD.

  METHOD cond_elseif.
    cl_abap_unit_assert=>assert_equals( exp = -1 act = mo_cut->cond_elseif( -5 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 1  act = mo_cut->cond_elseif( 5 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 1  act = mo_cut->cond_elseif( 1 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 0  act = mo_cut->cond_elseif( 0 ) ).
  ENDMETHOD.

  METHOD cond_while.
    cl_abap_unit_assert=>assert_equals( exp = 3 act = mo_cut->cond_while( 3 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 0 act = mo_cut->cond_while( 0 ) ).
  ENDMETHOD.

  METHOD cond_operator.
    cl_abap_unit_assert=>assert_equals( exp = 1 act = mo_cut->cond_operator( iv_a = 5 iv_b = 3 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 2 act = mo_cut->cond_operator( iv_a = 3 iv_b = 5 ) ).
  ENDMETHOD.

  METHOD cond_loop_where.
    DATA(lt_items) = VALUE tt_items( ( category = 'A' value = 1 )
                                     ( category = 'B' value = 2 )
                                     ( category = 'A' value = 3 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 4
                                        act = mo_cut->cond_loop_where( it_items = lt_items iv_category = 'A' ) ).
  ENDMETHOD.

  " --- Flow control and loops --------------------------------------
  METHOD flow_exit.
    cl_abap_unit_assert=>assert_equals(
      exp = 3
      act = mo_cut->flow_exit( it_values = VALUE #( ( 1 ) ( 2 ) ( 5 ) ( 3 ) ) iv_limit = 4 ) ).
  ENDMETHOD.

  METHOD flow_continue.
    cl_abap_unit_assert=>assert_equals(
      exp = 6
      act = mo_cut->flow_continue( it_values = VALUE #( ( 1 ) ( 2 ) ( 5 ) ( 3 ) ) iv_limit = 4 ) ).
  ENDMETHOD.

  METHOD flow_check.
    cl_abap_unit_assert=>assert_equals( exp = 10 act = mo_cut->flow_check( 5 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 2  act = mo_cut->flow_check( 1 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 0  act = mo_cut->flow_check( -1 ) ).
  ENDMETHOD.

  METHOD flow_return.
    cl_abap_unit_assert=>assert_equals( exp = 10 act = mo_cut->flow_return( 5 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 0  act = mo_cut->flow_return( -3 ) ).
  ENDMETHOD.

  METHOD loop_do_times.
    cl_abap_unit_assert=>assert_equals( exp = 3 act = mo_cut->loop_do_times( 3 ) ).
  ENDMETHOD.

  METHOD loop_from_to.
    cl_abap_unit_assert=>assert_equals(
      exp = 50
      act = mo_cut->loop_from_to( it_values = VALUE #( ( 10 ) ( 20 ) ( 30 ) ( 40 ) )
                                  iv_from   = 2
                                  iv_to     = 3 ) ).
  ENDMETHOD.

  METHOD case_when.
    cl_abap_unit_assert=>assert_equals( exp = 1  act = mo_cut->case_when( 'A' ) ).
    cl_abap_unit_assert=>assert_equals( exp = 2  act = mo_cut->case_when( 'B' ) ).
    cl_abap_unit_assert=>assert_equals( exp = 99 act = mo_cut->case_when( 'X' ) ).
  ENDMETHOD.

  METHOD switch_operator.
    cl_abap_unit_assert=>assert_equals( exp = 1  act = mo_cut->switch_operator( 'A' ) ).
    cl_abap_unit_assert=>assert_equals( exp = 2  act = mo_cut->switch_operator( 'B' ) ).
    cl_abap_unit_assert=>assert_equals( exp = 99 act = mo_cut->switch_operator( 'X' ) ).
  ENDMETHOD.

  " --- Exceptions ---------------------------------------------------
  METHOD exc_raise.
    cl_abap_unit_assert=>assert_equals( exp = 5 act = mo_cut->exc_raise( 5 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 0 act = mo_cut->exc_raise( 0 ) ).
    TRY.
        mo_cut->exc_raise( -1 ).
        cl_abap_unit_assert=>fail( 'CX_PARAMETER_INVALID_RANGE erwartet' ).
      CATCH cx_parameter_invalid_range ##NO_HANDLER.
        " expected
    ENDTRY.
  ENDMETHOD.

  METHOD exc_catch_specific.
    cl_abap_unit_assert=>assert_equals( exp = 100 act = mo_cut->exc_catch_specific( 1 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 25  act = mo_cut->exc_catch_specific( 4 ) ).
    cl_abap_unit_assert=>assert_equals( exp = -1  act = mo_cut->exc_catch_specific( 0 ) ).
  ENDMETHOD.

  " --- Initial, reference, parameter, sy-subrc checks ---------------
  METHOD init_is_initial.
    cl_abap_unit_assert=>assert_true( mo_cut->init_is_initial( `` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->init_is_initial( `x` ) ).
  ENDMETHOD.

  METHOD init_is_not_initial.
    cl_abap_unit_assert=>assert_true( mo_cut->init_is_not_initial( `x` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->init_is_not_initial( `` ) ).
  ENDMETHOD.

  METHOD ref_is_bound.
    DATA lr_unbound TYPE REF TO i.
    cl_abap_unit_assert=>assert_equals( exp = 5  act = mo_cut->ref_is_bound( NEW i( 5 ) ) ).
    cl_abap_unit_assert=>assert_equals( exp = -1 act = mo_cut->ref_is_bound( lr_unbound ) ).
  ENDMETHOD.

  METHOD ref_is_not_bound.
    DATA lr_unbound TYPE REF TO i.
    cl_abap_unit_assert=>assert_equals( exp = 5  act = mo_cut->ref_is_not_bound( NEW i( 5 ) ) ).
    cl_abap_unit_assert=>assert_equals( exp = -1 act = mo_cut->ref_is_not_bound( lr_unbound ) ).
  ENDMETHOD.

  METHOD fs_is_assigned.
    cl_abap_unit_assert=>assert_equals(
      exp = 20 act = mo_cut->fs_is_assigned( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_index = 2 ) ).
    cl_abap_unit_assert=>assert_equals(
      exp = -1 act = mo_cut->fs_is_assigned( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_index = 5 ) ).
  ENDMETHOD.

  METHOD fs_is_not_assigned.
    cl_abap_unit_assert=>assert_equals(
      exp = 20 act = mo_cut->fs_is_not_assigned( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_index = 2 ) ).
    cl_abap_unit_assert=>assert_equals(
      exp = -1 act = mo_cut->fs_is_not_assigned( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_index = 5 ) ).
  ENDMETHOD.

  METHOD param_is_supplied.
    cl_abap_unit_assert=>assert_true( mo_cut->param_is_supplied( iv_value = 1 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->param_is_supplied( ) ).
  ENDMETHOD.

  METHOD param_is_not_supplied.
    cl_abap_unit_assert=>assert_true( mo_cut->param_is_not_supplied( ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->param_is_not_supplied( iv_value = 1 ) ).
  ENDMETHOD.

  METHOD subrc_equal_zero.
    cl_abap_unit_assert=>assert_true(
      mo_cut->subrc_equal_zero( it_values = VALUE #( ( 1 ) ( 2 ) ( 3 ) ) iv_value = 2 ) ).
    cl_abap_unit_assert=>assert_false(
      mo_cut->subrc_equal_zero( it_values = VALUE #( ( 1 ) ( 2 ) ( 3 ) ) iv_value = 9 ) ).
  ENDMETHOD.

  METHOD subrc_not_equal_zero.
    cl_abap_unit_assert=>assert_true(
      mo_cut->subrc_not_equal_zero( it_values = VALUE #( ( 1 ) ( 2 ) ( 3 ) ) iv_value = 9 ) ).
    cl_abap_unit_assert=>assert_false(
      mo_cut->subrc_not_equal_zero( it_values = VALUE #( ( 1 ) ( 2 ) ( 3 ) ) iv_value = 2 ) ).
  ENDMETHOD.

  " --- Intervals and range tables -----------------------------------
  METHOD interval_between.
    cl_abap_unit_assert=>assert_true( mo_cut->interval_between( iv_value = 5 iv_low = 1 iv_high = 10 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->interval_between( iv_value = 11 iv_low = 1 iv_high = 10 ) ).
  ENDMETHOD.

  METHOD interval_not_between.
    cl_abap_unit_assert=>assert_true( mo_cut->interval_not_between( iv_value = 11 iv_low = 1 iv_high = 10 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->interval_not_between( iv_value = 5 iv_low = 1 iv_high = 10 ) ).
  ENDMETHOD.

  METHOD range_in.
    DATA(lt_range) = VALUE zcl_mutation_targets=>tt_int_range( ( sign = 'I' option = 'BT' low = 1 high = 10 ) ).
    cl_abap_unit_assert=>assert_true( mo_cut->range_in( iv_value = 5 it_range = lt_range ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->range_in( iv_value = 11 it_range = lt_range ) ).
  ENDMETHOD.

  METHOD range_not_in.
    DATA(lt_range) = VALUE zcl_mutation_targets=>tt_int_range( ( sign = 'I' option = 'BT' low = 1 high = 10 ) ).
    cl_abap_unit_assert=>assert_true( mo_cut->range_not_in( iv_value = 11 it_range = lt_range ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->range_not_in( iv_value = 5 it_range = lt_range ) ).
  ENDMETHOD.

ENDCLASS.


" ======================================================================
" Strings: literals, functions, comparison operators, patterns, regex
" ======================================================================
CLASS ltc_strings DEFINITION FINAL FOR TESTING
  DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    DATA mo_cut TYPE REF TO zcl_mutation_targets.
    METHODS setup.
    METHODS:
      str_text_literal FOR TESTING, str_string_literal FOR TESTING,
      str_empty_literal FOR TESTING, str_template FOR TESTING,
      meth_to_upper FOR TESTING, meth_to_lower FOR TESTING,
      meth_substring FOR TESTING, meth_reverse FOR TESTING,
      strf_condense FOR TESTING, strf_shift_left FOR TESTING, strf_shift_right FOR TESTING,
      strf_substring_before FOR TESTING, strf_substring_after FOR TESTING,
      strf_translate_upper FOR TESTING, strf_translate_lower FOR TESTING,
      strf_replace_all FOR TESTING, strf_replace_first FOR TESTING, strf_strlen FOR TESTING,
      strcmp_co FOR TESTING, strcmp_cn FOR TESTING, strcmp_ca FOR TESTING, strcmp_na FOR TESTING,
      strcmp_cs FOR TESTING, strcmp_ns FOR TESTING, strcmp_cp FOR TESTING, strcmp_np FOR TESTING,
      pattern_starts_with FOR TESTING, pattern_ends_with FOR TESTING,
      regex_anchor_start FOR TESTING, regex_anchor_end FOR TESTING,
      regex_char_class FOR TESTING, regex_negated_char_class FOR TESTING,
      regex_digit FOR TESTING, regex_non_digit FOR TESTING,
      regex_whitespace FOR TESTING, regex_non_whitespace FOR TESTING,
      regex_word_char FOR TESTING, regex_non_word_char FOR TESTING,
      regex_quantifier_optional FOR TESTING, regex_quantifier_star FOR TESTING,
      regex_quantifier_plus FOR TESTING, regex_quantifier_range FOR TESTING,
      regex_quantifier_lazy FOR TESTING, regex_quantifier_possessive FOR TESTING,
      regex_lookahead FOR TESTING, regex_negative_lookahead FOR TESTING,
      regex_lookbehind FOR TESTING, regex_negative_lookbehind FOR TESTING,
      regex_unicode_property FOR TESTING,
      regex_find_statement FOR TESTING, regex_replace_statement FOR TESTING.
ENDCLASS.

CLASS ltc_strings IMPLEMENTATION.

  METHOD setup.
    mo_cut = NEW #( ).
  ENDMETHOD.

  " --- Literals -----------------------------------------------------
  METHOD str_text_literal.
    cl_abap_unit_assert=>assert_equals( exp = `Hello` act = mo_cut->str_text_literal( ) ).
  ENDMETHOD.

  METHOD str_string_literal.
    cl_abap_unit_assert=>assert_equals( exp = `Hello` act = mo_cut->str_string_literal( ) ).
  ENDMETHOD.

  METHOD str_empty_literal.
    cl_abap_unit_assert=>assert_true( mo_cut->str_empty_literal( `` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->str_empty_literal( `x` ) ).
  ENDMETHOD.

  METHOD str_template.
    cl_abap_unit_assert=>assert_equals( exp = `Hello World` act = mo_cut->str_template( `World` ) ).
  ENDMETHOD.

  " --- Functions ----------------------------------------------------
  METHOD meth_to_upper.
    cl_abap_unit_assert=>assert_equals( exp = `ABC` act = mo_cut->meth_to_upper( `abc` ) ).
  ENDMETHOD.

  METHOD meth_to_lower.
    cl_abap_unit_assert=>assert_equals( exp = `abc` act = mo_cut->meth_to_lower( `ABC` ) ).
  ENDMETHOD.

  METHOD meth_substring.
    cl_abap_unit_assert=>assert_equals( exp = `abc` act = mo_cut->meth_substring( `abcdef` ) ).
  ENDMETHOD.

  METHOD meth_reverse.
    cl_abap_unit_assert=>assert_equals( exp = `cba` act = mo_cut->meth_reverse( `abc` ) ).
  ENDMETHOD.

  METHOD strf_condense.
    cl_abap_unit_assert=>assert_equals( exp = `a b` act = mo_cut->strf_condense( `  a   b  ` ) ).
  ENDMETHOD.

  METHOD strf_shift_left.
    cl_abap_unit_assert=>assert_equals( exp = `cdefab` act = mo_cut->strf_shift_left( `abcdef` ) ).
  ENDMETHOD.

  METHOD strf_shift_right.
    cl_abap_unit_assert=>assert_equals( exp = `efabcd` act = mo_cut->strf_shift_right( `abcdef` ) ).
  ENDMETHOD.

  METHOD strf_substring_before.
    cl_abap_unit_assert=>assert_equals( exp = `key` act = mo_cut->strf_substring_before( `key-value` ) ).
  ENDMETHOD.

  METHOD strf_substring_after.
    cl_abap_unit_assert=>assert_equals( exp = `value` act = mo_cut->strf_substring_after( `key-value` ) ).
  ENDMETHOD.

  METHOD strf_translate_upper.
    cl_abap_unit_assert=>assert_equals( exp = `ABC` act = mo_cut->strf_translate_upper( `abc` ) ).
  ENDMETHOD.

  METHOD strf_translate_lower.
    cl_abap_unit_assert=>assert_equals( exp = `abc` act = mo_cut->strf_translate_lower( `ABC` ) ).
  ENDMETHOD.

  METHOD strf_replace_all.
    cl_abap_unit_assert=>assert_equals( exp = `bonono` act = mo_cut->strf_replace_all( `banana` ) ).
  ENDMETHOD.

  METHOD strf_replace_first.
    cl_abap_unit_assert=>assert_equals( exp = `bonana` act = mo_cut->strf_replace_first( `banana` ) ).
  ENDMETHOD.

  METHOD strf_strlen.
    cl_abap_unit_assert=>assert_equals( exp = 3 act = mo_cut->strf_strlen( `abc` ) ).
  ENDMETHOD.

  " --- Comparison operators and patterns ----------------------------
  METHOD strcmp_co.
    cl_abap_unit_assert=>assert_true( mo_cut->strcmp_co( iv_text = `123` iv_operand = `0123456789` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->strcmp_co( iv_text = `12a` iv_operand = `0123456789` ) ).
  ENDMETHOD.

  METHOD strcmp_cn.
    cl_abap_unit_assert=>assert_true( mo_cut->strcmp_cn( iv_text = `12a` iv_operand = `0123456789` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->strcmp_cn( iv_text = `123` iv_operand = `0123456789` ) ).
  ENDMETHOD.

  METHOD strcmp_ca.
    cl_abap_unit_assert=>assert_true( mo_cut->strcmp_ca( iv_text = `abc1` iv_operand = `0123456789` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->strcmp_ca( iv_text = `abc` iv_operand = `0123456789` ) ).
  ENDMETHOD.

  METHOD strcmp_na.
    cl_abap_unit_assert=>assert_true( mo_cut->strcmp_na( iv_text = `abc` iv_operand = `0123456789` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->strcmp_na( iv_text = `abc1` iv_operand = `0123456789` ) ).
  ENDMETHOD.

  METHOD strcmp_cs.
    cl_abap_unit_assert=>assert_true( mo_cut->strcmp_cs( iv_text = `Hello World` iv_operand = `World` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->strcmp_cs( iv_text = `Hello` iv_operand = `xyz` ) ).
  ENDMETHOD.

  METHOD strcmp_ns.
    cl_abap_unit_assert=>assert_true( mo_cut->strcmp_ns( iv_text = `Hello` iv_operand = `xyz` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->strcmp_ns( iv_text = `Hello World` iv_operand = `World` ) ).
  ENDMETHOD.

  METHOD strcmp_cp.
    cl_abap_unit_assert=>assert_true( mo_cut->strcmp_cp( iv_text = `Hello` iv_operand = `H*` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->strcmp_cp( iv_text = `Hello` iv_operand = `X*` ) ).
  ENDMETHOD.

  METHOD strcmp_np.
    cl_abap_unit_assert=>assert_true( mo_cut->strcmp_np( iv_text = `Hello` iv_operand = `X*` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->strcmp_np( iv_text = `Hello` iv_operand = `H*` ) ).
  ENDMETHOD.

  METHOD pattern_starts_with.
    cl_abap_unit_assert=>assert_true( mo_cut->pattern_starts_with( `abcdef` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->pattern_starts_with( `xyzabc` ) ).
  ENDMETHOD.

  METHOD pattern_ends_with.
    cl_abap_unit_assert=>assert_true( mo_cut->pattern_ends_with( `xyzabc` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->pattern_ends_with( `abcdef` ) ).
  ENDMETHOD.

  " --- Regex --------------------------------------------------------
  METHOD regex_anchor_start.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_anchor_start( `abcdef` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_anchor_start( `xabc` ) ).
  ENDMETHOD.

  METHOD regex_anchor_end.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_anchor_end( `xyzabc` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_anchor_end( `abcx` ) ).
  ENDMETHOD.

  METHOD regex_char_class.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_char_class( `xbx` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_char_class( `xyz` ) ).
  ENDMETHOD.

  METHOD regex_negated_char_class.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_negated_char_class( `abcx` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_negated_char_class( `abc` ) ).
  ENDMETHOD.

  METHOD regex_digit.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_digit( `a1` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_digit( `ab` ) ).
  ENDMETHOD.

  METHOD regex_non_digit.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_non_digit( `1a` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_non_digit( `12` ) ).
  ENDMETHOD.

  METHOD regex_whitespace.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_whitespace( `a b` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_whitespace( `ab` ) ).
  ENDMETHOD.

  METHOD regex_non_whitespace.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_non_whitespace( ` a ` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_non_whitespace( `   ` ) ).
  ENDMETHOD.

  METHOD regex_word_char.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_word_char( `!a` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_word_char( `!?` ) ).
  ENDMETHOD.

  METHOD regex_non_word_char.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_non_word_char( `a!` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_non_word_char( `ab` ) ).
  ENDMETHOD.

  METHOD regex_quantifier_optional.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_quantifier_optional( `color` ) ).
    cl_abap_unit_assert=>assert_true( mo_cut->regex_quantifier_optional( `colour` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_quantifier_optional( `colouur` ) ).
  ENDMETHOD.

  METHOD regex_quantifier_star.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_quantifier_star( `ac` ) ).
    cl_abap_unit_assert=>assert_true( mo_cut->regex_quantifier_star( `abbc` ) ).
  ENDMETHOD.

  METHOD regex_quantifier_plus.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_quantifier_plus( `abbc` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_quantifier_plus( `ac` ) ).
  ENDMETHOD.

  METHOD regex_quantifier_range.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_quantifier_range( `abbc` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_quantifier_range( `abbbbc` ) ).
  ENDMETHOD.

  METHOD regex_quantifier_lazy.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_quantifier_lazy( `abbc` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_quantifier_lazy( `ac` ) ).
  ENDMETHOD.

  METHOD regex_quantifier_possessive.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_quantifier_possessive( `abbc` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_quantifier_possessive( `ac` ) ).
  ENDMETHOD.

  METHOD regex_lookahead.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_lookahead( `foobar` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_lookahead( `foobaz` ) ).
  ENDMETHOD.

  METHOD regex_negative_lookahead.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_negative_lookahead( `foobaz` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_negative_lookahead( `foobar` ) ).
  ENDMETHOD.

  METHOD regex_lookbehind.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_lookbehind( `EUR 100` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_lookbehind( `USD 100` ) ).
  ENDMETHOD.

  METHOD regex_negative_lookbehind.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_negative_lookbehind( `USD 100` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_negative_lookbehind( `EUR 100` ) ).
  ENDMETHOD.

  METHOD regex_unicode_property.
    cl_abap_unit_assert=>assert_true( mo_cut->regex_unicode_property( `abC` ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->regex_unicode_property( `abc` ) ).
  ENDMETHOD.

  METHOD regex_find_statement.
    cl_abap_unit_assert=>assert_equals( exp = 3  act = mo_cut->regex_find_statement( `abc123` ) ).
    cl_abap_unit_assert=>assert_equals( exp = -1 act = mo_cut->regex_find_statement( `abc` ) ).
  ENDMETHOD.

  METHOD regex_replace_statement.
    cl_abap_unit_assert=>assert_equals( exp = `a b` act = mo_cut->regex_replace_statement( `a   b` ) ).
    cl_abap_unit_assert=>assert_equals( exp = `a b c` act = mo_cut->regex_replace_statement( `a  b  c` ) ).
  ENDMETHOD.

ENDCLASS.


" ======================================================================
" Internal tables, structures, constructor expressions
" ======================================================================
CLASS ltc_internal_tables DEFINITION FINAL FOR TESTING
  DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    DATA mo_cut TYPE REF TO zcl_mutation_targets.
    METHODS setup.
    METHODS:
      array_value_constructor FOR TESTING, struct_value_constructor FOR TESTING,
      meth_filter FOR TESTING,
      itab_sort_ascending FOR TESTING, itab_sort_descending FOR TESTING,
      itab_read_binary_search FOR TESTING,
      itab_first_line FOR TESTING, itab_last_line FOR TESTING,
      itab_line_exists FOR TESTING, itab_not_line_exists FOR TESTING,
      itab_append FOR TESTING, itab_insert_index_1 FOR TESTING, itab_insert FOR TESTING,
      itab_collect FOR TESTING, itab_modify FOR TESTING, itab_delete FOR TESTING,
      itab_delete_adj_duplicates FOR TESTING,
      texpr_optional FOR TESTING, texpr_default FOR TESTING,
      ctor_value_base FOR TESTING, ctor_corresponding_mapping FOR TESTING,
      ctor_reduce_sum FOR TESTING.
ENDCLASS.

CLASS ltc_internal_tables IMPLEMENTATION.

  METHOD setup.
    mo_cut = NEW #( ).
  ENDMETHOD.

  METHOD array_value_constructor.
    cl_abap_unit_assert=>assert_equals( exp = VALUE tt_integers( ( 1 ) ( 2 ) ( 3 ) )
                                        act = mo_cut->array_value_constructor( ) ).
  ENDMETHOD.

  METHOD struct_value_constructor.
    cl_abap_unit_assert=>assert_equals( exp = VALUE zcl_mutation_targets=>ty_item( category = 'A' value = 42 )
                                        act = mo_cut->struct_value_constructor( ) ).
  ENDMETHOD.

  METHOD meth_filter.
    DATA(lt_items) = VALUE tt_items_sorted( ( category = 'A' value = 1 )
                                            ( category = 'B' value = 2 )
                                            ( category = 'A' value = 3 ) ).
    DATA(lt_result) = mo_cut->meth_filter( it_items = lt_items iv_category = 'A' ).
    cl_abap_unit_assert=>assert_equals( exp = 2 act = lines( lt_result ) ).
  ENDMETHOD.

  METHOD itab_sort_ascending.
    cl_abap_unit_assert=>assert_equals( exp = VALUE tt_integers( ( 1 ) ( 2 ) ( 3 ) )
                                        act = mo_cut->itab_sort_ascending( VALUE #( ( 3 ) ( 1 ) ( 2 ) ) ) ).
  ENDMETHOD.

  METHOD itab_sort_descending.
    cl_abap_unit_assert=>assert_equals( exp = VALUE tt_integers( ( 3 ) ( 2 ) ( 1 ) )
                                        act = mo_cut->itab_sort_descending( VALUE #( ( 3 ) ( 1 ) ( 2 ) ) ) ).
  ENDMETHOD.

  METHOD itab_read_binary_search.
    cl_abap_unit_assert=>assert_true(
      mo_cut->itab_read_binary_search( it_values = VALUE #( ( 3 ) ( 1 ) ( 2 ) ) iv_value = 2 ) ).
    " the binary search finds 3 only in the sorted table (without SORT it searches right of 1)
    cl_abap_unit_assert=>assert_true(
      mo_cut->itab_read_binary_search( it_values = VALUE #( ( 3 ) ( 1 ) ( 2 ) ) iv_value = 3 ) ).
    cl_abap_unit_assert=>assert_false(
      mo_cut->itab_read_binary_search( it_values = VALUE #( ( 3 ) ( 1 ) ( 2 ) ) iv_value = 5 ) ).
  ENDMETHOD.

  METHOD itab_first_line.
    cl_abap_unit_assert=>assert_equals( exp = 10 act = mo_cut->itab_first_line( VALUE #( ( 10 ) ( 20 ) ( 30 ) ) ) ).
  ENDMETHOD.

  METHOD itab_last_line.
    cl_abap_unit_assert=>assert_equals( exp = 30 act = mo_cut->itab_last_line( VALUE #( ( 10 ) ( 20 ) ( 30 ) ) ) ).
  ENDMETHOD.

  METHOD itab_line_exists.
    cl_abap_unit_assert=>assert_true( mo_cut->itab_line_exists( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_value = 20 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->itab_line_exists( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_value = 30 ) ).
  ENDMETHOD.

  METHOD itab_not_line_exists.
    cl_abap_unit_assert=>assert_true( mo_cut->itab_not_line_exists( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_value = 30 ) ).
    cl_abap_unit_assert=>assert_false( mo_cut->itab_not_line_exists( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_value = 20 ) ).
  ENDMETHOD.

  METHOD itab_append.
    cl_abap_unit_assert=>assert_equals( exp = VALUE tt_integers( ( 1 ) ( 2 ) ( 3 ) )
                                        act = mo_cut->itab_append( it_values = VALUE #( ( 1 ) ( 2 ) ) iv_value = 3 ) ).
  ENDMETHOD.

  METHOD itab_insert_index_1.
    cl_abap_unit_assert=>assert_equals( exp = VALUE tt_integers( ( 3 ) ( 1 ) ( 2 ) )
                                        act = mo_cut->itab_insert_index_1( it_values = VALUE #( ( 1 ) ( 2 ) ) iv_value = 3 ) ).
  ENDMETHOD.

  METHOD itab_insert.
    cl_abap_unit_assert=>assert_equals( exp = VALUE tt_integers( ( 1 ) ( 2 ) ( 3 ) )
                                        act = mo_cut->itab_insert( it_values = VALUE #( ( 1 ) ( 2 ) ) iv_value = 3 ) ).
  ENDMETHOD.

  METHOD itab_collect.
    cl_abap_unit_assert=>assert_equals(
      exp = VALUE tt_items_keyed( ( category = 'A' value = 3 ) )
      act = mo_cut->itab_collect( it_items = VALUE #( ( category = 'A' value = 1 ) )
                                  is_item  = VALUE #( category = 'A' value = 2 ) ) ).
  ENDMETHOD.

  METHOD itab_modify.
    cl_abap_unit_assert=>assert_equals(
      exp = VALUE tt_integers( ( 1 ) ( 9 ) ( 3 ) )
      act = mo_cut->itab_modify( it_values = VALUE #( ( 1 ) ( 2 ) ( 3 ) ) iv_index = 2 iv_value = 9 ) ).
  ENDMETHOD.

  METHOD itab_delete.
    cl_abap_unit_assert=>assert_equals(
      exp = VALUE tt_integers( ( 1 ) ( 3 ) )
      act = mo_cut->itab_delete( it_values = VALUE #( ( 1 ) ( 2 ) ( 3 ) ( 2 ) ) iv_value = 2 ) ).
  ENDMETHOD.

  METHOD itab_delete_adj_duplicates.
    cl_abap_unit_assert=>assert_equals(
      exp = VALUE tt_integers( ( 1 ) ( 2 ) ( 3 ) )
      act = mo_cut->itab_delete_adj_duplicates( VALUE #( ( 3 ) ( 1 ) ( 3 ) ( 2 ) ( 1 ) ) ) ).
  ENDMETHOD.

  METHOD texpr_optional.
    cl_abap_unit_assert=>assert_equals( exp = 20 act = mo_cut->texpr_optional( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_index = 2 ) ).
    cl_abap_unit_assert=>assert_equals( exp = 0  act = mo_cut->texpr_optional( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_index = 5 ) ).
  ENDMETHOD.

  METHOD texpr_default.
    cl_abap_unit_assert=>assert_equals( exp = 20 act = mo_cut->texpr_default( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_index = 2 ) ).
    cl_abap_unit_assert=>assert_equals( exp = -1 act = mo_cut->texpr_default( it_values = VALUE #( ( 10 ) ( 20 ) ) iv_index = 5 ) ).
  ENDMETHOD.

  METHOD ctor_value_base.
    cl_abap_unit_assert=>assert_equals( exp = VALUE tt_integers( ( 1 ) ( 2 ) ( 3 ) )
                                        act = mo_cut->ctor_value_base( it_values = VALUE #( ( 1 ) ( 2 ) ) iv_value = 3 ) ).
  ENDMETHOD.

  METHOD ctor_corresponding_mapping.
    cl_abap_unit_assert=>assert_equals(
      exp = VALUE ty_item_ext( cat = 'A' amount = 5 )
      act = mo_cut->ctor_corresponding_mapping( VALUE #( category = 'A' value = 5 ) ) ).
  ENDMETHOD.

  METHOD ctor_reduce_sum.
    cl_abap_unit_assert=>assert_equals( exp = 6 act = mo_cut->ctor_reduce_sum( VALUE #( ( 1 ) ( 2 ) ( 3 ) ) ) ).
  ENDMETHOD.

ENDCLASS.


" ======================================================================
" Open SQL (with SQL test doubles, no real table data needed)
" Test data:
"   SCARR   AA, LH, ZZ (ZZ has no connections)
"   SPFLI   AA 0017, LH 0400, LH 0402
"   SFLIGHT AA 0017 400 / 100, LH 0400 600 / 200, LH 0400 650 / 150,
"           LH 0402 300 / 50   (price / occupied seats)
" ======================================================================
CLASS ltc_open_sql DEFINITION FINAL FOR TESTING
  DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    CLASS-DATA go_environment TYPE REF TO if_osql_test_environment.
    DATA mo_cut TYPE REF TO zcl_mutation_targets.
    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.
    METHODS setup.
    METHODS:
      sql_where_and FOR TESTING, sql_where_or FOR TESTING, sql_where_comparison FOR TESTING,
      sql_select_single FOR TESTING, sql_up_to_rows FOR TESTING, sql_distinct FOR TESTING,
      sql_order_by_ascending FOR TESTING, sql_order_by_descending FOR TESTING,
      sql_sum FOR TESTING, sql_count FOR TESTING, sql_min FOR TESTING, sql_max FOR TESTING,
      sql_inner_join FOR TESTING, sql_left_outer_join FOR TESTING,
      sql_for_all_entries FOR TESTING.
ENDCLASS.

CLASS ltc_open_sql IMPLEMENTATION.

  METHOD class_setup.
    go_environment = cl_osql_test_environment=>create(
      i_dependency_list = VALUE #( ( 'SCARR' ) ( 'SPFLI' ) ( 'SFLIGHT' ) ) ).
  ENDMETHOD.

  METHOD class_teardown.
    go_environment->destroy( ).
  ENDMETHOD.

  METHOD setup.
    DATA lt_scarr   TYPE STANDARD TABLE OF scarr WITH EMPTY KEY.
    DATA lt_spfli   TYPE STANDARD TABLE OF spfli WITH EMPTY KEY.
    DATA lt_sflight TYPE STANDARD TABLE OF sflight WITH EMPTY KEY.

    go_environment->clear_doubles( ).

    lt_scarr = VALUE #( ( carrid = 'AA' carrname = 'American Airlines' currcode = 'USD' )
                        ( carrid = 'LH' carrname = 'Lufthansa'         currcode = 'EUR' )
                        ( carrid = 'ZZ' carrname = 'No Flights'        currcode = 'EUR' ) ).
    lt_spfli = VALUE #( ( carrid = 'AA' connid = '0017' )
                        ( carrid = 'LH' connid = '0400' )
                        ( carrid = 'LH' connid = '0402' ) ).
    lt_sflight = VALUE #(
      ( carrid = 'AA' connid = '0017' fldate = '20260101' price = 400 currency = 'USD' seatsocc = 100 )
      ( carrid = 'LH' connid = '0400' fldate = '20260101' price = 600 currency = 'EUR' seatsocc = 200 )
      ( carrid = 'LH' connid = '0400' fldate = '20260102' price = 650 currency = 'EUR' seatsocc = 150 )
      ( carrid = 'LH' connid = '0402' fldate = '20260101' price = 300 currency = 'EUR' seatsocc = 50 ) ).

    go_environment->insert_test_data( lt_scarr ).
    go_environment->insert_test_data( lt_spfli ).
    go_environment->insert_test_data( lt_sflight ).

    mo_cut = NEW #( ).
  ENDMETHOD.

  METHOD sql_where_and.
    cl_abap_unit_assert=>assert_equals( exp = 2 act = mo_cut->sql_where_and( iv_carrid = 'LH' iv_connid = '0400' ) ).
    cl_abap_unit_assert=>assert_equals( exp = 0 act = mo_cut->sql_where_and( iv_carrid = 'AA' iv_connid = '0400' ) ).
  ENDMETHOD.

  METHOD sql_where_or.
    cl_abap_unit_assert=>assert_equals( exp = 1 act = mo_cut->sql_where_or( iv_carrid_1 = 'AA' iv_carrid_2 = 'ZZ' ) ).
  ENDMETHOD.

  METHOD sql_where_comparison.
    cl_abap_unit_assert=>assert_equals( exp = 2 act = mo_cut->sql_where_comparison( CONV #( 500 ) ) ).
    cl_abap_unit_assert=>assert_equals( exp = 1 act = mo_cut->sql_where_comparison( CONV #( 600 ) ) ).
  ENDMETHOD.

  METHOD sql_select_single.
    cl_abap_unit_assert=>assert_equals( exp = 'Lufthansa' act = mo_cut->sql_select_single( 'LH' ) ).
  ENDMETHOD.

  METHOD sql_up_to_rows.
    cl_abap_unit_assert=>assert_equals( exp = 2 act = mo_cut->sql_up_to_rows( ) ).
  ENDMETHOD.

  METHOD sql_distinct.
    cl_abap_unit_assert=>assert_equals( exp = 2 act = mo_cut->sql_distinct( ) ).
  ENDMETHOD.

  METHOD sql_order_by_ascending.
    DATA(lt_prices) = mo_cut->sql_order_by_ascending( ).
    cl_abap_unit_assert=>assert_equals( exp = CONV ty_price( 300 ) act = lt_prices[ 1 ] ).
  ENDMETHOD.

  METHOD sql_order_by_descending.
    DATA(lt_prices) = mo_cut->sql_order_by_descending( ).
    cl_abap_unit_assert=>assert_equals( exp = CONV ty_price( 650 ) act = lt_prices[ 1 ] ).
  ENDMETHOD.

  METHOD sql_sum.
    cl_abap_unit_assert=>assert_equals( exp = 400 act = mo_cut->sql_sum( 'LH' ) ).
  ENDMETHOD.

  METHOD sql_count.
    cl_abap_unit_assert=>assert_equals( exp = 3 act = mo_cut->sql_count( 'LH' ) ).
  ENDMETHOD.

  METHOD sql_min.
    cl_abap_unit_assert=>assert_equals( exp = CONV ty_price( 300 ) act = mo_cut->sql_min( ) ).
  ENDMETHOD.

  METHOD sql_max.
    cl_abap_unit_assert=>assert_equals( exp = CONV ty_price( 650 ) act = mo_cut->sql_max( ) ).
  ENDMETHOD.

  METHOD sql_inner_join.
    cl_abap_unit_assert=>assert_equals( exp = 3 act = mo_cut->sql_inner_join( ) ).
  ENDMETHOD.

  METHOD sql_left_outer_join.
    cl_abap_unit_assert=>assert_equals( exp = 4 act = mo_cut->sql_left_outer_join( ) ).
  ENDMETHOD.

  METHOD sql_for_all_entries.
    cl_abap_unit_assert=>assert_equals( exp = 2 act = mo_cut->sql_for_all_entries( VALUE #( ( 'LH' ) ) ) ).
    cl_abap_unit_assert=>assert_equals( exp = 0 act = mo_cut->sql_for_all_entries( VALUE #( ) ) ).
  ENDMETHOD.

ENDCLASS.


" ======================================================================
" Authorisations and side effects
" ======================================================================
CLASS ltc_side_effects DEFINITION FINAL FOR TESTING
  DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    DATA mo_cut TYPE REF TO ltd_mutation_targets.
    METHODS setup.
    METHODS:
      auth_check FOR TESTING,
      tx_commit FOR TESTING,
      tx_rollback FOR TESTING,
      msg_type_error FOR TESTING.
ENDCLASS.

CLASS ltc_side_effects IMPLEMENTATION.

  METHOD setup.
    mo_cut = NEW #( ).
  ENDMETHOD.

  METHOD auth_check.
    " A non-existent user never has an authorisation -> deterministic.
    " The positive case depends on the roles of the test user and is therefore not included.
    cl_abap_unit_assert=>assert_false( mo_cut->auth_check( iv_carrid = 'LH' iv_user = 'ZZ_NO_USER_1' ) ).
  ENDMETHOD.

  METHOD tx_commit.
    mo_cut->tx_commit( ).
    cl_abap_unit_assert=>assert_equals( exp = 1 act = mo_cut->mv_commit_count ).
  ENDMETHOD.

  METHOD tx_rollback.
    mo_cut->tx_rollback( ).
    cl_abap_unit_assert=>assert_equals( exp = 1 act = mo_cut->mv_rollback_count ).
  ENDMETHOD.

  METHOD msg_type_error.
    cl_abap_unit_assert=>assert_equals( exp = 'E' act = mo_cut->msg_type_error( ) ).
  ENDMETHOD.

ENDCLASS.
