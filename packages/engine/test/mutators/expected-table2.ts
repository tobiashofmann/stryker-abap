// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

/**
 * Expected mutations for table 2 of docs/reference/mutator_mapping.md (ABAP specific mutators).
 *
 * Written from the mapping table, not from the implementation: for every fixture method of a row, the
 * row's mutator group (with all its operators, also those that are off by default) must produce exactly
 * these mutations in that method. Other groups are not considered here; the whole-fixture snapshot covers them.
 *
 * Format of one mutation: `Operator: original -> replacement`, white space collapsed to single spaces.
 * An empty replacement removes the original.
 *
 * Where a table row is underspecified or would duplicate a mutant of table 1, the decision is listed in
 * `table2Deviations` and documented in docs/reference/mutation-rules.md.
 */
import type { ExpectedMethodMutations } from './expected-table1.js';

const TRUE_CONDITION = 'abap_true = abap_true';

const entry = (rows: number[], group: string, method: string, ...mutations: string[]): ExpectedMethodMutations => ({
  rows,
  group,
  method,
  mutations,
});

export const expectedTable2: readonly ExpectedMethodMutations[] = [
  // AbapInitialCheck
  entry([92], 'AbapInitialCheck', 'init_is_initial', 'IsInitialNegation: IS INITIAL -> IS NOT INITIAL'),
  entry([93], 'AbapInitialCheck', 'init_is_not_initial', 'IsNotInitialNegation: IS NOT INITIAL -> IS INITIAL'),

  // AbapReferenceCheck
  entry(
    [94],
    'AbapReferenceCheck',
    'ref_is_bound',
    'IsBoundNegation: IS BOUND -> IS NOT BOUND',
    `BoundCheckRemoval: ir_value IS BOUND -> ${TRUE_CONDITION}`,
  ),
  entry(
    [95],
    'AbapReferenceCheck',
    'ref_is_not_bound',
    'IsNotBoundNegation: IS NOT BOUND -> IS BOUND',
    `BoundCheckRemoval: ir_value IS NOT BOUND -> ${TRUE_CONDITION}`,
  ),
  entry(
    [96],
    'AbapReferenceCheck',
    'fs_is_assigned',
    'IsAssignedNegation: IS ASSIGNED -> IS NOT ASSIGNED',
    `AssignedCheckRemoval: <lv_value> IS ASSIGNED -> ${TRUE_CONDITION}`,
  ),
  entry(
    [97],
    'AbapReferenceCheck',
    'fs_is_not_assigned',
    'IsNotAssignedNegation: IS NOT ASSIGNED -> IS ASSIGNED',
    `AssignedCheckRemoval: <lv_value> IS NOT ASSIGNED -> ${TRUE_CONDITION}`,
  ),

  // AbapSuppliedCheck
  entry([98], 'AbapSuppliedCheck', 'param_is_supplied', 'IsSuppliedNegation: IS SUPPLIED -> IS NOT SUPPLIED'),
  entry([99], 'AbapSuppliedCheck', 'param_is_not_supplied', 'IsNotSuppliedNegation: IS NOT SUPPLIED -> IS SUPPLIED'),

  // AbapSubrc: the negation is the same text as EqualityOperator's, the removal the same as IfConditionToTrue
  entry(
    [100],
    'AbapSubrc',
    'subrc_equal_zero',
    'SubrcEqualityNegation: = -> <>',
    `SubrcCheckRemoval: sy-subrc = 0 -> ${TRUE_CONDITION}`,
  ),
  entry(
    [101],
    'AbapSubrc',
    'subrc_not_equal_zero',
    'SubrcInequalityNegation: <> -> =',
    `SubrcCheckRemoval: sy-subrc <> 0 -> ${TRUE_CONDITION}`,
  ),

  // AbapStringCompare
  entry([102], 'AbapStringCompare', 'strcmp_co', 'CoToCn: CO -> CN'),
  entry([103], 'AbapStringCompare', 'strcmp_cn', 'CnToCo: CN -> CO'),
  entry([104], 'AbapStringCompare', 'strcmp_ca', 'CaToNa: CA -> NA'),
  entry([105], 'AbapStringCompare', 'strcmp_na', 'NaToCa: NA -> CA'),
  entry([106], 'AbapStringCompare', 'strcmp_cs', 'CsToNs: CS -> NS'),
  entry([107], 'AbapStringCompare', 'strcmp_ns', 'NsToCs: NS -> CS'),
  entry([108], 'AbapStringCompare', 'strcmp_cp', 'CpToNp: CP -> NP'),
  entry([109], 'AbapStringCompare', 'strcmp_np', 'NpToCp: NP -> CP'),

  // AbapPattern
  entry([110], 'AbapPattern', 'pattern_starts_with', "PrefixToSuffix: 'abc*' -> '*abc'"),
  entry([111], 'AbapPattern', 'pattern_ends_with', "SuffixToPrefix: '*abc' -> 'abc*'"),

  // AbapInterval
  entry([112], 'AbapInterval', 'interval_between', 'BetweenNegation: BETWEEN -> NOT BETWEEN'),
  entry([113], 'AbapInterval', 'interval_not_between', 'NotBetweenNegation: NOT BETWEEN -> BETWEEN'),
  entry([114], 'AbapInterval', 'range_in', 'InNegation: IN -> NOT IN'),
  entry([115], 'AbapInterval', 'range_not_in', 'NotInNegation: NOT IN -> IN'),

  // AbapEquiv
  entry([116], 'AbapEquiv', 'logic_equiv', 'EquivToAnd: EQUIV -> AND', 'EquivToOr: EQUIV -> OR'),

  // AbapBoolFunction: a single comparison is negated like EqualityOperator does it (same text, one mutant)
  entry([117], 'AbapBoolFunction', 'bool_xsdbool', 'ConditionNegation: > -> <='),
  entry([118], 'AbapBoolFunction', 'bool_boolc', 'ConditionNegation: > -> <='),

  // AbapIntegerArithmetic
  entry([119], 'AbapIntegerArithmetic', 'arith_div', 'DivToMod: DIV -> MOD', 'DivToDivision: DIV -> /'),
  entry([120], 'AbapIntegerArithmetic', 'arith_modulo', 'ModToDiv: MOD -> DIV'),
  entry([121], 'AbapIntegerArithmetic', 'arith_power', 'PowerToMultiplication: ** -> *'),

  // AbapRounding
  entry([122], 'AbapRounding', 'round_ceil', 'CeilToFloor: ceil -> floor'),
  entry([123], 'AbapRounding', 'round_floor', 'FloorToCeil: floor -> ceil'),
  entry(
    [124],
    'AbapRounding',
    'round_round',
    'RoundToTrunc: round( val = iv_value dec = 0 mode = cl_abap_math=>round_half_up ) -> trunc( iv_value )',
    'RoundingModeChange: cl_abap_math=>round_half_up -> cl_abap_math=>round_half_down',
  ),

  // AbapNumericLiteral
  entry([125], 'AbapNumericLiteral', 'literal_zero', 'ZeroToOne: 0 -> 1'),
  entry(
    [126],
    'AbapNumericLiteral',
    'literal_number',
    'NumberDecrement: 19 -> 18',
    'NumberIncrement: 19 -> 20',
    'NumberDecrement: 100 -> 99',
    'NumberIncrement: 100 -> 101',
  ),

  // AbapLoopBoundary
  entry(
    [127],
    'AbapLoopBoundary',
    'loop_do_times',
    'DoTimesDecrement: iv_times -> iv_times - 1',
    'DoTimesIncrement: iv_times -> iv_times + 1',
  ),
  entry(
    [128],
    'AbapLoopBoundary',
    'loop_from_to',
    'FromDecrement: iv_from -> iv_from - 1',
    'FromIncrement: iv_from -> iv_from + 1',
    'ToDecrement: iv_to -> iv_to - 1',
    'ToIncrement: iv_to -> iv_to + 1',
  ),
  entry([129], 'AbapLoopBoundary', 'cond_loop_where', 'WhereRemoval: WHERE category = iv_category -> '),

  // AbapFlowControl
  entry([130], 'AbapFlowControl', 'flow_exit', 'ExitToContinue: EXIT -> CONTINUE'),
  entry([131], 'AbapFlowControl', 'flow_continue', 'ContinueToExit: CONTINUE -> EXIT'),
  entry([132], 'AbapFlowControl', 'flow_check', `CheckRemoval: iv_value > 0 -> ${TRUE_CONDITION}`),
  entry([133], 'AbapFlowControl', 'flow_return', 'ReturnRemoval: RETURN. -> '),

  // AbapCaseSwitch
  entry(
    [134],
    'AbapCaseSwitch',
    'case_when',
    "CaseWhenRemoval: WHEN 'A'. rv_result = 1. -> ",
    "CaseWhenRemoval: WHEN 'B'. rv_result = 2. -> ",
    'CaseWhenOthersRemoval: rv_result = 99. -> ',
  ),
  entry(
    [135],
    'AbapCaseSwitch',
    'switch_operator',
    "SwitchWhenRemoval: WHEN 'A' THEN 1 -> ",
    "SwitchWhenRemoval: WHEN 'B' THEN 2 -> ",
    'ElseValueRemoval: ELSE 99 -> ',
  ),
  entry([136], 'AbapCaseSwitch', 'cond_operator', 'ElseValueRemoval: ELSE 2 -> '),

  // AbapException
  entry([137], 'AbapException', 'exc_raise', 'RaiseRemoval: RAISE EXCEPTION TYPE cx_parameter_invalid_range. -> '),
  entry([138], 'AbapException', 'exc_catch_specific', 'CatchToCxRoot: cx_sy_zerodivide -> cx_root'),

  // AbapItabSort
  entry([139], 'AbapItabSort', 'itab_sort_ascending', 'AscendingToDescending: ASCENDING -> DESCENDING'),
  entry([140], 'AbapItabSort', 'itab_sort_descending', 'DescendingToAscending: DESCENDING -> ASCENDING'),

  // AbapItabRead
  entry([141], 'AbapItabRead', 'itab_read_binary_search', 'BinarySearchRemoval: BINARY SEARCH -> '),
  entry([142], 'AbapItabRead', 'itab_first_line', 'FirstToLastLine: 1 -> lines( it_values )'),
  entry([143], 'AbapItabRead', 'itab_last_line', 'LastToFirstLine: lines( it_values ) -> 1'),
  entry(
    [144],
    'AbapItabRead',
    'itab_line_exists',
    'LineExistsNegation: line_exists( it_values[ table_line = iv_value ] ) -> NOT line_exists( it_values[ table_line = iv_value ] )',
  ),
  entry([186], 'AbapItabRead', 'sql_up_to_rows', 'LinesToZero: lines( lt_flights ) -> 0'),
  entry([145], 'AbapItabRead', 'itab_not_line_exists', 'NotLineExistsNegation: NOT -> '),

  // AbapItabModify
  entry(
    [146],
    'AbapItabModify',
    'itab_append',
    'AppendToInsertFirst: APPEND iv_value TO rv_result -> INSERT iv_value INTO rv_result INDEX 1',
    'AppendRemoval: APPEND iv_value TO rv_result. -> ',
  ),
  entry(
    [147],
    'AbapItabModify',
    'itab_insert_index_1',
    'InsertFirstToAppend: INSERT iv_value INTO rv_result INDEX 1 -> APPEND iv_value TO rv_result',
    'InsertRemoval: INSERT iv_value INTO rv_result INDEX 1. -> ',
  ),
  entry([148], 'AbapItabModify', 'itab_insert', 'InsertRemoval: INSERT iv_value INTO TABLE rv_result. -> '),
  entry(
    [149],
    'AbapItabModify',
    'itab_collect',
    'CollectToAppend: COLLECT is_item INTO rv_result -> APPEND is_item TO rv_result',
    'CollectRemoval: COLLECT is_item INTO rv_result. -> ',
  ),
  entry([150], 'AbapItabModify', 'itab_modify', 'ModifyRemoval: MODIFY rv_result FROM iv_value INDEX iv_index. -> '),
  entry([151], 'AbapItabModify', 'itab_delete', 'DeleteRemoval: DELETE rv_result WHERE table_line = iv_value. -> '),
  entry(
    [152],
    'AbapItabModify',
    'itab_delete_adj_duplicates',
    'DeleteAdjacentDuplicatesRemoval: DELETE ADJACENT DUPLICATES FROM rv_result COMPARING table_line. -> ',
  ),

  // AbapTableExpression: without OPTIONAL/DEFAULT the table expression raises CX_SY_ITAB_LINE_NOT_FOUND
  entry(
    [153],
    'AbapTableExpression',
    'texpr_optional',
    'OptionalRemoval: VALUE #( it_values[ iv_index ] OPTIONAL ) -> it_values[ iv_index ]',
  ),
  entry(
    [154],
    'AbapTableExpression',
    'texpr_default',
    'DefaultRemoval: VALUE #( it_values[ iv_index ] DEFAULT -1 ) -> it_values[ iv_index ]',
  ),

  // AbapConstructor (INIT 0 -> 1 comes from AbapNumericLiteral, see table2Deviations)
  entry([155], 'AbapConstructor', 'ctor_value_base', 'BaseRemoval: BASE it_values -> '),
  entry(
    [156],
    'AbapConstructor',
    'ctor_corresponding_mapping',
    'MappingRemoval: MAPPING cat = category amount = value -> ',
  ),
  entry([157], 'AbapConstructor', 'ctor_reduce_sum', 'ReduceSumToCount: lv_value -> 1'),
  entry([157], 'AbapNumericLiteral', 'ctor_reduce_sum', 'ZeroToOne: 0 -> 1'),

  // AbapStringFunction
  entry([158], 'AbapStringFunction', 'strf_condense', 'CondenseRemoval: condense( iv_text ) -> iv_text'),
  entry([159], 'AbapStringFunction', 'strf_shift_left', 'ShiftLeftToRight: shift_left -> shift_right'),
  entry([160], 'AbapStringFunction', 'strf_shift_right', 'ShiftRightToLeft: shift_right -> shift_left'),
  entry(
    [161],
    'AbapStringFunction',
    'strf_substring_before',
    'SubstringBeforeToAfter: substring_before -> substring_after',
  ),
  entry(
    [162],
    'AbapStringFunction',
    'strf_substring_after',
    'SubstringAfterToBefore: substring_after -> substring_before',
  ),
  entry([163], 'AbapStringFunction', 'strf_translate_upper', 'TranslateUpperToLower: UPPER -> LOWER'),
  entry([164], 'AbapStringFunction', 'strf_translate_lower', 'TranslateLowerToUpper: LOWER -> UPPER'),
  entry([165], 'AbapStringFunction', 'strf_replace_all', 'ReplaceAllToFirst: ALL OCCURRENCES -> FIRST OCCURRENCE'),
  entry([166], 'AbapStringFunction', 'strf_replace_first', 'ReplaceFirstToAll: FIRST OCCURRENCE -> ALL OCCURRENCES'),
  entry([187], 'AbapStringFunction', 'strf_strlen', 'StrlenToZero: strlen( iv_text ) -> 0'),

  // AbapSqlWhere
  entry(
    [167],
    'AbapSqlWhere',
    'sql_where_and',
    'AndToOr: AND -> OR',
    'ConditionRemoval: carrid = @iv_carrid AND -> ',
    'ConditionRemoval: AND connid = @iv_connid -> ',
    'EqualityNegation: = -> <>',
    'EqualityNegation: = -> <>',
  ),
  entry(
    [168],
    'AbapSqlWhere',
    'sql_where_or',
    'OrToAnd: OR -> AND',
    'EqualityNegation: = -> <>',
    'EqualityNegation: = -> <>',
  ),
  entry([169], 'AbapSqlWhere', 'sql_where_comparison', 'GreaterThanBoundary: > -> >=', 'GreaterThanNegation: > -> <='),

  // AbapSqlResult
  entry(
    [170],
    'AbapSqlResult',
    'sql_select_single',
    'SingleToUpToOneRows: SELECT SINGLE carrname FROM scarr WHERE carrid = @iv_carrid INTO @rv_result. -> SELECT carrname FROM scarr WHERE carrid = @iv_carrid INTO @rv_result UP TO 1 ROWS. ENDSELECT.',
  ),
  entry(
    [171],
    'AbapSqlResult',
    'sql_up_to_rows',
    'UpToRowsDecrement: 2 -> 1',
    'UpToRowsIncrement: 2 -> 3',
    'DefaultToDescending: carrid -> carrid DESCENDING',
    'DefaultToDescending: connid -> connid DESCENDING',
    'DefaultToDescending: fldate -> fldate DESCENDING',
  ),
  entry([172], 'AbapSqlResult', 'sql_distinct', 'DistinctRemoval: DISTINCT -> '),
  entry([173], 'AbapSqlResult', 'sql_order_by_ascending', 'AscendingToDescending: ASCENDING -> DESCENDING'),
  entry([174], 'AbapSqlResult', 'sql_order_by_descending', 'DescendingToAscending: DESCENDING -> ASCENDING'),

  // AbapSqlAggregate
  entry([175], 'AbapSqlAggregate', 'sql_sum', 'SumToCount: SUM -> COUNT'),
  entry([176], 'AbapSqlAggregate', 'sql_count', 'CountToSum: COUNT -> SUM'),
  entry([177], 'AbapSqlAggregate', 'sql_min', 'MinToMax: MIN -> MAX'),
  entry([178], 'AbapSqlAggregate', 'sql_max', 'MaxToMin: MAX -> MIN'),

  // AbapSqlJoin
  entry([179], 'AbapSqlJoin', 'sql_inner_join', 'InnerToLeftOuter: INNER JOIN -> LEFT OUTER JOIN'),
  entry([180], 'AbapSqlJoin', 'sql_left_outer_join', 'LeftOuterToInner: LEFT OUTER JOIN -> INNER JOIN'),

  // AbapForAllEntries: same text as IfConditionToTrue
  entry(
    [181],
    'AbapForAllEntries',
    'sql_for_all_entries',
    `EmptyCheckRemoval: it_carrids IS NOT INITIAL -> ${TRUE_CONDITION}`,
  ),

  // AbapAuthority (inverting the sy-subrc check is AbapSubrc's job)
  entry(
    [182],
    'AbapAuthority',
    'auth_check',
    "AuthorityCheckRemoval: AUTHORITY-CHECK OBJECT 'S_CARRID' FOR USER iv_user ID 'CARRID' FIELD iv_carrid ID 'ACTVT' FIELD '03'. -> ",
  ),
  entry(
    [182],
    'AbapSubrc',
    'auth_check',
    'SubrcEqualityNegation: = -> <>',
    `SubrcCheckRemoval: sy-subrc = 0 -> ${TRUE_CONDITION}`,
  ),

  // AbapSideEffect: COMMIT WORK and ROLLBACK WORK sit in do_commit/do_rollback (test double, see the matrix)
  entry([183], 'AbapSideEffect', 'do_commit', 'CommitRemoval: COMMIT WORK. -> '),
  entry([183], 'AbapSideEffect', 'tx_commit'),
  entry([184], 'AbapSideEffect', 'do_rollback', 'RollbackRemoval: ROLLBACK WORK. -> '),
  entry([184], 'AbapSideEffect', 'tx_rollback'),
  entry([185], 'AbapSideEffect', 'msg_type_error', 'ErrorToWarning: e001 -> w001', 'ErrorToInfo: e001 -> i001'),
];

