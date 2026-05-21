/**
 * Example component demonstrating the data fetching hooks
 * This shows how to use the custom hooks in components
 */

import { usePolicies, useCategories, useRules } from '@/hooks';

export function DataFetchingExample() {
  // Example usage of the custom hooks
  const { data: policies, isLoading: policiesLoading, error: policiesError } = usePolicies();
  const { data: categories, isLoading: categoriesLoading } = useCategories();
  const { data: rules, isLoading: rulesLoading } = useRules();

  if (policiesLoading || categoriesLoading || rulesLoading) {
    return <div>Loading data...</div>;
  }

  if (policiesError) {
    return <div>Error loading policies: {policiesError.message}</div>;
  }

  return (
    <div className="p-4">
      <h2 className="text-xl font-bold mb-4">Data Fetching Example</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <h3 className="font-semibold mb-2">Policies ({policies?.length || 0})</h3>
          <ul className="space-y-1">
            {policies?.slice(0, 3).map((policy) => (
              <li key={policy.id} className="text-sm">
                {policy.name} - {policy.status}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-semibold mb-2">Categories ({categories?.length || 0})</h3>
          <ul className="space-y-1">
            {categories?.slice(0, 3).map((category) => (
              <li key={category.id} className="text-sm">
                {category.name}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-semibold mb-2">Rules ({rules?.length || 0})</h3>
          <ul className="space-y-1">
            {rules?.slice(0, 3).map((rule) => (
              <li key={rule.id} className="text-sm">
                {rule.name}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}