// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

/**
 * Expected mutations for table 1 of docs/reference/mutator_mapping.md (mutators taken over from Stryker).
 *
 * Written from the mapping table, not from the implementation: for every fixture method of a row, the
 * row's mutator group (with all its operators, also those that are off by default) must produce exactly
 * these mutations in that method. Other groups are not considered here; the whole-fixture snapshot covers them.
 *
 * Format of one mutation: `Operator: original -> replacement`, white space collapsed to single spaces.
 * An empty replacement removes the original.
 */
export interface ExpectedMethodMutations {
  /** Rows of the mapping table this entry checks */
  readonly rows: readonly number[];
  readonly group: string;
  readonly method: string;
  readonly mutations: readonly string[];
}

const TRUE_NEGATION = 'TrueNegation: abap_true -> abap_false';

const equality = (rows: number[], method: string, ...mutations: string[]): ExpectedMethodMutations => ({
  rows,
  group: 'EqualityOperator',
  method,
  mutations,
});

export const expectedTable1: readonly ExpectedMethodMutations[] = [
  // ArithmeticOperator
  { rows: [1], group: 'ArithmeticOperator', method: 'arith_addition', mutations: ['AdditionNegation: + -> -'] },
  { rows: [2], group: 'ArithmeticOperator', method: 'arith_subtraction', mutations: ['SubtractionNegation: - -> +'] },
  {
    rows: [3],
    group: 'ArithmeticOperator',
    method: 'arith_multiplication',
    mutations: ['MultiplicationNegation: * -> /'],
  },
  { rows: [4], group: 'ArithmeticOperator', method: 'arith_division', mutations: ['DivisionNegation: / -> *'] },
  {
    rows: [5],
    group: 'ArithmeticOperator',
    method: 'arith_modulo',
    mutations: ['RemainderToMultiplication: MOD -> *'],
  },

  // ArrayDeclaration
  {
    rows: [6],
    group: 'ArrayDeclaration',
    method: 'array_value_constructor',
    mutations: ['ValueConstructorItemsRemoval: ( ( 1 ) ( 2 ) ( 3 ) ) -> ( )'],
  },

  // AssignmentOperator
  {
    rows: [7],
    group: 'AssignmentOperator',
    method: 'assign_add_operator',
    mutations: ['AdditionAssignmentNegation: += -> -='],
  },
  {
    rows: [8],
    group: 'AssignmentOperator',
    method: 'assign_subtract_operator',
    mutations: ['SubtractionAssignmentNegation: -= -> +='],
  },
  {
    rows: [9],
    group: 'AssignmentOperator',
    method: 'assign_multiply_operator',
    mutations: ['MultiplicationAssignmentNegation: *= -> /='],
  },
  {
    rows: [10],
    group: 'AssignmentOperator',
    method: 'assign_divide_operator',
    mutations: ['DivisionAssignmentNegation: /= -> *='],
  },
  {
    rows: [11],
    group: 'AssignmentOperator',
    method: 'assign_add_statement',
    mutations: ['AddToSubtract: ADD iv_value TO -> SUBTRACT iv_value FROM'],
  },
  {
    rows: [12],
    group: 'AssignmentOperator',
    method: 'assign_subtract_statement',
    mutations: ['SubtractToAdd: SUBTRACT iv_value FROM -> ADD iv_value TO'],
  },
  {
    rows: [13],
    group: 'AssignmentOperator',
    method: 'assign_multiply_statement',
    mutations: ['MultiplyToDivide: MULTIPLY -> DIVIDE'],
  },
  {
    rows: [14],
    group: 'AssignmentOperator',
    method: 'assign_divide_statement',
    mutations: ['DivideToMultiply: DIVIDE -> MULTIPLY'],
  },

  // BlockStatement: every block body is emptied once; the method body only from its first executable statement
  {
    rows: [16],
    group: 'BlockStatement',
    method: 'block_method_body',
    mutations: ['MethodBodyRemoval: rv_result = iv_value * 2. -> '],
  },
  {
    rows: [17],
    group: 'BlockStatement',
    method: 'block_if',
    mutations: [
      'MethodBodyRemoval: IF iv_flag = abap_true. rv_result = 1. ENDIF. -> ',
      'IfBodyRemoval: rv_result = 1. -> ',
    ],
  },
  {
    rows: [18],
    group: 'BlockStatement',
    method: 'block_loop',
    mutations: [
      'MethodBodyRemoval: LOOP AT it_values INTO DATA(lv_value). rv_result += lv_value. ENDLOOP. -> ',
      'LoopBodyRemoval: rv_result += lv_value. -> ',
    ],
  },
  {
    rows: [19],
    group: 'BlockStatement',
    method: 'block_do',
    mutations: [
      'MethodBodyRemoval: DO 3 TIMES. rv_result += iv_step. ENDDO. -> ',
      'DoBodyRemoval: rv_result += iv_step. -> ',
    ],
  },
  {
    rows: [20],
    group: 'BlockStatement',
    method: 'block_while',
    mutations: [
      'MethodBodyRemoval: DATA(lv_index) = 0. WHILE lv_index < lines( it_values ). lv_index += 1. rv_result += it_values[ lv_index ]. ENDWHILE. -> ',
      'WhileBodyRemoval: lv_index += 1. rv_result += it_values[ lv_index ]. -> ',
    ],
  },
  {
    rows: [21],
    group: 'BlockStatement',
    method: 'case_when',
    mutations: [
      "MethodBodyRemoval: CASE iv_code. WHEN 'A'. rv_result = 1. WHEN 'B'. rv_result = 2. WHEN OTHERS. rv_result = 99. ENDCASE. -> ",
      'WhenBodyRemoval: rv_result = 1. -> ',
      'WhenBodyRemoval: rv_result = 2. -> ',
      'WhenOthersBodyRemoval: rv_result = 99. -> ',
    ],
  },
  {
    rows: [22],
    group: 'BlockStatement',
    method: 'exc_catch_specific',
    mutations: [
      'MethodBodyRemoval: TRY. rv_result = 100 / iv_divisor. CATCH cx_sy_zerodivide. rv_result = -1. ENDTRY. -> ',
      'TryBodyRemoval: rv_result = 100 / iv_divisor. -> ',
      'CatchBodyRemoval: rv_result = -1. -> ',
    ],
  },

  // BooleanLiteral
  { rows: [23], group: 'BooleanLiteral', method: 'bool_true_literal', mutations: [TRUE_NEGATION] },
  {
    rows: [24],
    group: 'BooleanLiteral',
    method: 'bool_false_literal',
    mutations: ['FalseNegation: abap_false -> abap_true'],
  },
  { rows: [25], group: 'BooleanLiteral', method: 'bool_char_x', mutations: ["CharTrueNegation: 'X' -> ' '"] },
  { rows: [26], group: 'BooleanLiteral', method: 'bool_char_space', mutations: ["CharFalseNegation: ' ' -> 'X'"] },
  {
    rows: [27],
    group: 'BooleanLiteral',
    method: 'bool_not_removal',
    mutations: ['NotRemoval: NOT -> ', TRUE_NEGATION],
  },

  // ConditionalExpression: "true" is abap_true = abap_true, "false" is abap_true = abap_false
  {
    rows: [29],
    group: 'ConditionalExpression',
    method: 'cond_if',
    mutations: [
      'IfConditionToTrue: iv_a > iv_b -> abap_true = abap_true',
      'IfConditionToFalse: iv_a > iv_b -> abap_true = abap_false',
    ],
  },
  {
    rows: [30],
    group: 'ConditionalExpression',
    method: 'cond_elseif',
    mutations: [
      'IfConditionToTrue: iv_value < 0 -> abap_true = abap_true',
      'IfConditionToFalse: iv_value < 0 -> abap_true = abap_false',
      'ElseIfConditionToTrue: iv_value > 0 -> abap_true = abap_true',
      'ElseIfConditionToFalse: iv_value > 0 -> abap_true = abap_false',
    ],
  },
  {
    rows: [31],
    group: 'ConditionalExpression',
    method: 'cond_while',
    mutations: [
      'WhileConditionToTrue: lv_counter < iv_limit -> abap_true = abap_true',
      'WhileConditionToFalse: lv_counter < iv_limit -> abap_true = abap_false',
    ],
  },
  {
    rows: [32],
    group: 'ConditionalExpression',
    method: 'flow_check',
    mutations: [
      'CheckConditionToTrue: iv_value > 0 -> abap_true = abap_true',
      'CheckConditionToFalse: iv_value > 0 -> abap_true = abap_false',
    ],
  },
  {
    rows: [33],
    group: 'ConditionalExpression',
    method: 'cond_operator',
    mutations: [
      'WhenConditionToTrue: iv_a > iv_b -> abap_true = abap_true',
      'WhenConditionToFalse: iv_a > iv_b -> abap_true = abap_false',
    ],
  },
  {
    // LOOP ... WHERE needs a table component on the left: "true" drops the WHERE clause,
    // "false" compares the first component with itself in a way that never holds
    rows: [34],
    group: 'ConditionalExpression',
    method: 'cond_loop_where',
    mutations: [
      'LoopWhereConditionToTrue: WHERE category = iv_category -> ',
      'LoopWhereConditionToFalse: category = iv_category -> category IS INITIAL AND category IS NOT INITIAL',
    ],
  },

  // EqualityOperator
  equality([35], 'eq_less_than', 'LessThanBoundary: < -> <=', 'LessThanNegation: < -> >='),
  equality([36], 'eq_less_equal', 'LessThanEqualBoundary: <= -> <', 'LessThanEqualNegation: <= -> >'),
  equality([37], 'eq_greater_than', 'GreaterThanBoundary: > -> >=', 'GreaterThanNegation: > -> <='),
  equality([38], 'eq_greater_equal', 'GreaterThanEqualBoundary: >= -> >', 'GreaterThanEqualNegation: >= -> <'),
  equality([39], 'eq_equal', 'EqualityNegation: = -> <>'),
  equality([40], 'eq_not_equal', 'InequalityNegation: <> -> ='),
  equality([41], 'eq_lt_keyword', 'LessThanBoundary: LT -> LE', 'LessThanNegation: LT -> GE'),
  equality([42], 'eq_le_keyword', 'LessThanEqualBoundary: LE -> LT', 'LessThanEqualNegation: LE -> GT'),
  equality([43], 'eq_gt_keyword', 'GreaterThanBoundary: GT -> GE', 'GreaterThanNegation: GT -> LE'),
  equality([44], 'eq_ge_keyword', 'GreaterThanEqualBoundary: GE -> GT', 'GreaterThanEqualNegation: GE -> LT'),
  equality([45], 'eq_eq_keyword', 'EqualityNegation: EQ -> NE'),
  equality([46], 'eq_ne_keyword', 'InequalityNegation: NE -> EQ'),

  // LogicalOperator
  { rows: [48], group: 'LogicalOperator', method: 'logic_and', mutations: ['AndNegation: AND -> OR'] },
  { rows: [49], group: 'LogicalOperator', method: 'logic_or', mutations: ['OrNegation: OR -> AND'] },

  // MethodExpression
  {
    rows: [51],
    group: 'MethodExpression',
    method: 'meth_to_upper',
    mutations: ['ToUpperToLower: to_upper -> to_lower'],
  },
  {
    rows: [52],
    group: 'MethodExpression',
    method: 'meth_to_lower',
    mutations: ['ToLowerToUpper: to_lower -> to_upper'],
  },
  { rows: [53], group: 'MethodExpression', method: 'meth_nmin', mutations: ['NminToNmax: nmin -> nmax'] },
  { rows: [54], group: 'MethodExpression', method: 'meth_nmax', mutations: ['NmaxToNmin: nmax -> nmin'] },
  {
    rows: [55],
    group: 'MethodExpression',
    method: 'meth_substring',
    mutations: ['SubstringRemoval: substring( val = iv_text off = 0 len = 3 ) -> iv_text'],
  },
  {
    rows: [56],
    group: 'MethodExpression',
    method: 'meth_reverse',
    mutations: ['ReverseRemoval: reverse( iv_text ) -> iv_text'],
  },
  {
    rows: [57],
    group: 'MethodExpression',
    method: 'itab_sort_ascending',
    mutations: ['SortRemoval: SORT rv_result BY table_line ASCENDING. -> '],
  },
  {
    rows: [58],
    group: 'MethodExpression',
    method: 'meth_filter',
    mutations: ['FilterRemoval: FILTER #( it_items WHERE category = iv_category ) -> it_items'],
  },
  {
    rows: [59],
    group: 'MethodExpression',
    method: 'itab_delete_adj_duplicates',
    mutations: [
      'SortRemoval: SORT rv_result BY table_line. -> ',
      'DeleteAdjacentDuplicatesRemoval: DELETE ADJACENT DUPLICATES FROM rv_result COMPARING table_line. -> ',
    ],
  },

  // ObjectLiteral
  {
    rows: [60],
    group: 'ObjectLiteral',
    method: 'struct_value_constructor',
    mutations: ["ValueConstructorFieldsRemoval: ( category = 'A' value = 42 ) -> ( )"],
  },

  // StringLiteral
  {
    rows: [85],
    group: 'StringLiteral',
    method: 'str_text_literal',
    mutations: ["FilledStringToEmpty: 'Hello' -> ''"],
  },
  {
    rows: [86],
    group: 'StringLiteral',
    method: 'str_string_literal',
    mutations: ['FilledStringToEmpty: `Hello` -> ``'],
  },
  {
    rows: [87],
    group: 'StringLiteral',
    method: 'str_empty_literal',
    mutations: ['EmptyStringToFilled: `` -> `Stryker was here!`'],
  },
  {
    rows: [88],
    group: 'StringLiteral',
    method: 'str_template',
    mutations: ['TemplateToEmpty: |Hello { iv_name }| -> ||'],
  },

  // UnaryOperator
  { rows: [89], group: 'UnaryOperator', method: 'unary_minus', mutations: ['MinusRemoval: - -> '] },
];

/** Rows of table 1 that are not applicable to ABAP and have no mutator. */
export const notApplicableRows: readonly number[] = [15, 28, 47, 50, 61, 90, 91];
