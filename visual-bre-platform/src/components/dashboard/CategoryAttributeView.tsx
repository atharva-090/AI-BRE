import React from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import type { Category, Attribute } from '@/types';
import { cn } from '@/lib/utils';

interface CategoryAttributeViewProps {
  categories: Category[];
  attributes: Attribute[];
  selectedCategoryId: number | null;
  onCategorySelect: (categoryId: number) => void;
}

const getDataTypeBadgeColor = (dataType: string) => {
  switch (dataType.toLowerCase()) {
    case 'string':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300';
    case 'number':
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300';
    case 'boolean':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300';
  }
};

export const CategoryAttributeView: React.FC<CategoryAttributeViewProps> = ({
  categories,
  attributes,
  selectedCategoryId,
  onCategorySelect,
}) => {
  const selectedAttributes = attributes.filter(
    attr => attr.category_id === selectedCategoryId
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
      {/* Categories Panel */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">Categories</h3>
          <span className="text-sm text-muted-foreground">
            {categories.length} categories
          </span>
        </div>
        
        <div className="border rounded-lg">
          {categories.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No categories found
            </div>
          ) : (
            <div className="divide-y">
              {categories.map((category) => (
                <div
                  key={category.id}
                  className={cn(
                    "p-4 cursor-pointer hover:bg-muted/50 transition-colors",
                    selectedCategoryId === category.id && "bg-muted border-l-4 border-l-primary"
                  )}
                  onClick={() => onCategorySelect(category.id)}
                >
                  <div className="font-medium">{category.name}</div>
                  {category.description && (
                    <div className="text-sm text-muted-foreground mt-1">
                      {category.description}
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground mt-2">
                    {attributes.filter(attr => attr.category_id === category.id).length} attributes
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Attributes Panel */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">
            {selectedCategoryId 
              ? `Attributes - ${categories.find(c => c.id === selectedCategoryId)?.name || 'Unknown'}`
              : 'Attributes'
            }
          </h3>
          {selectedCategoryId && (
            <span className="text-sm text-muted-foreground">
              {selectedAttributes.length} attributes
            </span>
          )}
        </div>
        
        <div className="border rounded-lg">
          {!selectedCategoryId ? (
            <div className="p-8 text-center text-muted-foreground">
              Select a category to view its attributes
            </div>
          ) : selectedAttributes.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No attributes found for this category
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Data Type</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selectedAttributes.map((attribute) => (
                  <TableRow key={attribute.id}>
                    <TableCell className="font-medium">
                      {attribute.name}
                    </TableCell>
                    <TableCell>
                      <Badge className={getDataTypeBadgeColor(attribute.data_type)}>
                        {attribute.data_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {attribute.description || '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </div>
    </div>
  );
};