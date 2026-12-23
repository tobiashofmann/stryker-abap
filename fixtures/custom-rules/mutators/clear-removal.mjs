// Mutator plugin: removes CLEAR statements. Classes and helpers come from @abap/stryker-engine, so
// `instanceof` sees the same abaplint classes as the engine.
import { Statements, defineAbapMutator, mutableStatement, rangeOf, scopeOf } from '@abap/stryker-engine';

export default defineAbapMutator({
  name: 'CustomClearRemoval',
  origin: 'custom',
  description: 'Removes CLEAR statements',
  operators: ['Removal'],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement !== undefined && statement.get() instanceof Statements.Clear) {
      yield { operator: 'Removal', range: rangeOf(statement), replacement: '', scope: scopeOf(statement, ctx) };
    }
  },
});