/**
 * Rows whose mutation is (partly) produced by another group or not produced at all, with the reason.
 * Kept here so the table test can check that every row of table 2 is either expected or explained.
 */
export const table2Deviations: Readonly<Record<number, string>> = {
  129: 'Same text as ConditionalExpression.LoopWhereConditionToTrue; the snapshot keeps the Stryker group',
  132: 'Same text as ConditionalExpression.CheckConditionToTrue; the snapshot keeps the Stryker group',
  134: 'WHEN OTHERS removal has the same text as BlockStatement.WhenOthersBodyRemoval',
  136: '"change the ELSE value" for literals comes from AbapNumericLiteral/StringLiteral; ElseValueRemoval yields the initial value',
  141: 'SORT before READ … BINARY SEARCH is removed by MethodExpression.SortRemoval; BinarySearchRemoval is off by default',
  145: 'Same text as BooleanLiteral.NotRemoval',
  152: 'Same text as MethodExpression.DeleteAdjacentDuplicatesRemoval',
  157: 'INIT 0 -> 1 comes from AbapNumericLiteral.ZeroToOne',
  170: 'SingleToUpToOneRows is an equivalent mutant and off by default',
  181: 'Same text as ConditionalExpression.IfConditionToTrue',
  182: 'Inverting the sy-subrc check: AbapSubrc (same text as EqualityOperator.EqualityNegation)',
  183: 'Removing COMMIT WORK in do_commit is never executed (test double): NoCoverage; the call in tx_commit is removed by BlockStatement.MethodBodyRemoval',
  184: 'Removing ROLLBACK WORK in do_rollback is never executed (test double): NoCoverage; the call in tx_rollback is removed by BlockStatement.MethodBodyRemoval',
};
